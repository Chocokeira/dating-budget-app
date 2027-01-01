import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useLayoutEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../components/motion';
import { ConfirmSheet, OptionSheet } from '../components/sheet';
import { useToast } from '../components/snackbar';
import { Button, Card, EmptyState, ErrorState, ExpenseRow, IconButton, ProgressBar, Skeleton, s } from '../components/ui';
import { dateLabel, friendlyError, timeLabel, type Expense } from '../lib/data';
import { formatRupiah } from '../lib/money';
import { fetchPlans } from '../lib/plans';
import { supabase } from '../lib/supabase';
import { unwrap, useQuery } from '../lib/useQuery';
import { useApp } from '../session';
import { C } from '../theme';

export function PlanDetailScreen() {
  const nav = useNavigation<any>();
  const { id } = useRoute().params as { id: string };
  const { bump } = useApp();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<'menu' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);

  const q = useQuery(`plan:${id}`, async () => {
    const [plan] = await fetchPlans(new Date(), new Date(), id);
    const ids = plan?.activities.map((a) => a.activity_id) ?? [];
    const expenses = ids.length ? unwrap(await supabase.from('expenses').select('*').in('activity_id', ids).order('spent_at')) as Expense[] : [];
    return { plan: plan ?? null, expenses };
  });
  const plan = q.data?.plan;

  useLayoutEffect(() => {
    nav.setOptions({ headerRight: plan ? () => <IconButton icon="ellipsis-vertical" label="Plan options" onPress={() => setSheet('menu')} /> : undefined });
  }, [nav, !!plan]);

  if (!q.data) return <View style={s.screen}><ErrorState message={q.error} onRetry={q.reload} />{!q.error && <Skeleton rows={4} height={96} />}</View>;
  if (!plan) return <View style={s.screen}><EmptyState icon="calendar-outline" text="This plan has been deleted." action="Go back" onAction={() => nav.goBack()} /></View>;

  async function toggleDone() {
    setBusy(true);
    const { error } = await supabase.from('date_plans').update({ completed_at: plan!.completed_at ? null : new Date().toISOString() }).eq('id', id);
    setBusy(false);
    if (error) return toast(friendlyError(error));
    haptic.success(); bump();
  }
  async function remove() {
    const { error } = await supabase.from('date_plans').delete().eq('id', id);
    if (error) return toast(friendlyError(error));
    haptic.warning(); toast('Plan deleted'); nav.goBack();
  }

  const saved = plan.planned - plan.actual;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.screen}>
        <ErrorState message={q.error} onRetry={q.reload} />
        <Card style={{ backgroundColor: C.accentSoft }}>
          <Text style={s.h1}>{plan.title}</Text>
          <Text style={s.muted}>{dateLabel(new Date(plan.starts_at))} · {timeLabel(new Date(plan.starts_at))}{plan.location ? ` · ${plan.location}` : ''}</Text>
          {!!plan.note && <Text style={s.body}>{plan.note}</Text>}
          <ProgressBar actual={plan.actual} planned={plan.planned} />
        </Card>
        {plan.completed_at && (
          <Card style={{ backgroundColor: saved < 0 ? C.primarySoft : C.peach }}>
            <Text style={s.h2}>Date summary</Text>
            <Text style={[s.body, s.number]}>Planned {formatRupiah(plan.planned)}{'\n'}Spent {formatRupiah(plan.actual)}{'\n'}{saved < 0 ? `Over by ${formatRupiah(-saved)}` : `Saved ${formatRupiah(saved)}`}</Text>
          </Card>
        )}
        {!plan.activities.length && <EmptyState icon="list-outline" text="No activities yet." action="Edit plan" onAction={() => nav.navigate('PlanForm', { plan })} />}
        {plan.activities.map((a) => (
          <Card key={a.activity_id}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[s.h2, { flex: 1 }]}>{a.name}</Text>
              <IconButton icon="add-circle" size={28} color={C.primary} label={`Add expense for ${a.name}`}
                onPress={() => nav.navigate('ExpenseForm', { preset: { name: a.name, activityId: a.activity_id } })} />
            </View>
            <ProgressBar actual={a.actual_amount} planned={a.planned_amount} />
            {q.data!.expenses.filter((e) => e.activity_id === a.activity_id).map((e) =>
              <ExpenseRow key={e.id} item={e} onPress={() => nav.navigate('ExpenseForm', { expense: e })} />)}
          </Card>
        ))}
      </ScrollView>
      <View style={{ padding: 16, paddingBottom: insets.bottom + 8 }}>
        <Button title={plan.completed_at ? 'Reopen' : 'Mark as done'} onPress={toggleDone} busy={busy} />
      </View>
      <OptionSheet visible={sheet === 'menu'} onClose={() => setSheet((v) => (v === 'menu' ? null : v))} title={plan.title}
        options={[{ value: 'edit', label: 'Edit plan', icon: 'create-outline' }, { value: 'delete', label: 'Delete plan', icon: 'trash-outline' }]}
        onSelect={(v) => (v === 'edit' ? nav.navigate('PlanForm', { plan }) : setSheet('delete'))} />
      <ConfirmSheet visible={sheet === 'delete'} onClose={() => setSheet(null)} title="Delete plan?" danger confirm="Delete"
        message="Recorded transactions are kept." onConfirm={remove} />
    </View>
  );
}

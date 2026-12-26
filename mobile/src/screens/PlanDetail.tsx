import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Button, Card, ErrorText, ExpenseRow, s } from '../components/ui';
import { dateLabel, friendlyError, timeLabel, type Expense } from '../lib/data';
import { formatRupiah } from '../lib/money';
import { fetchPlans, type Plan } from '../lib/plans';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C } from '../theme';

export function Progress({ actual, planned }: { actual: number; planned: number }) {
  const ratio = planned ? actual / planned : actual ? 2 : 0;
  const color = ratio > 1 ? C.danger : ratio >= 0.8 ? '#F4A261' : C.lavender;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: C.pinkSoft }}>
        <View style={{ height: 10, borderRadius: 5, width: `${Math.min(100, ratio * 100)}%`, backgroundColor: color }} />
      </View>
      <Text style={{ color: ratio > 1 ? C.danger : C.muted, fontSize: 12 }}>
        {formatRupiah(actual)} dari {formatRupiah(planned)} · {ratio > 1 ? `lebih ${formatRupiah(actual - planned)}` : `sisa ${formatRupiah(planned - actual)}`}
      </Text>
    </View>
  );
}

export function PlanDetailScreen() {
  const nav = useNavigation<any>();
  const { id } = useRoute().params as { id: string };
  const { version } = useApp();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [expenses, setExpenses] = useState<(Expense & { activity_id: string })[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [p] = await fetchPlans(new Date(), new Date(), id);
      if (!p) return setError('Rencana ini sudah dihapus.');
      setPlan(p);
      const ids = p.activities.map((a) => a.activity_id);
      const res = ids.length ? await supabase.from('expenses').select('*').in('activity_id', ids).order('spent_at') : { data: [], error: null };
      if (res.error) throw res.error;
      setExpenses(res.data as (Expense & { activity_id: string })[]);
      setError('');
    } catch (e) { setError(friendlyError(e as Error)); }
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load, version]));

  if (!plan) return <View style={s.screen}><ErrorText>{error}</ErrorText></View>;

  async function toggleDone() {
    const { error: e } = await supabase.from('date_plans').update({ completed_at: plan!.completed_at ? null : new Date().toISOString() }).eq('id', id);
    if (e) setError(friendlyError(e)); else load();
  }
  const remove = () => Alert.alert('Hapus rencana?', 'Transaksi yang sudah dicatat tetap tersimpan.', [
    { text: 'Batal', style: 'cancel' },
    { text: 'Hapus', style: 'destructive', onPress: async () => {
      const { error: e } = await supabase.from('date_plans').delete().eq('id', id);
      if (e) setError(friendlyError(e)); else nav.goBack();
    } },
  ]);

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Card style={{ backgroundColor: C.lavenderSoft }}>
        <Text style={s.h1}>{plan.title}</Text>
        <Text style={s.muted}>{dateLabel(new Date(plan.starts_at))} · {timeLabel(new Date(plan.starts_at))}{plan.location ? ` · ${plan.location}` : ''}</Text>
        {!!plan.note && <Text style={{ color: C.text }}>{plan.note}</Text>}
        <Progress actual={plan.actual} planned={plan.planned} />
      </Card>
      {plan.completed_at && (
        <Card style={{ backgroundColor: plan.actual > plan.planned ? C.pinkSoft : C.peach }}>
          <Text style={s.h2}>Ringkasan dating 🎉</Text>
          <Text style={{ color: C.text }}>Rencana {formatRupiah(plan.planned)}{'\n'}Pengeluaran {formatRupiah(plan.actual)}{'\n'}
            {plan.actual > plan.planned ? `Lebih ${formatRupiah(plan.actual - plan.planned)}` : `Hemat ${formatRupiah(plan.planned - plan.actual)}`}</Text>
        </Card>
      )}
      <ErrorText>{error}</ErrorText>
      {plan.activities.map((a) => (
        <Card key={a.activity_id}>
          <Text style={s.h2}>{a.name}</Text>
          <Progress actual={a.actual_amount} planned={a.planned_amount} />
          {expenses.filter((e) => e.activity_id === a.activity_id).map((e) =>
            <ExpenseRow key={e.id} item={e} onPress={() => nav.navigate('ExpenseForm', { expense: e })} />)}
          <Button kind="ghost" title="＋ Catat pengeluaran" onPress={() => nav.navigate('ExpenseForm', { preset: { name: a.name, activityId: a.activity_id } })} />
        </Card>
      ))}
      <Button title={plan.completed_at ? 'Buka lagi' : 'Tandai selesai'} onPress={toggleDone} />
      <Button kind="ghost" title="Ubah rencana" onPress={() => nav.navigate('PlanForm', { plan })} />
      <Button kind="danger" title="Hapus rencana" onPress={remove} />
    </ScrollView>
  );
}

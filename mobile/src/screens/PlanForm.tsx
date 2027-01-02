import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useHeaderHeight } from '@react-navigation/elements';
import { useNavigation, usePreventRemove, useRoute } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountSheet } from '../components/amount';
import { haptic } from '../components/motion';
import { ConfirmSheet } from '../components/sheet';
import { useToast } from '../components/snackbar';
import { Button, Card, ErrorText, IconButton, ListRow, PressableScale, SectionTitle, TextField, s } from '../components/ui';
import { dateLabel, friendlyError, timeLabel, type IconName } from '../lib/data';
import { formatRupiah } from '../lib/money';
import type { Plan } from '../lib/plans';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C } from '../theme';

type Row = { id: string; name: string; amount: number };

// Aktivitas umum yang tinggal diketuk; nama lain tetap bisa diketik sendiri.
const PRESETS: [string, IconName][] = [
  ['Dinner', 'restaurant-outline'], ['Lunch', 'fast-food-outline'], ['Coffee', 'cafe-outline'], ['Snacks', 'ice-cream-outline'],
  ['Movie', 'film-outline'], ['Hang out', 'happy-outline'], ['Shopping', 'bag-outline'], ['Transport', 'car-outline'], ['Gift', 'gift-outline'],
];

export function PlanFormScreen() {
  const nav = useNavigation<any>();
  const params = (useRoute().params ?? {}) as { plan?: Plan; date?: string };
  const old = params.plan;
  const { coupleId } = useApp();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  // id dibuat di HP sehingga menekan Simpan lagi setelah gagal tidak membuat data dobel.
  const [planId] = useState(() => old?.id ?? Crypto.randomUUID());
  const [initial] = useState(() => {
    const date = old ? new Date(old.starts_at) : params.date ? new Date(params.date) : new Date();
    if (!old) date.setHours(18, 0, 0, 0);
    return {
      title: old?.title ?? '', date: date.getTime(), location: old?.location ?? '', note: old?.note ?? '',
      rows: (old?.activities.map((a) => ({ id: a.activity_id, name: a.name, amount: a.planned_amount })) ?? []) as Row[],
    };
  });
  const [form, setForm] = useState(initial);
  const patch = (p: Partial<typeof initial>) => setForm((f) => ({ ...f, ...p }));
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const [activity, setActivity] = useState<Row | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [leave, setLeave] = useState<any>(null);

  usePreventRemove(JSON.stringify(form) !== JSON.stringify(initial) && !done, ({ data }) => setLeave(data.action));
  useEffect(() => { if (done) nav.goBack(); }, [done, nav]);

  const date = new Date(form.date);
  const total = form.rows.reduce((n, r) => n + r.amount, 0);
  const open = (row: Row) => { setActivity(row); setNaming(false); setSheetOpen(true); };

  function saveActivity(amount: number) {
    const row = { ...activity!, name: activity!.name.trim(), amount };
    if (!row.name) return 'Enter an activity name.';
    patch({ rows: form.rows.some((r) => r.id === row.id) ? form.rows.map((r) => (r.id === row.id ? row : r)) : [...form.rows, row] });
  }

  async function save() {
    if (!form.title.trim()) return setError('Enter a name for the date.');
    setBusy(true); setError('');
    const plan = await supabase.from('date_plans').upsert({
      id: planId, couple_id: coupleId, title: form.title.trim(), starts_at: date.toISOString(),
      location: form.location.trim() || null, note: form.note.trim() || null,
    });
    let failed = plan.error;
    const removed = (old?.activities ?? []).map((a) => a.activity_id).filter((id) => !form.rows.some((r) => r.id === id));
    if (!failed && removed.length) failed = (await supabase.from('date_activities').delete().in('id', removed)).error;
    if (!failed && form.rows.length) {
      failed = (await supabase.from('date_activities').upsert(
        form.rows.map((r, position) => ({ id: r.id, plan_id: planId, name: r.name, planned_amount: r.amount, position })))).error;
    }
    setBusy(false);
    if (failed) return setError(friendlyError(failed));
    haptic.success(); toast('Plan saved'); setDone(true);
  }

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
        <TextField label="Date name" value={form.title} onChangeText={(title) => patch({ title })} maxLength={100} placeholder="e.g. Saturday night" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button kind="secondary" icon="calendar-outline" title={dateLabel(date)} onPress={() => setPicker('date')} style={{ flex: 1 }} />
          <Button kind="secondary" icon="time-outline" title={timeLabel(date)} onPress={() => setPicker('time')} style={{ flex: 1 }} />
        </View>
        <TextField label="Location" value={form.location} onChangeText={(location) => patch({ location })} onClear={() => patch({ location: '' })} />
        <Card>
          <SectionTitle icon="sparkles-outline" title="Activities" />
          <Text style={s.muted}>Tap to add, then set the budget.</Text>
          {[0, 3, 6].map((from) => (
            <View key={from} style={{ flexDirection: 'row', gap: 8 }}>
              {PRESETS.slice(from, from + 3).map(([name, icon]) => (
                <PressableScale key={name} accessibilityLabel={`Add ${name}`} onPress={() => open({ id: Crypto.randomUUID(), name, amount: 0 })}
                  style={{ flex: 1, height: 72, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 16, backgroundColor: C.accentSoft }}>
                  <Ionicons name={icon} size={22} color={C.accentText} />
                  <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color: C.accentText, fontWeight: '600', fontSize: 13 }}>{name}</Text>
                </PressableScale>
              ))}
            </View>
          ))}
          {form.rows.map((r) => (
            <ListRow key={r.id} title={r.name} value={formatRupiah(r.amount)} onPress={() => open(r)}
              right={<IconButton icon="trash-outline" size={18} label={`Remove ${r.name}`} onPress={() => patch({ rows: form.rows.filter((x) => x.id !== r.id) })} />} />
          ))}
          <Button kind="text" icon="add" title="Other activity" onPress={() => open({ id: Crypto.randomUUID(), name: '', amount: 0 })} />
        </Card>
        <TextField label="Plan notes" value={form.note} onChangeText={(note) => patch({ note })} multiline />
      </ScrollView>
      <View style={{ padding: 16, paddingBottom: insets.bottom + 8, gap: 8 }}>
        <ErrorText>{error}</ErrorText>
        <Text style={[s.h2, s.number]}>Total budget: {formatRupiah(total)}</Text>
        <Button title="Save plan" onPress={save} busy={busy} />
      </View>
      {picker && <DateTimePicker value={date} mode={picker} is24Hour
        onValueChange={(_e, d) => { setPicker(null); patch({ date: d.getTime() }); }} onDismiss={() => setPicker(null)} />}
      <AmountSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Activity" initial={activity?.amount ?? 0} allowZero
        onSave={saveActivity} hideKeypad={naming}
        extra={<TextField value={activity?.name ?? ''} placeholder="Activity name" maxLength={100} returnKeyType="done"
          onChangeText={(name) => setActivity((a) => a && { ...a, name })} onFocus={() => setNaming(true)} onBlur={() => setNaming(false)} />} />
      <ConfirmSheet visible={!!leave} onClose={() => setLeave(null)} title="Discard changes?" danger confirm="Discard" cancel="Keep editing"
        onConfirm={() => nav.dispatch(leave)} />
    </KeyboardAvoidingView>
  );
}

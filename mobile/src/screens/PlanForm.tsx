import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button, Card, ErrorText, Field, s } from '../components/ui';
import { dateLabel, friendlyError, timeLabel } from '../lib/data';
import { formatRupiah, parseAmount } from '../lib/money';
import type { Plan } from '../lib/plans';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';

type Row = { id: string; name: string; amount: string };

export function PlanFormScreen() {
  const nav = useNavigation<any>();
  const params = (useRoute().params ?? {}) as { plan?: Plan; date?: string };
  const old = params.plan;
  const { coupleId } = useApp();
  // id dibuat di HP sehingga menekan Simpan lagi setelah gagal tidak membuat data dobel.
  const [planId] = useState(() => old?.id ?? Crypto.randomUUID());
  const [title, setTitle] = useState(old?.title ?? '');
  const [date, setDate] = useState(() => {
    if (old) return new Date(old.starts_at);
    const d = params.date ? new Date(params.date) : new Date();
    d.setHours(18, 0, 0, 0);
    return d;
  });
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const [location, setLocation] = useState(old?.location ?? '');
  const [note, setNote] = useState(old?.note ?? '');
  const [rows, setRows] = useState<Row[]>(() => old?.activities.map((a) => ({ id: a.activity_id, name: a.name, amount: String(a.planned_amount) }))
    ?? [{ id: Crypto.randomUUID(), name: '', amount: '' }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const value = (r: Row) => (r.amount.trim() === '' || r.amount.trim() === '0' ? 0 : parseAmount(r.amount));
  const total = rows.reduce((n, r) => n + (value(r) ?? 0), 0);
  const edit = (id: string, patch: Partial<Row>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  async function save() {
    const used = rows.filter((r) => r.name.trim() || r.amount.trim());
    if (!title.trim()) return setError('Isi nama kegiatan dating.');
    if (used.some((r) => !r.name.trim() || value(r) === null)) return setError('Setiap aktivitas perlu nama dan nominal yang jelas (contoh: 50rb).');
    setBusy(true); setError('');
    const plan = await supabase.from('date_plans').upsert({
      id: planId, couple_id: coupleId, title: title.trim(), starts_at: date.toISOString(),
      location: location.trim() || null, note: note.trim() || null,
    });
    let failed = plan.error;
    const removed = (old?.activities ?? []).map((a) => a.activity_id).filter((id) => !used.some((r) => r.id === id));
    if (!failed && removed.length) failed = (await supabase.from('date_activities').delete().in('id', removed)).error;
    if (!failed && used.length) {
      failed = (await supabase.from('date_activities').upsert(
        used.map((r, position) => ({ id: r.id, plan_id: planId, name: r.name.trim(), planned_amount: value(r), position })))).error;
    }
    setBusy(false);
    if (failed) return setError(friendlyError(failed));
    nav.goBack();
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Field label="Nama kegiatan" value={title} onChangeText={setTitle} maxLength={100} placeholder="Malam Minggu" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button kind="ghost" title={`  📅 ${dateLabel(date)}  `} onPress={() => setPicker('date')} />
        <Button kind="ghost" title={`  🕒 ${timeLabel(date)}  `} onPress={() => setPicker('time')} />
      </View>
      {picker && <DateTimePicker value={date} mode={picker} is24Hour
        onValueChange={(_e, d) => { setPicker(null); setDate(d); }} onDismiss={() => setPicker(null)} />}
      <Field label="Lokasi" value={location} onChangeText={setLocation} />
      {rows.map((r, i) => (
        <Card key={r.id}>
          <Field label={`Aktivitas ${i + 1}`} value={r.name} onChangeText={(v) => edit(r.id, { name: v })} maxLength={100} placeholder="Dinner" />
          <Field label="Budget" value={r.amount} onChangeText={(v) => edit(r.id, { amount: v })} placeholder="100rb" />
          <Button kind="danger" title="Hapus aktivitas" onPress={() => setRows(rows.filter((x) => x.id !== r.id))} />
        </Card>
      ))}
      <Button kind="ghost" title="＋ Tambah aktivitas" onPress={() => setRows([...rows, { id: Crypto.randomUUID(), name: '', amount: '' }])} />
      <Field label="Catatan rencana" value={note} onChangeText={setNote} multiline />
      <Text style={s.h2}>Total budget: {formatRupiah(total)}</Text>
      <ErrorText>{error}</ErrorText>
      <Button title="Simpan rencana" onPress={save} busy={busy} />
    </ScrollView>
  );
}

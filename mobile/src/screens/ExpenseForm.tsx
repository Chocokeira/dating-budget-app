import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Button, Chips, ErrorText, Field, s } from '../components/ui';
import { supabase } from '../lib/supabase';
import { formatRupiah, parseAmount } from '../lib/money';
import { CATEGORIES, METHODS, dateLabel, friendlyError, timeLabel, type Category, type Expense, type ExpenseType, type Method } from '../lib/data';
import { useApp } from '../session';

export function ExpenseFormScreen() {
  const nav = useNavigation<any>();
  const params = useRoute().params as { expense?: Expense; preset?: { name: string; activityId: string } } | undefined;
  const old = params?.expense;
  const preset = params?.preset; // dibuka dari aktivitas di rencana dating
  const { userId, coupleId, members } = useApp();
  const [requestId] = useState(() => Crypto.randomUUID());
  const [name, setName] = useState(old?.name ?? preset?.name ?? '');
  const [amount, setAmount] = useState(old ? String(old.amount) : '');
  const [date, setDate] = useState(old ? new Date(old.spent_at) : new Date());
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const [type, setType] = useState<ExpenseType>(old?.type ?? (preset ? 'dating' : 'personal'));
  const [category, setCategory] = useState<Category>(old?.category ?? (preset ? 'dating' : 'food_beverage'));
  const [method, setMethod] = useState<Method>(old?.method ?? 'cash');
  const [paidBy, setPaidBy] = useState(old?.paid_by ?? userId);
  const [note, setNote] = useState(old?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const parsed = parseAmount(amount);
  const canChangeType = !old || old.created_by === userId;

  function needPartner() {
    Alert.alert('Belum terhubung dengan pasangan',
      'Pengeluaran Dating baru bisa dicatat setelah akun terhubung. Sementara ini tersimpan sebagai Personal.', [
        { text: 'Nanti', style: 'cancel' },
        { text: 'Hubungkan', onPress: () => nav.navigate('Profile') },
      ]);
  }

  function pickType(next: ExpenseType) {
    if (next === 'dating' && !coupleId) return needPartner();
    setType(next);
  }

  // Kategori "Dating" otomatis memilih jenis Dating; masih bisa diganti lagi.
  function pickCategory(next: Category) {
    setCategory(next);
    if (next === 'dating' && canChangeType) pickType('dating');
  }

  async function save() {
    if (!name.trim()) return setError('Isi nama pengeluaran.');
    if (!parsed) return setError('Nominal belum jelas. Contoh: 50000, 50rb, atau 1,5jt.');
    setBusy(true); setError('');
    const creator = old?.created_by ?? userId;
    const row = {
      name: name.trim(), amount: parsed, spent_at: date.toISOString(), type, category, method,
      note: note.trim() || null,
      couple_id: type === 'dating' ? coupleId : null,
      paid_by: type === 'dating' ? paidBy : creator,
    };
    const res = old
      // Jenis personal tidak boleh punya activity_id.
      ? await supabase.from('expenses').update(type === 'personal' ? { ...row, activity_id: null } : row).eq('id', old.id).select('id')
      : await supabase.from('expenses').insert({ ...row, client_request_id: requestId, activity_id: type === 'dating' ? preset?.activityId ?? null : null }).select('id');
    setBusy(false);
    if (res.error && res.error.code !== '23505') return setError(friendlyError(res.error)); // 23505 = sudah tersimpan
    if (old && !res.data?.length) return setError('Transaksi ini sudah tidak ada.');
    nav.goBack();
  }

  function remove() {
    Alert.alert('Hapus transaksi?', `${old!.name} · ${formatRupiah(old!.amount)}`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: async () => {
        const { error: e } = await supabase.from('expenses').delete().eq('id', old!.id);
        if (e) setError(friendlyError(e)); else nav.goBack();
      } },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Field label="Nama pengeluaran" value={name} onChangeText={setName} maxLength={120} placeholder="Makan malam" />
      <Field label="Nominal" value={amount} onChangeText={setAmount} placeholder="50rb" />
      {!!parsed && <Text style={s.h2}>{formatRupiah(parsed)}</Text>}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button kind="ghost" title={`  📅 ${dateLabel(date)}  `} onPress={() => setPicker('date')} />
        <Button kind="ghost" title={`  🕒 ${timeLabel(date)}  `} onPress={() => setPicker('time')} />
      </View>
      {picker && (
        <DateTimePicker value={date} mode={picker} is24Hour
          onValueChange={(_e, d) => { setPicker(null); setDate(d); }}
          onDismiss={() => setPicker(null)} />
      )}
      {canChangeType && !preset && (
        <>
          <Text style={s.label}>Jenis</Text>
          <Chips value={type} onChange={pickType} options={[{ value: 'personal', label: '🔒 Personal' }, { value: 'dating', label: '💞 Dating' }]} />
        </>
      )}
      {type === 'dating' && (
        <>
          <Text style={s.label}>Dibayar oleh</Text>
          <Chips value={paidBy} onChange={setPaidBy} options={members.map((m) => ({ value: m.user_id, label: m.name }))} />
        </>
      )}
      <Text style={s.label}>Kategori</Text>
      <Chips value={category} onChange={pickCategory} options={(Object.keys(CATEGORIES) as Category[]).map((k) => ({ value: k, label: `${CATEGORIES[k].emoji} ${CATEGORIES[k].label}` }))} />
      <Text style={s.label}>Metode pembayaran</Text>
      <Chips value={method} onChange={setMethod} options={(Object.keys(METHODS) as Method[]).map((k) => ({ value: k, label: METHODS[k] }))} />
      <Field label="Catatan (opsional)" value={note} onChangeText={setNote} multiline />
      <ErrorText>{error}</ErrorText>
      <Button title="Simpan" onPress={save} busy={busy} />
      {old && <Button kind="danger" title="Hapus" onPress={remove} />}
    </ScrollView>
  );
}

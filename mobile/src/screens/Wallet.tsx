import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Button, Card, ErrorText, Field, s } from '../components/ui';
import { supabase } from '../lib/supabase';
import { formatRupiah, parseAmount } from '../lib/money';
import { dateLabel, friendlyError, type Contribution } from '../lib/data';
import { useApp } from '../session';
import { C } from '../theme';

export function WalletScreen() {
  const nav = useNavigation<any>();
  const { userId, coupleId, members, version, refresh } = useApp();
  const [totals, setTotals] = useState({ total_in: 0, total_out: 0, balance: 0 });
  const [history, setHistory] = useState<Contribution[]>([]);
  const [topUp, setTopUp] = useState('');
  const [target, setTarget] = useState('');
  const [requestId, setRequestId] = useState(() => Crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [w, h] = await Promise.all([
      supabase.from('wallet_balances').select('total_in, total_out, balance'),
      supabase.from('wallet_contributions').select('*').order('contributed_at', { ascending: false }).limit(50),
    ]);
    const failed = w.error ?? h.error;
    if (failed) return setError(friendlyError(failed));
    setError('');
    if (w.data![0]) setTotals(w.data![0]);
    setHistory(h.data as Contribution[]);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load, version]));

  if (!coupleId) {
    return (
      <View style={s.screen}>
        <Card><Text style={s.h2}>Dating Wallet butuh pasangan 💞</Text><Button title="Hubungkan pasangan" onPress={() => nav.navigate('Profile')} /></Card>
      </View>
    );
  }

  async function addTopUp() {
    const amount = parseAmount(topUp);
    if (!amount) return setError('Nominal belum jelas. Contoh: 300rb.');
    setBusy(true);
    const { error: e } = await supabase.from('wallet_contributions').insert({ couple_id: coupleId, amount, client_request_id: requestId });
    setBusy(false);
    if (e && e.code !== '23505') return setError(friendlyError(e));
    setTopUp(''); setRequestId(Crypto.randomUUID()); load();
  }

  async function saveTarget() {
    const amount = target.trim() === '0' ? 0 : parseAmount(target);
    if (amount === null) return setError('Nominal target belum jelas.');
    const { error: e } = await supabase.rpc('set_monthly_target', { p_amount: amount });
    if (e) return setError(friendlyError(e));
    setTarget(''); refresh();
  }

  const remove = (c: Contribution) => Alert.alert('Hapus kontribusi?', formatRupiah(c.amount), [
    { text: 'Batal', style: 'cancel' },
    { text: 'Hapus', style: 'destructive', onPress: async () => {
      const { error: e } = await supabase.from('wallet_contributions').delete().eq('id', c.id);
      if (e) setError(friendlyError(e)); else load();
    } },
  ]);

  const now = new Date();
  const thisMonth = (id: string) => history
    .filter((c) => c.user_id === id && new Date(c.contributed_at).getMonth() === now.getMonth() && new Date(c.contributed_at).getFullYear() === now.getFullYear())
    .reduce((a, c) => a + c.amount, 0);
  const nameOf = (id: string) => members.find((m) => m.user_id === id)?.name ?? 'Pasangan';

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Card style={{ backgroundColor: C.lavender }}>
        <Text style={{ color: '#fff' }}>Saldo (anggaran virtual, bukan uang sungguhan)</Text>
        <Text style={{ color: '#fff', fontSize: 32, fontWeight: '800' }}>{formatRupiah(totals.balance)}</Text>
        <Text style={{ color: '#fff' }}>Masuk {formatRupiah(totals.total_in)} · Terpakai {formatRupiah(totals.total_out)}</Text>
      </Card>
      <ErrorText>{error}</ErrorText>
      <Card>
        <Text style={s.h2}>Kontribusi bulan ini</Text>
        {members.map((m) => {
          const paid = thisMonth(m.user_id);
          const pct = m.monthly_target ? Math.min(100, (paid / m.monthly_target) * 100) : 0;
          return (
            <View key={m.user_id} style={{ gap: 4 }}>
              <Text style={{ color: C.text }}>{m.name}: {formatRupiah(paid)} / target {formatRupiah(m.monthly_target)}</Text>
              <View style={{ height: 8, backgroundColor: C.pinkSoft, borderRadius: 4 }}>
                <View style={{ height: 8, width: `${pct}%`, backgroundColor: C.pink, borderRadius: 4 }} />
              </View>
            </View>
          );
        })}
      </Card>
      <Card>
        <Field label="Top-up" value={topUp} onChangeText={setTopUp} placeholder="300rb" />
        <Button title="Tambah saldo" onPress={addTopUp} busy={busy} />
        <Field label="Target bulananmu" value={target} onChangeText={setTarget} placeholder="500rb" />
        <Button kind="ghost" title="Simpan target" onPress={saveTarget} />
      </Card>
      <Card>
        <Text style={s.h2}>Riwayat kontribusi</Text>
        {history.length === 0 && <Text style={s.muted}>Belum ada kontribusi.</Text>}
        {history.map((c) => (
          <View key={c.id} style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={{ color: C.text }}>{nameOf(c.user_id)} · {dateLabel(new Date(c.contributed_at))}{'\n'}<Text style={{ fontWeight: '700' }}>{formatRupiah(c.amount)}</Text></Text>
            {c.user_id === userId && <Text style={{ color: C.danger }} onPress={() => remove(c)}>Hapus</Text>}
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

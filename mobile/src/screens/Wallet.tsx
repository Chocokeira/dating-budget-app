import { useNavigation } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { AmountSheet } from '../components/amount';
import { haptic } from '../components/motion';
import { ConfirmSheet } from '../components/sheet';
import { useToast } from '../components/snackbar';
import { Avatar, Button, Card, EmptyState, ErrorState, ListRow, ProgressBar, Skeleton, s } from '../components/ui';
import { dateLabel, friendlyError, monthLabel, type Contribution } from '../lib/data';
import { formatRupiah } from '../lib/money';
import { supabase } from '../lib/supabase';
import { unwrap, useQuery } from '../lib/useQuery';
import { useApp } from '../session';
import { C } from '../theme';

export function WalletScreen() {
  const nav = useNavigation<any>();
  const { userId, coupleId, members, refresh, bump } = useApp();
  const toast = useToast();
  const [sheet, setSheet] = useState<'topup' | 'target' | null>(null);
  const [removing, setRemoving] = useState<Contribution | null>(null);
  const [requestId, setRequestId] = useState(() => Crypto.randomUUID());

  const q = useQuery(`wallet:${coupleId}`, async () => {
    const [w, h] = await Promise.all([
      supabase.from('wallet_balances').select('total_in, total_out, balance'),
      supabase.from('wallet_contributions').select('*').order('contributed_at', { ascending: false }).limit(200),
    ]);
    return { totals: unwrap(w)[0] ?? { total_in: 0, total_out: 0, balance: 0 }, history: unwrap(h) as Contribution[] };
  });

  if (!coupleId) {
    return (
      <View style={s.screen}>
        <EmptyState icon="wallet-outline" text="The Dating Wallet is shared. Connect your partner to use it." action="Connect partner" onAction={() => nav.navigate('Partner')} />
      </View>
    );
  }

  const history = q.data?.history ?? [];
  const totals = q.data?.totals;
  const now = new Date();
  const sameMonth = (c: Contribution) => { const d = new Date(c.contributed_at); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); };
  const nameOf = (id: string) => members.find((m) => m.user_id === id)?.name ?? 'Partner';
  const months = [...new Set(history.map((c) => monthLabel(new Date(c.contributed_at))))];
  const myTarget = members.find((m) => m.user_id === userId)?.monthly_target ?? 0;

  async function topUp(amount: number) {
    const { error } = await supabase.from('wallet_contributions').insert({ couple_id: coupleId, amount, client_request_id: requestId });
    if (error && error.code !== '23505') return friendlyError(error);
    setRequestId(Crypto.randomUUID()); haptic.success(); toast('Funds added'); bump();
  }
  async function saveTarget(amount: number) {
    const { error } = await supabase.rpc('set_monthly_target', { p_amount: amount });
    if (error) return friendlyError(error);
    toast('Target saved'); refresh();
  }
  async function remove() {
    const { error } = await supabase.from('wallet_contributions').delete().eq('id', removing!.id);
    if (error) return toast(friendlyError(error));
    haptic.warning(); toast('Deleted'); bump();
  }

  const negative = !!totals && totals.balance < 0;
  return (
    <ScrollView contentContainerStyle={s.screen} refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.pull} colors={[C.primary]} />}>
      <ErrorState message={q.error} onRetry={q.reload} />
      {!totals ? (!q.error && <Skeleton rows={3} height={96} />) : (
        <>
          <Card style={{ backgroundColor: negative ? C.primarySoft : C.accentSoft, borderColor: negative ? C.danger : C.border, alignItems: 'center' }}>
            <Text style={s.muted}>Virtual budget · not real money</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[s.hero, negative && { color: C.danger }]}>{formatRupiah(totals.balance)}</Text>
            <Text style={[s.muted, s.number]}>In {formatRupiah(totals.total_in)} · Spent {formatRupiah(totals.total_out)}</Text>
          </Card>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button title="Add funds" icon="add" onPress={() => setSheet('topup')} style={{ flex: 1 }} />
            <Button kind="secondary" title="My monthly target" onPress={() => setSheet('target')} style={{ flex: 1 }} />
          </View>
          <Card style={{ gap: 16 }}>
            <Text style={s.h2}>This month's contributions</Text>
            {members.map((m) => {
              const paid = history.filter((c) => c.user_id === m.user_id && sameMonth(c)).reduce((a, c) => a + c.amount, 0);
              return (
                <View key={m.user_id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <Avatar name={m.name} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[s.body, { fontWeight: '600' }]}>{m.name}</Text>
                    {m.monthly_target > 0 && <ProgressBar actual={paid} planned={m.monthly_target} color={C.success} caption={false} />}
                    <Text style={[s.muted, s.number]}>{m.monthly_target ? `${formatRupiah(paid)} of ${formatRupiah(m.monthly_target)}` : `${formatRupiah(paid)} · no target yet`}</Text>
                  </View>
                </View>
              );
            })}
          </Card>
          {!history.length && <EmptyState icon="cash-outline" text="No contributions yet." />}
          {months.map((month) => (
            <Card key={month}>
              <Text style={s.h2}>{month}</Text>
              {history.filter((c) => monthLabel(new Date(c.contributed_at)) === month).map((c) => (
                <ListRow key={c.id} left={<Avatar name={nameOf(c.user_id)} />} title={nameOf(c.user_id)} subtitle={dateLabel(new Date(c.contributed_at))}
                  value={formatRupiah(c.amount)} onLongPress={c.user_id === userId ? () => { haptic.tap(); setRemoving(c); } : undefined} />
              ))}
            </Card>
          ))}
          {history.length > 0 && <Text style={[s.muted, { textAlign: 'center' }]}>Press and hold your own contribution to delete it.</Text>}
        </>
      )}
      <AmountSheet visible={sheet === 'topup'} onClose={() => setSheet(null)} title="Add funds" initial={0} onSave={topUp} />
      <AmountSheet visible={sheet === 'target'} onClose={() => setSheet(null)} title="My monthly target" initial={myTarget} onSave={saveTarget} allowZero />
      <ConfirmSheet visible={!!removing} onClose={() => setRemoving(null)} title="Delete contribution?" danger confirm="Delete"
        message={removing ? formatRupiah(removing.amount) : ''} onConfirm={remove} />
    </ScrollView>
  );
}

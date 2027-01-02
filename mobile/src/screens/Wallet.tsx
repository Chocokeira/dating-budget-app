import { useNavigation } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { AmountSheet } from '../components/amount';
import { haptic } from '../components/motion';
import { ConfirmSheet } from '../components/sheet';
import { useToast } from '../components/snackbar';
import { Avatar, Button, Card, EmptyState, ErrorState, Hero, IconButton, ListRow, ProgressBar, SectionTitle, Skeleton, personColor, s } from '../components/ui';
import { dateLabel, friendlyError, monthLabel, monthRange, type Contribution, type Expense } from '../lib/data';
import { fetchExpenses } from '../lib/expenses';
import { formatRupiah } from '../lib/money';
import { supabase } from '../lib/supabase';
import { unwrap, useQuery } from '../lib/useQuery';
import { useApp } from '../session';
import { C } from '../theme';

export function WalletScreen() {
  const nav = useNavigation<any>();
  const { userId, coupleId, members, goals, refresh, bump } = useApp();
  const toast = useToast();
  const [sheet, setSheet] = useState<'topup' | 'target' | null>(null);
  const [removing, setRemoving] = useState<Contribution | null>(null);
  const [allTopUps, setAllTopUps] = useState(false);
  const [requestId, setRequestId] = useState(() => Crypto.randomUUID());

  const q = useQuery(`wallet:${coupleId}`, async () => {
    const month = monthRange(0);
    const [w, h, spent] = await Promise.all([
      supabase.from('wallet_balances').select('total_in, total_out, balance'),
      supabase.from('wallet_contributions').select('*').order('contributed_at', { ascending: false }).limit(200),
      fetchExpenses(month.start, month.end),
    ]);
    const dating: Expense[] = spent.filter((e) => e.type === 'dating');
    return { totals: unwrap(w)[0] ?? { total_in: 0, total_out: 0, balance: 0 }, history: unwrap(h) as Contribution[], dating };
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
  const dating = q.data?.dating ?? [];
  const spentTotal = dating.reduce((a, e) => a + e.amount, 0);
  const month = monthRange(0);
  const myTopUps = history.filter((c) => c.user_id === userId && new Date(c.contributed_at) >= month.start && new Date(c.contributed_at) < month.end)
    .reduce((a, c) => a + c.amount, 0);
  const nameOf = (id: string) => members.find((m) => m.user_id === id)?.name ?? 'Partner';
  const visible = allTopUps ? history : history.slice(0, 3);
  const months = [...new Set(visible.map((c) => monthLabel(new Date(c.contributed_at))))];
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
          <Hero style={{ alignItems: 'center' }}>
            <Text style={[s.muted, s.onHero]}>Virtual budget · not real money</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[s.hero, s.onHero]}>{formatRupiah(totals.balance)}</Text>
            <Text style={[s.muted, s.number, s.onHero]}>In {formatRupiah(totals.total_in)} · Spent {formatRupiah(totals.total_out)}</Text>
            {negative && <Text style={[s.muted, s.onHero, { fontWeight: '800' }]}>Balance is below zero</Text>}
          </Hero>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button title="Add funds" icon="add" onPress={() => setSheet('topup')} style={{ flex: 1 }} />
            <Button kind="secondary" title="My monthly target" onPress={() => setSheet('target')} style={{ flex: 1 }} />
          </View>
          {myTarget > 0 && (
            <Card>
              <Text style={s.muted}>My top-ups this month</Text>
              <ProgressBar actual={myTopUps} planned={myTarget} color={C.success} />
            </Card>
          )}
          <Card style={{ gap: 12 }}>
            <SectionTitle icon="cash-outline" title="Who paid this month" />
            {goals.datingLimit > 0 ? (
              <View style={{ gap: 4 }}>
                <Text style={s.body}>Dating monthly limit</Text>
                <ProgressBar actual={spentTotal} planned={goals.datingLimit} />
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={[s.muted, s.number, { flex: 1 }]}>Dating spending {formatRupiah(spentTotal)}</Text>
                <Button kind="text" title="Set limit" onPress={() => nav.navigate('Goals')} />
              </View>
            )}
            {members.map((m) => {
              const paid = dating.filter((e) => e.paid_by === m.user_id).reduce((a, e) => a + e.amount, 0);
              const person = personColor(members, m.user_id);
              return (
                <View key={m.user_id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <Avatar name={m.name} colors={person} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                      <Text numberOfLines={1} style={[s.body, { color: person.color, fontWeight: '700', flexShrink: 1 }]}>{m.name}{m.user_id === userId ? ' (You)' : ''}</Text>
                      <Text style={[s.body, s.number, { fontWeight: '700' }]}>{formatRupiah(paid)}</Text>
                    </View>
                    <View style={s.track}><View style={{ height: 8, borderRadius: 4, backgroundColor: person.color, width: `${spentTotal ? (paid / spentTotal) * 100 : 0}%` }} /></View>
                  </View>
                </View>
              );
            })}
            {dating.slice(0, 3).map((e) => {
              const person = personColor(members, e.paid_by);
              return (
                <View key={e.id} style={{ borderLeftWidth: 4, borderLeftColor: person.color, paddingLeft: 8 }}>
                  <ListRow title={e.name} subtitle={`${nameOf(e.paid_by)} paid · ${dateLabel(new Date(e.spent_at))}`}
                    value={formatRupiah(e.amount)} onPress={() => nav.navigate('ExpenseForm', { expense: e })} />
                </View>
              );
            })}
            {!dating.length && <Text style={s.muted}>No dating expenses this month.</Text>}
            {dating.length > 3 && <Button kind="text" title={`See all (${dating.length})`} onPress={() => {
              const m = monthRange(0);
              nav.navigate('Transactions', { from: m.start.toISOString(), to: m.end.toISOString(), label: monthLabel(m.start), type: 'dating' });
            }} />}
          </Card>
          {!history.length && <EmptyState icon="cash-outline" text="No contributions yet." />}
          {months.map((month) => (
            <Card key={month}>
              <SectionTitle icon="wallet-outline" title={`Top-ups · ${month}`} />
              {visible.filter((c) => monthLabel(new Date(c.contributed_at)) === month).map((c) => {
                const person = personColor(members, c.user_id);
                const mine = c.user_id === userId;
                return (
                  // Garis warna menandai pemiliknya; tombol hapus hanya ada di setoran sendiri.
                  <View key={c.id} style={{ borderLeftWidth: 4, borderLeftColor: person.color, borderRadius: 8, paddingLeft: 8, marginTop: 4, backgroundColor: mine ? person.soft : 'transparent' }}>
                    <ListRow left={<Avatar name={nameOf(c.user_id)} colors={person} />} title={mine ? 'You' : nameOf(c.user_id)}
                      subtitle={dateLabel(new Date(c.contributed_at))} value={formatRupiah(c.amount)}
                      right={mine ? <IconButton icon="trash-outline" size={18} label={`Delete my top-up of ${formatRupiah(c.amount)}`} onPress={() => { haptic.tap(); setRemoving(c); }} /> : <View style={{ width: 48 }} />} />
                  </View>
                );
              })}
            </Card>
          ))}
          {history.length > 3 && <Button kind="secondary" title={allTopUps ? 'Show less' : `See all top-ups (${history.length})`} onPress={() => setAllTopUps(!allTopUps)} />}
        </>
      )}
      <AmountSheet visible={sheet === 'topup'} onClose={() => setSheet(null)} title="Add funds" initial={0} onSave={topUp} />
      <AmountSheet visible={sheet === 'target'} onClose={() => setSheet(null)} title="My monthly target" initial={myTarget} onSave={saveTarget} allowZero />
      <ConfirmSheet visible={!!removing} onClose={() => setRemoving(null)} title="Delete contribution?" danger confirm="Delete"
        message={removing ? formatRupiah(removing.amount) : ''} onConfirm={remove} />
    </ScrollView>
  );
}

import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Button, Card, ErrorText, ExpenseRow, s } from '../components/ui';
import { supabase } from '../lib/supabase';
import { formatRupiah } from '../lib/money';
import { dateLabel, friendlyError, monthLabel, monthRange, type Contribution, type Expense } from '../lib/data';
import { useApp } from '../session';
import { fetchPlans, type Plan } from '../lib/plans';
import { FadeIn } from '../components/art';
import { Progress } from './PlanDetail';
import { C } from '../theme';

export function HomeScreen() {
  const nav = useNavigation<any>();
  const { userId, members, coupleId, version, refresh, error: appError } = useApp();
  const [month, setMonth] = useState<Expense[]>([]);
  const [recent, setRecent] = useState<Expense[]>([]);
  const [balance, setBalance] = useState(0);
  const [contribs, setContribs] = useState<Contribution[]>([]);
  const [error, setError] = useState('');
  const [upcoming, setUpcoming] = useState<Plan | null>(null);

  const load = useCallback(async () => {
    const { start, end } = monthRange(0);
    const [m, r, w, c] = await Promise.all([
      supabase.from('expenses').select('*').gte('spent_at', start.toISOString()).lt('spent_at', end.toISOString()),
      supabase.from('expenses').select('*').order('spent_at', { ascending: false }).limit(5),
      supabase.from('wallet_balances').select('balance'),
      supabase.from('wallet_contributions').select('*').gte('contributed_at', start.toISOString()).lt('contributed_at', end.toISOString()),
    ]);
    const failed = m.error ?? r.error ?? w.error ?? c.error;
    if (failed) return setError(friendlyError(failed));
    setError('');
    setMonth(m.data as Expense[]); setRecent(r.data as Expense[]);
    setBalance(w.data![0]?.balance ?? 0); setContribs(c.data as Contribution[]);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    try {
      const plans = await fetchPlans(today, new Date(today.getTime() + 180 * 86400000));
      setUpcoming(plans.find((p) => !p.completed_at) ?? null);
    } catch (e) { setError(friendlyError(e as Error)); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load, version]));

  const total = (type: string) => month.filter((e) => e.type === type).reduce((a, e) => a + e.amount, 0);
  const me = members.find((m) => m.user_id === userId);

  return (
    <ScrollView contentContainerStyle={s.screen} refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <Text style={s.h1}>Hai, {me?.name ?? ''} 👋</Text>
          <Text style={s.muted}>{monthLabel(new Date())}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <Pressable onPress={() => nav.navigate('Notifications')}><Text style={{ fontSize: 30 }}>🔔</Text></Pressable>
          <Pressable onPress={() => nav.navigate('Profile')}><Text style={{ fontSize: 30 }}>⚙️</Text></Pressable>
        </View>
      </View>
      <ErrorText>{appError ?? error}</ErrorText>

      {coupleId ? (
        <Card style={{ backgroundColor: C.pink }}>
          <Text style={{ color: '#fff' }}>Saldo Dating Wallet</Text>
          <Text style={{ color: '#fff', fontSize: 32, fontWeight: '800' }}>{formatRupiah(balance)}</Text>
          {members.map((m) => (
            <Text key={m.user_id} style={{ color: '#fff' }}>
              {m.name}: {formatRupiah(contribs.filter((c) => c.user_id === m.user_id).reduce((a, c) => a + c.amount, 0))} bulan ini
            </Text>
          ))}
        </Card>
      ) : (
        <Card style={{ backgroundColor: C.peach }}>
          <Text style={s.h2}>Hubungkan pasanganmu 💞</Text>
          <Button title="Hubungkan sekarang" onPress={() => nav.navigate('Profile')} />
        </Card>
      )}

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Card style={{ flex: 1 }}><Text style={s.muted}>🔒 Personal</Text><Text style={s.h2}>{formatRupiah(total('personal'))}</Text></Card>
        <Card style={{ flex: 1 }}><Text style={s.muted}>💞 Dating</Text><Text style={s.h2}>{formatRupiah(total('dating'))}</Text></Card>
      </View>

      <Button title="＋ Catat pengeluaran" onPress={() => nav.navigate('ExpenseForm')} />

      {coupleId && (
        <FadeIn>
          <Card>
            <Text style={s.h2}>Upcoming Date 🗓️</Text>
            {upcoming ? (
              <Pressable onPress={() => nav.navigate('PlanDetail', { id: upcoming.id })} style={{ gap: 6 }}>
                <Text style={{ color: C.text, fontWeight: '600' }}>{upcoming.title} · {dateLabel(new Date(upcoming.starts_at))}</Text>
                <Progress actual={upcoming.actual} planned={upcoming.planned} />
              </Pressable>
            ) : <Text style={s.muted}>Belum ada jadwal.</Text>}
          </Card>
        </FadeIn>
      )}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title="📅 Kalender" onPress={() => nav.navigate('Calendar')} /></View>
        <View style={{ flex: 1 }}><Button kind="ghost" title="📊 Laporan" onPress={() => nav.navigate('Reports')} /></View>
      </View>

      <Card>
        <Text style={s.h2}>Transaksi terbaru</Text>
        {recent.length === 0 && <Text style={s.muted}>Belum ada transaksi.</Text>}
        {recent.map((e) => <ExpenseRow key={e.id} item={e} onPress={() => nav.navigate('ExpenseForm', { expense: e })} />)}
      </Card>
    </ScrollView>
  );
}

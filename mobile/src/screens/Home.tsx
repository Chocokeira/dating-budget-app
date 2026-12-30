import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chips, ErrorText, ExpenseRow, s } from '../components/ui';
import { dateLabel, friendlyError, monthLabel, monthRange, timeLabel, type Expense, type ExpenseType } from '../lib/data';
import { compactAmount, formatRupiah } from '../lib/money';
import { fetchPlans, type Plan } from '../lib/plans';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';
import { C } from '../theme';
import { Progress } from './PlanDetail';

const sum = (list: Expense[]) => list.reduce((a, e) => a + e.amount, 0);

export function HomeScreen() {
  const nav = useNavigation<any>();
  const { session, coupleId, goals, version, refresh, error: appError } = useApp();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(new Date());
  const [scope, setScope] = useState<ExpenseType | 'all'>('all');
  const [items, setItems] = useState<Expense[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [balance, setBalance] = useState(0);
  const [error, setError] = useState('');
  const { start, end } = monthRange(offset);
  const personalLimit = Number(session?.user.user_metadata?.personal_limit ?? 0);

  useFocusEffect(useCallback(() => {
    let active = true;
    const r = monthRange(offset);
    Promise.all([
      supabase.from('expenses').select('*').gte('spent_at', r.start.toISOString()).lt('spent_at', r.end.toISOString()).order('spent_at', { ascending: false }),
      supabase.from('wallet_balances').select('balance'),
      fetchPlans(r.start, r.end),
    ]).then(([e, w, p]) => {
      if (!active) return;
      const failed = e.error ?? w.error;
      if (failed) return setError(friendlyError(failed));
      setItems(e.data as Expense[]); setBalance(w.data![0]?.balance ?? 0); setPlans(p); setError('');
    }, (e) => { if (active) setError(friendlyError(e)); });
    return () => { active = false; };
  }, [offset, version]));

  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const shown = items.filter((e) => scope === 'all' || e.type === scope);
  const onDay = shown.filter((e) => same(new Date(e.spent_at), selected));
  const dayPlans = plans.filter((p) => same(new Date(p.starts_at), selected));
  const lead = (start.getDay() + 6) % 7;
  const days = new Date(end.getTime() - 1).getDate();
  const cells = [...Array(lead).fill(0), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(0);
  const move = (n: number) => { setOffset(offset + n); setSelected(monthRange(offset + n).start); };

  const targets = [
    { label: 'My monthly limit', actual: sum(items.filter((e) => e.type === 'personal')), planned: personalLimit },
    { label: 'Dating monthly limit', actual: sum(items.filter((e) => e.type === 'dating')), planned: coupleId ? goals.datingLimit : 0 },
  ].filter((t) => t.planned > 0);
  const savingPct = goals.savings ? Math.max(0, Math.min(100, (balance / goals.savings) * 100)) : 0;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.screen} refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable hitSlop={12} onPress={() => move(-1)}><Text style={s.h1}>‹</Text></Pressable>
          <Text style={s.h2}>{monthLabel(start)}</Text>
          <Pressable hitSlop={12} onPress={() => move(1)}><Text style={s.h1}>›</Text></Pressable>
          <Pressable hitSlop={12} onPress={() => nav.navigate('Notifications')}><Text style={{ fontSize: 22 }}>🔔</Text></Pressable>
        </View>
        <ErrorText>{appError ?? error}</ErrorText>

        <View style={{ alignItems: 'center' }}>
          <Text style={s.muted}>Spent this month</Text>
          <Text style={{ fontSize: 34, fontWeight: '800', color: C.text }}>{formatRupiah(sum(shown))}</Text>
        </View>
        {coupleId && <Chips value={scope} onChange={setScope} options={[{ value: 'all', label: 'All' }, { value: 'personal', label: 'Personal' }, { value: 'dating', label: 'Dating' }]} />}

        <Card style={{ paddingHorizontal: 6 }}>
          <View style={{ flexDirection: 'row' }}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <Text key={d} style={[s.muted, { flex: 1, textAlign: 'center', fontSize: 11 }]}>{d}</Text>)}
          </View>
          {Array.from({ length: cells.length / 7 }, (_, w) => (
            <View key={w} style={{ flexDirection: 'row' }}>
              {cells.slice(w * 7, w * 7 + 7).map((n, i) => {
                if (!n) return <View key={i} style={{ flex: 1 }} />;
                const date = new Date(start.getFullYear(), start.getMonth(), n);
                const active = same(date, selected);
                const total = sum(shown.filter((e) => same(new Date(e.spent_at), date)));
                return (
                  <Pressable key={i} onPress={() => setSelected(date)}
                    style={{ flex: 1, alignItems: 'center', height: 50, paddingTop: 4, borderRadius: 12, backgroundColor: active ? C.pinkSoft : 'transparent' }}>
                    <Text style={{ color: C.text, fontWeight: same(date, new Date()) ? '800' : '400' }}>
                      {n}{plans.some((p) => same(new Date(p.starts_at), date)) ? '♥' : ''}
                    </Text>
                    {total > 0 && <Text numberOfLines={1} style={{ color: C.danger, fontSize: 10, fontWeight: '700' }}>-{compactAmount(total)}</Text>}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </Card>

        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={s.h2}>Targets 🎯</Text>
            <Text style={{ color: C.accentText, fontWeight: '700' }} onPress={() => nav.navigate('Goals')}>Set targets</Text>
          </View>
          {targets.map((t) => <View key={t.label} style={{ gap: 4 }}><Text style={{ color: C.text }}>{t.label}</Text><Progress actual={t.actual} planned={t.planned} /></View>)}
          {!!coupleId && goals.savings > 0 && (
            <View style={{ gap: 4 }}>
              <Text style={{ color: C.text }}>Savings goal (Dating Wallet)</Text>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: C.pinkSoft }}>
                <View style={{ height: 10, borderRadius: 5, width: `${savingPct}%`, backgroundColor: C.pink }} />
              </View>
              <Text style={{ color: C.muted, fontSize: 12 }}>{formatRupiah(balance)} of {formatRupiah(goals.savings)} · {Math.round(savingPct)}%</Text>
            </View>
          )}
          {!targets.length && !(coupleId && goals.savings > 0) && <Text style={s.muted}>No targets yet.</Text>}
        </Card>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={s.h2}>{dateLabel(selected)}</Text>
          <Text style={{ color: C.danger, fontWeight: '700' }}>{sum(onDay) ? `-${formatRupiah(sum(onDay))}` : ''}</Text>
        </View>
        {dayPlans.map((p) => (
          <Pressable key={p.id} onPress={() => nav.navigate('PlanDetail', { id: p.id })}>
            <Card style={{ backgroundColor: C.lavenderSoft }}>
              <Text style={s.h2}>💕 {p.title} · {timeLabel(new Date(p.starts_at))}</Text>
              <Progress actual={p.actual} planned={p.planned} />
            </Card>
          </Pressable>
        ))}
        <Card>
          {!onDay.length && <Text style={s.muted}>No expenses on this day.</Text>}
          {onDay.map((e) => <ExpenseRow key={e.id} item={e} onPress={() => nav.navigate('ExpenseForm', { expense: e })} />)}
        </Card>
        <Button title="＋ Add expense" onPress={() => nav.navigate('ExpenseForm', { date: selected.toISOString() })} />
        {coupleId
          ? <Button kind="ghost" title="Plan a date" onPress={() => nav.navigate('PlanForm', { date: selected.toISOString() })} />
          : <Button kind="ghost" title="Connect your partner 💞" onPress={() => nav.navigate('Profile')} />}
        <Button kind="ghost" title="See all transactions" onPress={() => nav.navigate('Transactions')} />
      </ScrollView>
    </SafeAreaView>
  );
}

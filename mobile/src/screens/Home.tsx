import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import React, { useRef, useState } from 'react';
import { PanResponder, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Card, EmptyState, ErrorState, ExpenseRow, Fab, Hero, IconButton, SectionTitle, PressableScale, ProgressBar, SegmentedControl, Skeleton, Switcher, personColor, s } from '../components/ui';
import { dateLabel, monthLabel, monthRange, timeLabel, type Expense, type ExpenseType } from '../lib/data';
import { sameDay } from '../lib/dates';
import { fetchExpenses } from '../lib/expenses';
import { compactAmount, formatRupiah } from '../lib/money';
import { fetchPlans } from '../lib/plans';
import { supabase } from '../lib/supabase';
import { unwrap, useQuery } from '../lib/useQuery';
import { useApp } from '../session';
import { C } from '../theme';

const sum = (list: Expense[]) => list.reduce((a, e) => a + e.amount, 0);

export function HomeScreen() {
  const nav = useNavigation<any>();
  const { session, userId, coupleId, members, goals, error: appError, refresh } = useApp();
  const me = members.find((m) => m.user_id === userId);
  const [view, setView] = useState({ offset: 0, day: new Date() });
  const [scope, setScope] = useState<ExpenseType | 'all'>('all');
  const { start, end } = monthRange(view.offset);
  const personalLimit = Number(session?.user.user_metadata?.personal_limit ?? 0);

  const q = useQuery(`home:${view.offset}`, async () => {
    const range = monthRange(view.offset);
    const [items, wallet, plans, latest, seen] = await Promise.all([
      fetchExpenses(range.start, range.end),
      supabase.from('wallet_balances').select('balance'),
      fetchPlans(range.start, range.end),
      supabase.from('notifications').select('created_at').order('created_at', { ascending: false }).limit(1),
      AsyncStorage.getItem(`notifSeen:${userId}`),
    ]);
    const newest = unwrap(latest)[0]?.created_at;
    return { items, plans, balance: unwrap(wallet)[0]?.balance ?? 0, unread: !!newest && (!seen || newest > seen) };
  });

  // Bulan berjalan memilih hari ini; bulan lain memilih tanggal 1.
  const move = (n: number) => setView((v) => ({ offset: v.offset + n, day: v.offset + n === 0 ? new Date() : monthRange(v.offset + n).start }));
  const swipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > 2 * Math.abs(g.dy),
    onPanResponderRelease: (_e, g) => { if (Math.abs(g.dx) > 60) move(g.dx < 0 ? 1 : -1); },
  })).current;

  const items = q.data?.items ?? [];
  const plans = q.data?.plans ?? [];
  const shown = items.filter((e) => scope === 'all' || e.type === scope);
  const onDay = shown.filter((e) => sameDay(new Date(e.spent_at), view.day));
  const dayPlans = plans.filter((p) => sameDay(new Date(p.starts_at), view.day));
  const lead = (start.getDay() + 6) % 7;
  const days = new Date(end.getTime() - 1).getDate();
  const cells = [...Array(lead).fill(0), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(0);

  const limits = [
    { label: 'My monthly limit', actual: sum(items.filter((e) => e.type === 'personal')), planned: personalLimit },
    { label: 'Dating monthly limit', actual: sum(items.filter((e) => e.type === 'dating')), planned: coupleId ? goals.datingLimit : 0 },
  ].filter((t) => t.planned > 0);
  const saving = coupleId && goals.savings > 0;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.screen}
        refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={() => { refresh(); q.pull(); }} colors={[C.primary]} />}>
        <Hero style={{ alignItems: 'center', paddingHorizontal: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', paddingHorizontal: 8, gap: 8 }}>
            <View style={{ flex: 1, alignItems: 'flex-start' }}>
              <PressableScale onPress={() => nav.navigate('Profile')} accessibilityLabel="Profile"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 4, paddingRight: 14, borderRadius: 32, backgroundColor: C.card, maxWidth: '100%' }}>
                <Avatar name={me?.name ?? '?'} size={48} colors={personColor(members, userId)} />
                <View style={{ flexShrink: 1 }}>
                  <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[s.h2]}>Hi, {me?.name}</Text>
                  <Text maxFontSizeMultiplier={1.1} style={s.muted}>View profile</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </PressableScale>
            </View>
            <View>
              <IconButton icon="notifications-outline" color={C.onPrimary} label={q.data?.unread ? 'Notifications, unread' : 'Notifications'} onPress={() => nav.navigate('Notifications')} />
              {q.data?.unread && <View style={{ position: 'absolute', top: 10, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: C.peach }} />}
            </View>
          </View>
          <View style={{ alignSelf: 'stretch' }}><Switcher color={C.onPrimary} title={monthLabel(start)} onPrevious={() => move(-1)} onNext={() => move(1)} /></View>
          <Text style={[s.muted, s.onHero]}>{view.offset === 0 ? 'Spent this month' : `Spent in ${monthLabel(start)}`}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[s.hero, s.onHero]}>{q.data ? formatRupiah(sum(shown)) : '…'}</Text>
        </Hero>
        <ErrorState message={appError ?? q.error} onRetry={() => { refresh(); q.reload(); }} />
        {coupleId && <SegmentedControl value={scope} onChange={setScope} options={[{ value: 'all', label: 'All' }, { value: 'dating', label: 'Dating' }, { value: 'personal', label: 'Personal' }]} />}

        <View {...swipe.panHandlers}>
          <Card style={{ paddingHorizontal: 4, paddingVertical: 8, gap: 2 }}>
            <View style={{ flexDirection: 'row' }}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <Text key={d} maxFontSizeMultiplier={1.1} style={[s.muted, { flex: 1, textAlign: 'center', fontSize: 11 }]}>{d}</Text>)}
            </View>
            {Array.from({ length: cells.length / 7 }, (_, w) => (
              <View key={w} style={{ flexDirection: 'row' }}>
                {cells.slice(w * 7, w * 7 + 7).map((n, i) => {
                  if (!n) return <View key={i} style={{ flex: 1 }} />;
                  const date = new Date(start.getFullYear(), start.getMonth(), n);
                  const active = sameDay(date, view.day);
                  const today = sameDay(date, new Date());
                  const total = sum(shown.filter((e) => sameDay(new Date(e.spent_at), date)));
                  const planned = plans.some((p) => sameDay(new Date(p.starts_at), date));
                  return (
                    <Pressable key={i} onPress={() => setView((v) => ({ ...v, day: date }))} accessibilityRole="button"
                      accessibilityLabel={`${dateLabel(date)}${total ? `, spent ${formatRupiah(total)}` : ''}${planned ? ', date planned' : ''}`}
                      accessibilityState={{ selected: active }}
                      style={{ flex: 1, alignItems: 'center', minHeight: 52, paddingTop: 2, borderRadius: 12, backgroundColor: active ? C.primarySoft : 'transparent' }}>
                      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: today ? 2 : 0, borderColor: C.primary }}>
                        <Text maxFontSizeMultiplier={1.1} style={[s.number, { color: C.text, fontSize: 13, fontWeight: today ? '800' : '400' }]}>{n}</Text>
                      </View>
                      {total > 0 && <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[s.number, { color: C.danger, fontSize: 11, fontWeight: '700' }]}>-{compactAmount(total)}</Text>}
                      {planned && <Ionicons name="heart" size={10} color={C.primary} />}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </Card>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={s.h2}>{dateLabel(view.day)}</Text>
            {!!sum(onDay) && <Text style={[s.number, { color: C.danger, fontWeight: '700' }]}>-{formatRupiah(sum(onDay))}</Text>}
          </View>
          <Button kind="text" icon="heart-outline" title={coupleId ? 'Plan a date' : 'Connect partner'}
            onPress={() => (coupleId ? nav.navigate('PlanForm', { date: view.day.toISOString() }) : nav.navigate('Partner'))} />
        </View>
        {dayPlans.map((p) => (
          <PressableScale key={p.id} onPress={() => nav.navigate('PlanDetail', { id: p.id })}>
            <Card style={{ backgroundColor: C.accentSoft }}>
              <Text style={s.h2}>{p.title} · {timeLabel(new Date(p.starts_at))}</Text>
              <ProgressBar actual={p.actual} planned={p.planned} />
            </Card>
          </PressableScale>
        ))}
        {!q.data ? (!q.error && <Skeleton />) : (
          <Card>
            {!onDay.length && <EmptyState icon="receipt-outline" text="No expenses on this day." />}
            {onDay.map((e) => <ExpenseRow key={e.id} item={e} onPress={() => nav.navigate('ExpenseForm', { expense: e })} />)}
            <Button kind="text" title="See all transactions" onPress={() => nav.navigate('Transactions')} />
          </Card>
        )}
        <Card>
          <SectionTitle icon="flag-outline" title="Targets" color={C.primary}
            right={<Button kind="text" title={limits.length || saving ? 'Edit' : 'Set up'} onPress={() => nav.navigate('Goals')} />} />
          {limits.map((t) => <View key={t.label} style={{ gap: 4 }}><Text style={s.body}>{t.label}</Text><ProgressBar actual={t.actual} planned={t.planned} /></View>)}
          {saving && <View style={{ gap: 4 }}><Text style={s.body}>Savings goal</Text><ProgressBar actual={q.data?.balance ?? 0} planned={goals.savings} color={C.success} /></View>}
          {!limits.length && !saving && <Text style={s.muted}>Set a monthly limit to see your progress here.</Text>}
        </Card>

      </ScrollView>
      <Fab label="Add expense" onPress={() => nav.navigate('ExpenseForm', { date: view.day.toISOString() })} />
    </SafeAreaView>
  );
}

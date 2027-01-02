import { useNavigation } from '@react-navigation/native';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { Donut, LineChart, SplitBar } from '../components/charts';
import { OptionSheet, PickerRow } from '../components/sheet';
import { useToast } from '../components/snackbar';
import { Card, EmptyState, ErrorState, Hero, IconButton, IconCircle, PressableScale, ProgressBar, SegmentedControl, Skeleton, Switcher, personColor, s } from '../components/ui';
import { CATEGORIES, friendlyError, type Category, type Contribution, type ExpenseType } from '../lib/data';
import { percentChange } from '../lib/dates';
import { fetchExpenses } from '../lib/expenses';
import { formatRupiah } from '../lib/money';
import { reportHtml } from '../lib/pdf';
import { fetchPlans } from '../lib/plans';
import { dateLabel, timeLabel } from '../lib/data';
import { byCategory, periodRange, reportFileName, sum, trendBuckets, within, type Period } from '../lib/report';
import { supabase } from '../lib/supabase';
import { unwrap, useQuery } from '../lib/useQuery';
import { useApp } from '../session';
import { C, CATEGORY_COLORS } from '../theme';

const FILTERS = { all: 'All', personal: 'Personal', dating: 'Dating' } as const;

export function ReportsScreen() {
  const nav = useNavigation<any>();
  const { members, userId } = useApp();
  const toast = useToast();
  const [period, setPeriod] = useState<Period>('month');
  const [offset, setOffset] = useState(0);
  const [type, setType] = useState<ExpenseType | 'all'>('all');
  const [picking, setPicking] = useState(false);
  const range = periodRange(period, offset);
  const previous = periodRange(period, offset - 1);
  const buckets = trendBuckets(period, range);

  const q = useQuery(`report:${period}:${offset}`, async () => {
    const r = periodRange(period, offset);
    const before = periodRange(period, offset - 1).start;
    const first = trendBuckets(period, r)[0]?.start ?? r.start;
    const [items, plans, contribs] = await Promise.all([
      fetchExpenses(first < before ? first : before, r.end),
      fetchPlans(r.start, r.end),
      supabase.from('wallet_contributions').select('*').gte('contributed_at', r.start.toISOString()).lt('contributed_at', r.end.toISOString()).order('contributed_at'),
    ]);
    return { items, plans, contribs: unwrap(contribs) as Contribution[] };
  });

  const items = q.data?.items ?? [];
  const plans = q.data?.plans ?? [];
  const contribs = q.data?.contribs ?? [];
  const filtered = items.filter((e) => type === 'all' || e.type === type);
  const current = within(filtered, range.start, range.end);
  const total = sum(current);
  const change = percentChange(total, sum(within(filtered, previous.start, previous.end)));
  const inPeriod = within(items, range.start, range.end);
  const categories = byCategory(current).map((c) => {
    const key = c.category as Category;
    return { key, label: CATEGORIES[key].label, value: c.total, color: CATEGORY_COLORS[key] };
  });
  const compare = [
    { label: 'Personal', value: sum(inPeriod.filter((e) => e.type === 'personal')), color: C.chartColors[1] },
    { label: 'Dating', value: sum(inPeriod.filter((e) => e.type === 'dating')), color: C.chartColors[0] },
  ];
  const trend = buckets.map((b) => ({ label: b.label, value: sum(within(filtered, b.start, b.end)) }));
  const nameOf = (id: string) => members.find((m) => m.user_id === id)?.name ?? 'Partner';

  async function exportPdf() {
    if (!q.data) return;
    try {
      const now = new Date();
      const owner = nameOf(userId);
      const { uri } = await Print.printToFileAsync({
        html: reportHtml({ owner, exportedAt: `${dateLabel(now)} ${timeLabel(now)}`, label: range.label, items: current, categories, compare, plans, contribs, nameOf, filter: type }),
      });
      // Hasil cetak bernama acak; salin ke nama yang jelas sebelum dibagikan.
      const named = new File(Paths.cache, reportFileName(owner, range, type, now));
      if (named.exists) named.delete();
      await new File(uri).copy(named);
      await Sharing.shareAsync(named.uri, { mimeType: 'application/pdf', dialogTitle: 'Save or share report' });
    } catch (e) { toast(friendlyError(e as Error)); }
  }
  const pdf = useRef(exportPdf);
  pdf.current = exportPdf;
  useLayoutEffect(() => {
    nav.setOptions({ headerRight: () => <IconButton icon="download-outline" label="Download PDF report" onPress={() => pdf.current()} /> });
  }, [nav]);

  return (
    <ScrollView contentContainerStyle={s.screen} refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.pull} colors={[C.primary]} />}>
      <SegmentedControl value={period} onChange={(p) => { setPeriod(p); setOffset(0); }}
        options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} />
      <Switcher title={range.label} onPrevious={() => setOffset(offset - 1)} onNext={() => setOffset(offset + 1)} />
      <View style={{ alignSelf: 'flex-end' }}><PickerRow label="Show" value={FILTERS[type]} onPress={() => setPicking(true)} /></View>
      <ErrorState message={q.error} onRetry={q.reload} />
      {!q.data ? (!q.error && <Skeleton rows={3} height={120} />) : (
        <>
          <Hero style={{ alignItems: 'center' }}>
            <Text style={[s.muted, s.onHero]}>Total spending</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[s.hero, s.onHero]}>{formatRupiah(total)}</Text>
            {change !== null && <Text style={[s.muted, s.onHero]}>{change > 0 ? '▲' : change < 0 ? '▼' : ''} {Math.abs(change)}% vs previous {period}</Text>}
          </Hero>
          {!current.length ? (
            <EmptyState icon="pie-chart-outline" text="No spending in this period." action="Add expense" onAction={() => nav.navigate('ExpenseForm')} />
          ) : (
            <>
              <Card style={{ gap: 12 }}>
                <Text style={s.h2}>By category</Text>
                <Donut data={categories} total={total} />
                {categories.map((c) => (
                  <PressableScale key={c.key} accessibilityLabel={`${c.label}, ${formatRupiah(c.value)}`}
                    onPress={() => nav.navigate('Transactions', { from: range.start.toISOString(), to: range.end.toISOString(), label: range.label, category: c.key, type })}
                    style={s.row}>
                    <IconCircle icon={CATEGORIES[c.key].icon} color={c.color} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                        <Text numberOfLines={1} style={[s.body, { flexShrink: 1 }]}>{c.label}</Text>
                        <Text style={[s.body, s.number, { fontWeight: '700' }]}>{formatRupiah(c.value)}</Text>
                      </View>
                      <ProgressBar actual={c.value} planned={total} color={c.color} caption={false} />
                    </View>
                  </PressableScale>
                ))}
              </Card>
              <Card><Text style={s.h2}>Personal vs Dating</Text><SplitBar left={compare[0]} right={compare[1]} /></Card>
            </>
          )}
          <Card><Text style={s.h2}>{period === 'day' ? '7-day trend' : 'Spending trend'}</Text><LineChart key={`${period}:${offset}:${type}`} points={trend} /></Card>
          {plans.length > 0 && (
            <Card style={{ gap: 12 }}>
              <Text style={s.h2}>Planned vs actual dates</Text>
              {plans.map((p) => <View key={p.id} style={{ gap: 4 }}><Text style={s.body}>{p.title}</Text><ProgressBar actual={p.actual} planned={p.planned} /></View>)}
            </Card>
          )}
          {contribs.length > 0 && (
            <Card style={{ gap: 12 }}>
              <Text style={s.h2}>Wallet contributions</Text>
              <SplitBar
                left={{ label: members[0]?.name ?? 'You', color: personColor(members, members[0]?.user_id ?? '').color, value: sum2(contribs, members[0]?.user_id) }}
                right={{ label: members[1]?.name ?? 'Partner', color: personColor(members, members[1]?.user_id ?? '').color, value: sum2(contribs, members[1]?.user_id) }} />
            </Card>
          )}
        </>
      )}
      <OptionSheet visible={picking} onClose={() => setPicking(false)} title="Show" value={type} onSelect={setType}
        options={(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((value) => ({ value, label: FILTERS[value] }))} />
    </ScrollView>
  );
}

const sum2 = (list: Contribution[], userId?: string) => list.filter((c) => c.user_id === userId).reduce((a, c) => a + c.amount, 0);

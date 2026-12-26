import { useFocusEffect } from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Bars, LineChart, PALETTE, Pie } from '../components/charts';
import { Button, Card, Chips, ErrorText, s } from '../components/ui';
import { CATEGORIES, friendlyError, type Category, type Contribution, type Expense, type ExpenseType } from '../lib/data';
import { formatRupiah } from '../lib/money';
import { reportHtml } from '../lib/pdf';
import { fetchPlans, type Plan } from '../lib/plans';
import { byCategory, periodRange, sum, trendBuckets, within, type Period } from '../lib/report';
import { supabase } from '../lib/supabase';
import { useApp } from '../session';

/** PostgREST membatasi jumlah baris per permintaan, jadi ambil bertahap. */
async function fetchExpenses(from: Date, to: Date): Promise<Expense[]> {
  const all: Expense[] = [];
  for (let page = 0; ; page++) {
    const { data, error } = await supabase.from('expenses').select('*')
      .gte('spent_at', from.toISOString()).lt('spent_at', to.toISOString())
      .order('spent_at').order('id').range(page * 500, page * 500 + 499);
    if (error) throw error;
    all.push(...(data as Expense[]));
    if (data.length < 500) return all;
  }
}

export function ReportsScreen() {
  const { members, version } = useApp();
  const [period, setPeriod] = useState<Period>('month');
  const [offset, setOffset] = useState(0);
  const [type, setType] = useState<ExpenseType | 'all'>('all');
  const [items, setItems] = useState<Expense[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [contribs, setContribs] = useState<Contribution[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const range = periodRange(period, offset);
  const buckets = trendBuckets(period, range);

  useFocusEffect(useCallback(() => {
    let active = true;
    const r = periodRange(period, offset);
    const from = trendBuckets(period, r)[0].start;
    Promise.all([
      fetchExpenses(from, r.end),
      fetchPlans(r.start, r.end),
      supabase.from('wallet_contributions').select('*').gte('contributed_at', r.start.toISOString()).lt('contributed_at', r.end.toISOString()).order('contributed_at'),
    ]).then(([e, p, c]) => {
      if (!active) return;
      if (c.error) return setError(friendlyError(c.error));
      setItems(e); setPlans(p); setContribs(c.data as Contribution[]); setError('');
    }, (e) => { if (active) setError(friendlyError(e)); });
    return () => { active = false; };
  }, [period, offset, version]));

  const filtered = items.filter((e) => type === 'all' || e.type === type);
  const current = within(filtered, range.start, range.end);
  const inPeriod = within(items, range.start, range.end);
  const categories = byCategory(current).map((c, i) => ({
    label: CATEGORIES[c.category as Category].label, value: c.total, color: PALETTE[i % PALETTE.length],
  }));
  const compare = [
    { label: 'Personal', value: sum(inPeriod.filter((e) => e.type === 'personal')), color: PALETTE[1] },
    { label: 'Dating', value: sum(inPeriod.filter((e) => e.type === 'dating')), color: PALETTE[0] },
  ];
  const trend = buckets.map((b) => ({ label: b.label, value: sum(within(filtered, b.start, b.end)) }));
  const nameOf = (id: string) => members.find((m) => m.user_id === id)?.name ?? 'Pasangan';

  async function exportPdf() {
    setBusy(true); setError('');
    try {
      const { uri } = await Print.printToFileAsync({
        html: reportHtml({ label: range.label, items: current, categories, compare, plans, contribs, nameOf, filter: type }),
      });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Simpan atau bagikan laporan' });
    } catch (e) { setError(friendlyError(e as Error)); }
    setBusy(false);
  }

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Chips value={period} onChange={(p) => { setPeriod(p); setOffset(0); }}
        options={[{ value: 'day', label: 'Harian' }, { value: 'week', label: 'Mingguan' }, { value: 'month', label: 'Bulanan' }, { value: 'year', label: 'Tahunan' }]} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Button kind="ghost" title="  ‹  " onPress={() => setOffset(offset - 1)} />
        <Text style={s.h2}>{range.label}</Text>
        <Button kind="ghost" title="  ›  " onPress={() => setOffset(offset + 1)} />
      </View>
      <Chips value={type} onChange={setType} options={[{ value: 'all', label: 'Semua' }, { value: 'personal', label: 'Personal' }, { value: 'dating', label: 'Dating' }]} />
      <ErrorText>{error}</ErrorText>
      <Card>
        <Text style={s.muted}>Total pengeluaran</Text>
        <Text style={s.h1}>{formatRupiah(sum(current))}</Text>
        {categories[0] && <Text style={s.muted}>Terbesar: {categories[0].label}</Text>}
      </Card>
      <Card><Text style={s.h2}>Per kategori</Text>{categories.length ? <Pie data={categories} /> : <Text style={s.muted}>Belum ada data.</Text>}</Card>
      <Card><Text style={s.h2}>Personal vs Dating</Text><Bars data={compare} /></Card>
      <Card><Text style={s.h2}>{period === 'day' ? 'Tren 7 hari' : 'Tren pengeluaran'}</Text><LineChart points={trend} /></Card>
      <Card>
        <Text style={s.h2}>Rencana vs realisasi dating</Text>
        {!plans.length && <Text style={s.muted}>Tidak ada rencana pada periode ini.</Text>}
        {plans.map((p) => (
          <View key={p.id} style={{ gap: 4 }}>
            <Text style={s.muted}>{p.title}</Text>
            <Bars data={[{ label: 'Rencana', value: p.planned, color: PALETTE[1] }, { label: 'Realisasi', value: p.actual, color: PALETTE[0] }]} />
          </View>
        ))}
      </Card>
      <Card>
        <Text style={s.h2}>Kontribusi Dating Wallet</Text>
        {!contribs.length && <Text style={s.muted}>Belum ada kontribusi pada periode ini.</Text>}
        {!!contribs.length && <Bars data={members.map((m, i) => ({ label: m.name, color: PALETTE[i % 2], value: contribs.filter((c) => c.user_id === m.user_id).reduce((a, c) => a + c.amount, 0) }))} />}
      </Card>
      <Button title="Unduh laporan PDF" onPress={exportPdf} busy={busy} />
    </ScrollView>
  );
}

import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { RefreshControl, SectionList, Text, View } from 'react-native';
import { CategoryGrid } from '../components/category';
import { haptic } from '../components/motion';
import { BottomSheet, ConfirmSheet, OptionSheet } from '../components/sheet';
import { useToast } from '../components/snackbar';
import { Button, EmptyState, ErrorState, ExpenseRow, Fab, IconButton, SegmentedControl, Skeleton, Switcher, TextField, s } from '../components/ui';
import { CATEGORIES, friendlyError, monthLabel, monthRange, type Category, type Expense, type ExpenseType } from '../lib/data';
import { groupByDay } from '../lib/dates';
import { deleteExpense, fetchExpenses } from '../lib/expenses';
import { formatRupiah } from '../lib/money';
import { useQuery } from '../lib/useQuery';
import { useApp } from '../session';
import { C } from '../theme';

/** Bisa dibuka dari laporan dengan rentang waktu, kategori, dan jenis tertentu. */
type Params = { from?: string; to?: string; label?: string; category?: Category; type?: ExpenseType | 'all' } | undefined;

export function TransactionsScreen() {
  const nav = useNavigation<any>();
  const params = useRoute().params as Params;
  const { bump } = useApp();
  const toast = useToast();
  const [offset, setOffset] = useState(0);
  const [type, setType] = useState<ExpenseType | 'all'>(params?.type ?? 'all');
  const [category, setCategory] = useState<Category | null>(params?.category ?? null);
  const [query, setQuery] = useState('');
  const [filtering, setFiltering] = useState(false);
  const [selected, setSelected] = useState<Expense | null>(null);
  const [sheet, setSheet] = useState<'actions' | 'delete' | null>(null);

  const range = params?.from ? { start: new Date(params.from), end: new Date(params.to!) } : monthRange(offset);
  const q = useQuery(`tx:${range.start.getTime()}:${range.end.getTime()}`, () => fetchExpenses(range.start, range.end));

  const text = query.trim().toLowerCase();
  const shown = (q.data ?? []).filter((e) =>
    (type === 'all' || e.type === type) && (!category || e.category === category) &&
    (!text || e.name.toLowerCase().includes(text) || (e.note ?? '').toLowerCase().includes(text)));

  async function remove() {
    try {
      await deleteExpense(selected!.id);
      haptic.warning(); toast('Deleted'); bump();
    } catch (e) { toast(friendlyError(e as Error)); }
  }

  return (
    <View style={{ flex: 1 }}>
      <SectionList
        sections={groupByDay(shown)}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.pull} colors={[C.primary]} />}
        renderSectionHeader={({ section }) => (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 16, paddingBottom: 4 }}>
            <Text style={s.h2}>{section.title}</Text>
            <Text style={[s.muted, s.number]}>{formatRupiah(section.total)}</Text>
          </View>
        )}
        renderItem={({ item }) => (
          <ExpenseRow item={item} onPress={() => nav.navigate('ExpenseForm', { expense: item })}
            onLongPress={() => { haptic.tap(); setSelected(item); setSheet('actions'); }} />
        )}
        ListHeaderComponent={
          <View style={{ gap: 8 }}>
            {params?.label ? <Text style={[s.h2, { textAlign: 'center' }]}>{params.label}</Text>
              : <Switcher title={monthLabel(range.start)} onPrevious={() => setOffset(offset - 1)} onNext={() => setOffset(offset + 1)} />}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><TextField icon="search" value={query} onChangeText={setQuery} onClear={() => setQuery('')} placeholder="Search name or note" /></View>
              <IconButton icon="options-outline" label="Filter by category" onPress={() => setFiltering(true)} />
            </View>
            <SegmentedControl value={type} onChange={setType} options={[{ value: 'all', label: 'All' }, { value: 'personal', label: 'Personal' }, { value: 'dating', label: 'Dating' }]} />
            {category && <Button kind="secondary" icon="close" title={`${CATEGORIES[category].short} filter`} onPress={() => setCategory(null)} style={{ alignSelf: 'flex-start' }} />}
            {q.data && <Text style={[s.muted, s.number]}>{shown.length} transactions · {formatRupiah(shown.reduce((a, e) => a + e.amount, 0))}</Text>}
            <ErrorState message={q.error} onRetry={q.reload} />
          </View>
        }
        ListEmptyComponent={
          q.data ? <EmptyState icon="receipt-outline" text={q.data.length ? 'Nothing matches your search or filter.' : 'No transactions yet.'}
            action={q.data.length ? 'Clear filters' : 'Add expense'}
            onAction={() => { if (!q.data!.length) return nav.navigate('ExpenseForm'); setQuery(''); setCategory(null); setType('all'); }} />
            : q.error ? undefined : <View style={{ paddingTop: 16 }}><Skeleton rows={5} /></View>
        }
      />
      <Fab label="Add expense" onPress={() => nav.navigate('ExpenseForm')} />
      <BottomSheet visible={filtering} onClose={() => setFiltering(false)} title="Category">
        <CategoryGrid value={category} columns={3} items={Object.keys(CATEGORIES) as Category[]} onChange={(c) => { setCategory(c); setFiltering(false); }} />
        <Button kind="secondary" title="All categories" onPress={() => { setCategory(null); setFiltering(false); }} />
      </BottomSheet>
      <OptionSheet visible={sheet === 'actions'} onClose={() => setSheet((v) => (v === 'actions' ? null : v))} title={selected?.name ?? ''}
        options={[{ value: 'edit', label: 'Edit', icon: 'create-outline' }, { value: 'delete', label: 'Delete', icon: 'trash-outline' }]}
        onSelect={(v) => (v === 'edit' ? nav.navigate('ExpenseForm', { expense: selected }) : setSheet('delete'))} />
      <ConfirmSheet visible={sheet === 'delete'} onClose={() => setSheet(null)} title="Delete transaction?" danger confirm="Delete"
        message={selected ? `${selected.name} · ${formatRupiah(selected.amount)}` : ''} onConfirm={remove} />
    </View>
  );
}

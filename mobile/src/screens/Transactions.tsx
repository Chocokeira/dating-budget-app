import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { Button, Chips, ErrorText, ExpenseRow, Field, s } from '../components/ui';
import { supabase } from '../lib/supabase';
import { formatRupiah } from '../lib/money';
import { CATEGORIES, friendlyError, monthLabel, monthRange, type Category, type Expense, type ExpenseType } from '../lib/data';
import { useApp } from '../session';

export function TransactionsScreen() {
  const nav = useNavigation<any>();
  const { version } = useApp();
  const [offset, setOffset] = useState(0);
  const [type, setType] = useState<ExpenseType | 'all'>('all');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Expense[]>([]);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    const { start, end } = monthRange(offset);
    supabase.from('expenses').select('*').gte('spent_at', start.toISOString()).lt('spent_at', end.toISOString())
      .order('spent_at', { ascending: false })
      .then(({ data, error: e }) => {
        if (!active) return;
        setError(e ? friendlyError(e) : '');
        setItems((data ?? []) as Expense[]);
      });
    return () => { active = false; };
  }, [offset, version]));

  const q = query.trim().toLowerCase();
  const shown = items.filter((e) =>
    (type === 'all' || e.type === type) && (category === 'all' || e.category === category) &&
    (!q || e.name.toLowerCase().includes(q) || (e.note ?? '').toLowerCase().includes(q)));

  return (
    <FlatList
      data={shown}
      keyExtractor={(e) => e.id}
      contentContainerStyle={s.screen}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => <ExpenseRow item={item} onPress={() => nav.navigate('ExpenseForm', { expense: item })} />}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Button kind="ghost" title="  ‹  " onPress={() => setOffset(offset - 1)} />
            <Text style={s.h2}>{monthLabel(monthRange(offset).start)}</Text>
            <Button kind="ghost" title="  ›  " onPress={() => setOffset(offset + 1)} />
          </View>
          <Field label="Cari" value={query} onChangeText={setQuery} placeholder="Nama atau catatan" />
          <Chips value={type} onChange={setType} options={[{ value: 'all', label: 'Semua' }, { value: 'personal', label: 'Personal' }, { value: 'dating', label: 'Dating' }]} />
          <Chips value={category} onChange={setCategory}
            options={[{ value: 'all', label: 'Semua kategori' }, ...(Object.keys(CATEGORIES) as Category[]).map((k) => ({ value: k, label: `${CATEGORIES[k].emoji} ${CATEGORIES[k].label}` }))]} />
          <ErrorText>{error}</ErrorText>
          <Text style={s.muted}>{shown.length} transaksi · {formatRupiah(shown.reduce((a, e) => a + e.amount, 0))}</Text>
          <Button title="＋ Catat pengeluaran" onPress={() => nav.navigate('ExpenseForm')} />
        </View>
      }
    />
  );
}

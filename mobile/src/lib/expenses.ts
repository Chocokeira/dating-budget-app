import type { Expense } from './data';
import { supabase } from './supabase';

/** PostgREST membatasi jumlah baris per permintaan, jadi ambil bertahap. */
export async function fetchExpenses(from: Date, to: Date): Promise<Expense[]> {
  const all: Expense[] = [];
  for (let page = 0; ; page++) {
    const { data, error } = await supabase.from('expenses').select('*')
      .gte('spent_at', from.toISOString()).lt('spent_at', to.toISOString())
      .order('spent_at', { ascending: false }).order('id').range(page * 500, page * 500 + 499);
    if (error) throw error;
    all.push(...(data as Expense[]));
    if (data.length < 500) return all;
  }
}

export async function deleteExpense(id: string) {
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  if (error) throw error;
}

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Expense } from '../types';

export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('gm_expenses').select('*').order('expense_date', { ascending: false });
    if (error) console.error(error);
    setExpenses((data as Expense[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addExpense = async (input: { description: string; category: string | null; amount: number; expense_date: string; notes: string | null }) => {
    const { error } = await supabase.from('gm_expenses').insert(input);
    if (error) throw error;
    await refresh();
  };

  const updateExpense = async (id: string, input: Partial<Expense>) => {
    const { error } = await supabase.from('gm_expenses').update(input).eq('id', id);
    if (error) throw error;
    await refresh();
  };

  const deleteExpense = async (id: string) => {
    const { error } = await supabase.from('gm_expenses').delete().eq('id', id);
    if (error) throw error;
    await refresh();
  };

  return { expenses, loading, refresh, addExpense, updateExpense, deleteExpense };
}

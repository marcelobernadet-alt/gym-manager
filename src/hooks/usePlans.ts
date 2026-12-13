import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Plan } from '../types';

export function usePlans(opts: { includeInactive?: boolean } = {}) {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    let query = supabase.from('gm_plans').select('*').order('price');
    if (!opts.includeInactive) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (error) console.error(error);
    setPlans((data as Plan[]) ?? []);
    setLoading(false);
  }, [opts.includeInactive]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const createPlan = async (input: Omit<Plan, 'id' | 'created_at'>) => {
    const { error } = await supabase.from('gm_plans').insert(input);
    if (error) throw error;
    await refresh();
  };

  const updatePlan = async (id: string, input: Partial<Plan>) => {
    const { error } = await supabase.from('gm_plans').update(input).eq('id', id);
    if (error) throw error;
    await refresh();
  };

  const deletePlan = async (id: string) => {
    const { error } = await supabase.from('gm_plans').delete().eq('id', id);
    if (error) throw error;
    await refresh();
  };

  return { plans, loading, refresh, createPlan, updatePlan, deletePlan };
}

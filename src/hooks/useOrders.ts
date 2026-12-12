import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Order, OrderSource, SaleLine } from '../types';

export function useOrders(opts: { clientId?: string; all?: boolean } = {}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('gm_orders')
      .select('*, order_items:gm_order_items(*, products:gm_products(*)), profiles:gm_profiles!gm_orders_client_id_fkey(*)')
      .order('created_at', { ascending: false });
    if (!opts.all && opts.clientId) query = query.eq('client_id', opts.clientId);
    const { data, error } = await query;
    if (error) console.error(error);
    setOrders((data as Order[]) ?? []);
    setLoading(false);
  }, [opts.clientId, opts.all]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Charges a mix of product lines and/or a membership (cuota) line in one order.
  const charge = async (lines: SaleLine[], clientId: string | null, paymentMethod: string, source: OrderSource, notes?: string) => {
    const items = lines.map((l) =>
      l.kind === 'product'
        ? { kind: 'product', product_id: l.productId, quantity: l.quantity }
        : { kind: 'membership', membership_id: l.membershipId, amount: l.amount, description: l.label }
    );
    const { data, error } = await supabase.rpc('gm_create_order', {
      p_items: items,
      p_client_id: clientId,
      p_payment_method: paymentMethod,
      p_source: source,
      p_notes: notes ?? null
    });
    if (error) throw error;
    await refresh();
    return data as string;
  };

  const getOrder = async (id: string) => {
    const { data, error } = await supabase
      .from('gm_orders')
      .select('*, order_items:gm_order_items(*, products:gm_products(*)), profiles:gm_profiles!gm_orders_client_id_fkey(*)')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data as Order;
  };

  return { orders, loading, refresh, charge, getOrder };
}

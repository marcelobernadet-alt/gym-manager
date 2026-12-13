import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Membership, Profile } from '../types';

export interface MemberRow extends Profile {
  memberships?: Membership[];
}

export type DueStatus = 'al_dia' | 'por_vencer' | 'vencida' | 'sin_plan';

// Derives the billing status shown in "Socios y cobros" from the member's
// latest membership end_date, independent of the membership.status field
// (which is a manual override for pausing/cancelling).
export function latestMembership(m: MemberRow): Membership | undefined {
  return [...(m.memberships ?? [])].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
}

const STATUS_RANK: Record<DueStatus, number> = { sin_plan: -1, al_dia: 0, por_vencer: 1, vencida: 2 };

export function dueStatus(membership: Membership | undefined): DueStatus {
  if (!membership || membership.status === 'cancelled') return 'sin_plan';

  let sessionStatus: DueStatus | null = null;
  if (membership.sessions_remaining !== null) {
    if (membership.sessions_remaining <= 0) sessionStatus = 'vencida';
    else if (membership.sessions_remaining <= 2) sessionStatus = 'por_vencer';
    else sessionStatus = 'al_dia';
  }

  let dateStatus: DueStatus | null = null;
  if (membership.end_date) {
    const end = new Date(membership.end_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((end.getTime() - today.getTime()) / 86400000);
    if (diffDays < 0) dateStatus = 'vencida';
    else if (diffDays <= 7) dateStatus = 'por_vencer';
    else dateStatus = 'al_dia';
  }

  if (sessionStatus === null && dateStatus === null) return 'sin_plan';
  if (sessionStatus === null) return dateStatus!;
  if (dateStatus === null) return sessionStatus;
  return STATUS_RANK[sessionStatus] >= STATUS_RANK[dateStatus] ? sessionStatus : dateStatus;
}

// Owner-only: the full roster of members plus their membership history.
export function useMembers() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('gm_profiles')
      .select('*, memberships:gm_memberships(*)')
      .eq('role', 'client')
      .order('created_at', { ascending: false });
    if (error) console.error(error);
    setMembers((data as MemberRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Registers a brand-new member before they've ever logged in. If they later
  // sign in with Google using this same email, their account links up to this
  // profile automatically (see the handle_new_auth_user trigger).
  const addMember = async (input: {
    full_name: string;
    email: string;
    dni?: string;
    phone?: string;
    plan?: { id: string; name: string; price: number };
  }) => {
    const { data: profile, error: profileError } = await supabase
      .from('gm_profiles')
      .insert({ full_name: input.full_name, email: input.email, dni: input.dni ?? null, phone: input.phone ?? null, role: 'client' })
      .select()
      .single();
    if (profileError) throw profileError;

    let membership: Membership | null = null;
    if (input.plan) {
      const { data, error: membershipError } = await supabase
        .from('gm_memberships')
        .insert({ client_id: profile.id, plan_id: input.plan.id, plan_name: input.plan.name, price: input.plan.price })
        .select()
        .single();
      if (membershipError) throw membershipError;
      membership = data as Membership;
    }

    await refresh();
    return { profile: profile as Profile, membership };
  };

  const updateMember = async (id: string, input: Partial<Profile>) => {
    const { error } = await supabase.from('gm_profiles').update(input).eq('id', id);
    if (error) throw error;
    await refresh();
  };

  // Soft delete: keeps the member's history (memberships, bookings, orders)
  // intact and just moves them out of the active roster, so they can be
  // contacted and reactivated later without losing anything.
  const archiveMember = async (id: string) => {
    const { error } = await supabase.from('gm_profiles').update({ archived_at: new Date().toISOString() }).eq('id', id);
    if (error) throw error;
    await refresh();
  };

  const restoreMember = async (id: string) => {
    const { error } = await supabase.from('gm_profiles').update({ archived_at: null }).eq('id', id);
    if (error) throw error;
    await refresh();
  };

  const addMembership = async (clientId: string, input: Omit<Membership, 'id' | 'client_id' | 'created_at'>) => {
    const { error } = await supabase.from('gm_memberships').insert({ ...input, client_id: clientId });
    if (error) throw error;
    await refresh();
  };

  const updateMembership = async (id: string, input: Partial<Membership>) => {
    const { error } = await supabase.from('gm_memberships').update(input).eq('id', id);
    if (error) throw error;
    await refresh();
  };

  return { members, loading, refresh, addMember, updateMember, addMembership, updateMembership, archiveMember, restoreMember };
}

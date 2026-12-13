import React, { useState } from 'react';
import { LogOut, Pencil, Calendar, Receipt } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMyMembership } from '../../hooks/useMyMembership';
import { useMyBookings } from '../../hooks/useBookings';
import { useOrders } from '../../hooks/useOrders';
import { dueStatus } from '../../hooks/useMembers';
import { MembershipAlert } from './MembershipAlert';
import { supabase } from '../../lib/supabase';
import { Modal } from '../ui/Modal';
import type { MembershipStatus } from '../../types';

const PAYMENT_LABEL: Record<string, string> = {
  mercadopago_qr: 'Mercado Pago QR',
  mercadopago_card: 'Mercado Pago Tarjeta',
  mercadopago_link: 'Mercado Pago Link',
  cash: 'Efectivo',
  manual: 'Manual'
};

const MEMBERSHIP_STATUS_LABEL: Record<MembershipStatus, string> = {
  active: 'Activa',
  expired: 'Vencida',
  paused: 'Pausada',
  cancelled: 'Cancelada'
};

export const ClientProfile: React.FC = () => {
  const { profile, logout, refreshProfile } = useAuth();
  const { membership } = useMyMembership(profile?.id);
  const { bookings } = useMyBookings(profile?.id);
  const { orders } = useOrders({ clientId: profile?.id });
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    await supabase.from('gm_profiles').update({ full_name: fullName, phone }).eq('id', profile.id);
    await refreshProfile();
    setSaving(false);
    setEditing(false);
  };

  const pastBookings = bookings
    .filter((b) => b.class_sessions)
    .sort((a, b) => new Date(b.class_sessions!.start_time).getTime() - new Date(a.class_sessions!.start_time).getTime());

  return (
    <div className="flex flex-col gap-gutter-lg">
      <h1 className="font-headline text-headline-lg text-on-surface">Perfil</h1>

      <div className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex items-center gap-gutter-md">
        {profile?.avatar_url ? (
          <img src={profile.avatar_url} alt="" className="w-14 h-14 rounded-full object-cover" />
        ) : (
          <div className="w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center font-headline text-headline-md">
            {(profile?.full_name || profile?.email || '?').charAt(0).toUpperCase()}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-title text-title-md text-on-surface truncate">{profile?.full_name || 'Sin nombre'}</p>
          <p className="font-body text-body-md text-on-surface-variant truncate">{profile?.email}</p>
          {profile?.phone && <p className="font-body text-body-md text-on-surface-variant">{profile.phone}</p>}
        </div>
        <button onClick={() => setEditing(true)} className="p-2 rounded bg-surface border border-outline-variant hover:bg-surface-container-low">
          <Pencil className="w-4 h-4 text-on-surface" />
        </button>
      </div>

      <MembershipAlert membership={membership ?? undefined} status={dueStatus(membership ?? undefined)} />

      {membership && (
        <div className="bg-surface border border-outline-variant rounded-md p-gutter-lg">
          <p className="font-label text-label-sm text-on-surface-variant mb-1">Cuota mensual</p>
          <p className="font-title text-title-md text-on-surface">{membership.plan_name}</p>
          {membership.sessions_remaining !== null ? (
            <p className="font-body text-body-md text-on-surface-variant mt-1">
              {membership.sessions_remaining} {membership.sessions_remaining === 1 ? 'turno disponible' : 'turnos disponibles'}
            </p>
          ) : (
            membership.end_date && (
              <p className="font-body text-body-md text-on-surface-variant mt-1">
                Vence el {new Date(membership.end_date).toLocaleDateString('es-AR')}
              </p>
            )
          )}
          <p className="font-body text-body-md text-on-surface-variant mt-1">{MEMBERSHIP_STATUS_LABEL[membership.status]}</p>
        </div>
      )}

      <div>
        <p className="font-label text-label-sm text-on-surface-variant mb-gutter-sm">Historial de clases</p>
        <div className="flex flex-col gap-gutter-sm">
          {pastBookings.length === 0 && <p className="font-body text-body-md text-on-surface-variant">Todavía no reservaste ninguna clase.</p>}
          {pastBookings.slice(0, 10).map((b) => (
            <div key={b.id} className="bg-surface border border-outline-variant rounded-md p-gutter-sm flex items-center gap-gutter-sm">
              <Calendar className="w-4 h-4 text-on-surface-variant shrink-0" />
              <div className="min-w-0">
                <p className="font-body text-body-md text-on-surface truncate">{b.class_sessions?.gym_classes?.name}</p>
                <p className="font-body text-body-md text-on-surface-variant">
                  {new Date(b.class_sessions!.start_time).toLocaleDateString('es-AR', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="font-label text-label-sm text-on-surface-variant mb-gutter-sm">Historial de pagos</p>
        <div className="flex flex-col gap-gutter-sm">
          {orders.length === 0 && <p className="font-body text-body-md text-on-surface-variant">Todavía no tenés pagos registrados.</p>}
          {orders.map((o) => (
            <div key={o.id} className="bg-surface border border-outline-variant rounded-md p-gutter-sm flex items-center gap-gutter-sm">
              <Receipt className="w-4 h-4 text-on-surface-variant shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-body text-body-md text-on-surface truncate">
                  {(o.order_items ?? []).map((i) => i.description || i.products?.name).filter(Boolean).join(' + ') || '—'}
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  {new Date(o.created_at).toLocaleDateString('es-AR')} · {PAYMENT_LABEL[o.payment_method] ?? o.payment_method}
                  {o.invoice_number ? ` · C 0001-${String(o.invoice_number).padStart(5, '0')}` : ''}
                </p>
              </div>
              <p className="font-mono text-mono-md text-on-surface tabular-nums shrink-0">$ {o.total.toLocaleString('es-AR')}</p>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={logout}
        className="w-full py-3 rounded bg-surface border border-outline-variant text-error font-label text-label-lg flex items-center justify-center gap-gutter-sm hover:bg-error-container/40"
      >
        <LogOut className="w-4 h-4" /> Cerrar sesión
      </button>

      <Modal open={editing} onClose={() => setEditing(false)} title="Editar perfil">
        <div className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Nombre completo</span>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Teléfono</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </Modal>
    </div>
  );
};

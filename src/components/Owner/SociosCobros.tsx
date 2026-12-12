import React, { useMemo, useState } from 'react';
import { UserPlus, Search, X } from 'lucide-react';
import { useMembers, latestMembership, dueStatus, type MemberRow, type DueStatus } from '../../hooks/useMembers';
import { useOrders } from '../../hooks/useOrders';
import { MEMBERSHIP_PLANS } from '../../lib/plans';
import type { PaymentMethod, SaleLine, Order } from '../../types';
import { PasarelaMercadoPago } from './PasarelaMercadoPago';
import { Comprobante } from './Comprobante';
import { FichaSocio } from './FichaSocio';
import { Spinner } from '../ui/Spinner';

const STATUS_LABEL: Record<DueStatus, string> = {
  al_dia: 'Al día',
  por_vencer: 'Por vencer',
  vencida: 'Vencida',
  sin_plan: 'Sin plan'
};

const STATUS_CLASS: Record<DueStatus, string> = {
  al_dia: 'bg-success-container text-on-success-container',
  por_vencer: 'bg-warning-container text-on-warning-container',
  vencida: 'bg-error-container text-on-error-container',
  sin_plan: 'bg-surface-container-low text-on-surface-variant'
};

const EMPTY_NEW_MEMBER = { full_name: '', email: '', dni: '', phone: '', plan_name: MEMBERSHIP_PLANS[0].name, plan_price: String(MEMBERSHIP_PLANS[0].price) };

type View =
  | { type: 'list' }
  | { type: 'ficha'; memberId: string }
  | { type: 'pasarela'; memberLabel: string; lines: SaleLine[]; memberId: string | null }
  | { type: 'comprobante'; order: Order };

export const SociosCobros: React.FC = () => {
  const { members, loading, addMember } = useMembers();
  const { orders, charge, getOrder } = useOrders({ all: true });
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'por_vencer' | 'vencida'>('all');
  const [altaOpen, setAltaOpen] = useState(false);
  const [newMember, setNewMember] = useState(EMPTY_NEW_MEMBER);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>({ type: 'list' });

  const rows = useMemo(
    () =>
      members.map((m) => {
        const membership = latestMembership(m);
        return { member: m, membership, status: dueStatus(membership) };
      }),
    [members]
  );

  const filtered = rows.filter((r) => {
    if (filter !== 'all' && r.status !== filter) return false;
    if (!query) return true;
    const q = query.toLowerCase();
    return r.member.full_name?.toLowerCase().includes(q) || r.member.dni?.includes(q) || r.member.email.toLowerCase().includes(q);
  });

  const activeCount = rows.filter((r) => r.status === 'al_dia' || r.status === 'por_vencer').length;
  const porVencerCount = rows.filter((r) => r.status === 'por_vencer').length;
  const vencidaCount = rows.filter((r) => r.status === 'vencida');
  const monthStart = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const collectedThisMonth = orders.filter((o) => new Date(o.created_at) >= monthStart && o.status === 'paid').reduce((sum, o) => sum + o.total, 0);
  const pendingAmount = vencidaCount.reduce((sum, r) => sum + (r.membership?.price ?? 0), 0);

  const handleAddMember = async () => {
    if (!newMember.full_name || !newMember.email) {
      setError('Nombre y email son obligatorios.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { profile, membership } = await addMember({
        full_name: newMember.full_name,
        email: newMember.email,
        dni: newMember.dni || undefined,
        phone: newMember.phone || undefined,
        plan_name: newMember.plan_name || undefined,
        plan_price: newMember.plan_price ? Number(newMember.plan_price) : undefined
      });
      setNewMember(EMPTY_NEW_MEMBER);
      setAltaOpen(false);
      if (membership) {
        goToPasarela(profile.full_name || profile.email, profile.id, membership.id, membership.plan_name, membership.price);
      }
    } catch (err: any) {
      setError(err?.message?.includes('duplicate') ? 'Ya existe un socio con ese email.' : 'No se pudo crear el socio.');
    } finally {
      setSaving(false);
    }
  };

  const goToPasarela = (memberLabel: string, memberId: string, membershipId: string, planName: string, price: number) => {
    const monthLabel = new Date().toLocaleDateString('es-AR', { month: 'long' });
    setView({
      type: 'pasarela',
      memberLabel,
      memberId,
      lines: [{ key: 'cuota', kind: 'membership', label: `Cuota mensual — ${planName} (${monthLabel})`, amount: price, membershipId }]
    });
  };

  const handleConfirmCharge = async (method: PaymentMethod) => {
    if (view.type !== 'pasarela') return;
    const orderId = await charge(view.lines, view.memberId, method, 'pos');
    const order = await getOrder(orderId);
    setView({ type: 'comprobante', order });
  };

  if (view.type === 'pasarela') {
    return <PasarelaMercadoPago memberLabel={view.memberLabel} lines={view.lines} onBack={() => setView({ type: 'list' })} onConfirm={handleConfirmCharge} />;
  }

  if (view.type === 'comprobante') {
    return <Comprobante order={view.order} onBack={() => setView({ type: 'list' })} />;
  }

  if (view.type === 'ficha') {
    return (
      <FichaSocio
        memberId={view.memberId}
        onBack={() => setView({ type: 'list' })}
        onChargeMembership={(memberLabel, memberId, membershipId, planName, price) => goToPasarela(memberLabel, memberId, membershipId, planName, price)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Socios y cobros mensuales</h1>
          <p className="font-body text-body-md text-on-surface-variant">Administrá el padrón de socios, registrá altas y cobrá cuotas vencidas.</p>
        </div>
        <button
          onClick={() => setAltaOpen((v) => !v)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-120"
        >
          <UserPlus className="w-[18px] h-[18px]" />
          Dar de alta socio
        </button>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <article className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <span className="font-title text-title-md text-on-surface-variant">Socios activos</span>
          <div>
            <p className="font-headline text-display-lg text-on-surface tabular-nums">{activeCount}</p>
            <p className="font-body text-body-md text-on-surface-variant">{members.length} en el padrón total</p>
          </div>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <span className="font-title text-title-md text-on-surface-variant">Cobrado del mes</span>
          <div>
            <p className="font-headline text-display-lg text-on-surface tabular-nums">$ {collectedThisMonth.toLocaleString('es-AR')}</p>
            <p className="font-body text-body-md text-on-surface-variant">Cuotas y productos facturados</p>
          </div>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <span className="font-title text-title-md text-on-surface-variant">Cuotas pendientes</span>
          <div>
            <p className="font-headline text-display-lg text-on-surface tabular-nums">{vencidaCount.length}</p>
            <p className="font-body text-body-md text-on-surface-variant">$ {pendingAmount.toLocaleString('es-AR')} por regularizar</p>
          </div>
        </article>
      </section>

      {altaOpen && (
        <section className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-md pb-gutter-sm border-b border-outline-variant">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">Alta rápida de socio</h2>
              <p className="font-body text-body-md text-on-surface-variant">Completá los datos para generar el legajo y cobrar la primera cuota.</p>
            </div>
            <button
              onClick={() => setAltaOpen(false)}
              aria-label="Ocultar formulario"
              className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container-low"
            >
              <X className="w-[18px] h-[18px]" />
            </button>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-md items-end">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Nombre y apellido *</span>
              <input
                value={newMember.full_name}
                onChange={(e) => setNewMember((p) => ({ ...p, full_name: e.target.value }))}
                placeholder="Ej. Camila Gómez"
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">DNI</span>
              <input
                value={newMember.dni}
                onChange={(e) => setNewMember((p) => ({ ...p, dni: e.target.value }))}
                inputMode="numeric"
                placeholder="38.450.120"
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Email *</span>
              <input
                type="email"
                value={newMember.email}
                onChange={(e) => setNewMember((p) => ({ ...p, email: e.target.value }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Teléfono</span>
              <input
                value={newMember.phone}
                onChange={(e) => setNewMember((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+54 9 11 ..."
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Plan mensual</span>
              <select
                value={newMember.plan_name}
                onChange={(e) => {
                  const plan = MEMBERSHIP_PLANS.find((p) => p.name === e.target.value);
                  setNewMember((p) => ({ ...p, plan_name: e.target.value, plan_price: plan ? String(plan.price) : p.plan_price }));
                }}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {MEMBERSHIP_PLANS.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name} — $ {p.price.toLocaleString('es-AR')}/mes
                  </option>
                ))}
                <option value="">Sin plan por ahora</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Precio del plan</span>
              <input
                type="number"
                value={newMember.plan_price}
                onChange={(e) => setNewMember((p) => ({ ...p, plan_price: e.target.value }))}
                disabled={!newMember.plan_name}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-50"
              />
            </label>
            <button
              onClick={handleAddMember}
              disabled={saving}
              className="md:col-span-1 w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
            >
              {saving ? 'Guardando...' : newMember.plan_name ? 'Registrar y cobrar' : 'Dar de alta'}
            </button>
          </div>

          {error && <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-3 font-body text-body-md">{error}</div>}
        </section>
      )}

      <section className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="relative w-full md:w-80 flex items-center">
            <Search className="w-5 h-5 text-on-surface-variant absolute left-3 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="search"
              placeholder="Buscar por nombre o DNI..."
              className="w-full rounded bg-surface border border-outline-variant pl-10 pr-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-gutter-xs">
            {([
              ['all', `Todos (${rows.length})`],
              ['por_vencer', `Por vencer (${porVencerCount})`],
              ['vencida', `Vencidas (${vencidaCount.length})`]
            ] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={`px-3 py-1.5 rounded font-label text-label-sm transition-colors duration-120 ${
                  filter === id ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center">
            <Spinner />
          </div>
        ) : (
          <div className="bg-surface border border-outline-variant rounded-md overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Socio</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">DNI</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Plan mensual</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Vencimiento</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Estado</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Importe</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filtered.map(({ member, membership, status }) => (
                  <tr key={member.id} className="hover:bg-surface-container-low transition-colors duration-120">
                    <td className="px-gutter-md py-3.5 font-title text-title-md text-on-surface">
                      {member.full_name || '(sin nombre)'}
                      {!member.auth_user_id && <span className="ml-2 font-label text-label-sm text-on-surface-variant">(sin ingresar)</span>}
                    </td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface-variant tabular-nums">{member.dni || '—'}</td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-on-surface">{membership?.plan_name || '—'}</td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface-variant tabular-nums">
                      {membership?.end_date ? new Date(membership.end_date).toLocaleDateString('es-AR') : '—'}
                    </td>
                    <td className="px-gutter-md py-3.5">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${STATUS_CLASS[status]}`}>
                        {STATUS_LABEL[status]}
                      </span>
                    </td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface tabular-nums">
                      {membership ? `$ ${membership.price.toLocaleString('es-AR')}` : '—'}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right">
                      {membership && (status === 'vencida' || status === 'por_vencer') ? (
                        <button
                          onClick={() => goToPasarela(member.full_name || member.email, member.id, membership.id, membership.plan_name, membership.price)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-label text-label-sm hover:opacity-90 ${
                            status === 'vencida' ? 'bg-mercadopago text-on-mercadopago' : 'bg-primary text-on-primary'
                          }`}
                        >
                          {status === 'vencida' ? 'Cobrar cuota' : 'Renovar cuota'}
                        </button>
                      ) : (
                        <button
                          onClick={() => setView({ type: 'ficha', memberId: member.id })}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-low"
                        >
                          Ver ficha
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-gutter-md py-8 text-center font-body text-body-md text-on-surface-variant">
                      No se encontraron socios.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

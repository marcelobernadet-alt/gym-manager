import React, { useMemo, useState } from 'react';
import { UserPlus, Search, X, Settings, Pencil, Trash2, Plus, RotateCcw } from 'lucide-react';
import { useMembers, latestMembership, dueStatus, type MemberRow, type DueStatus } from '../../hooks/useMembers';
import { useOrders } from '../../hooks/useOrders';
import { usePlans } from '../../hooks/usePlans';
import type { PaymentMethod, SaleLine, Order, Plan } from '../../types';
import { PasarelaMercadoPago } from './PasarelaMercadoPago';
import { Comprobante } from './Comprobante';
import { FichaSocio } from './FichaSocio';
import { Spinner } from '../ui/Spinner';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';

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

const EMPTY_NEW_MEMBER = { full_name: '', email: '', dni: '', phone: '', plan_id: '', plan_price: '' };

const EMPTY_PLAN_FORM = { id: '', name: '', price: '', session_count: '', is_active: true };

function planLabel(plan: Plan): string {
  return plan.session_count != null ? `${plan.name} (bono de ${plan.session_count})` : plan.name;
}

type View =
  | { type: 'list' }
  | { type: 'ficha'; memberId: string }
  | { type: 'pasarela'; memberLabel: string; lines: SaleLine[]; memberId: string | null }
  | { type: 'comprobante'; order: Order };

export const SociosCobros: React.FC = () => {
  const { members, loading, addMember, archiveMember, restoreMember } = useMembers();
  const { orders, charge, getOrder } = useOrders({ all: true });
  const { plans, createPlan, updatePlan, deletePlan } = usePlans({ includeInactive: true });
  const activePlans = useMemo(() => plans.filter((p) => p.is_active), [plans]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'por_vencer' | 'vencida' | 'no_socios'>('all');
  const [altaOpen, setAltaOpen] = useState(false);
  const [newMember, setNewMember] = useState(EMPTY_NEW_MEMBER);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>({ type: 'list' });
  const [archivingMember, setArchivingMember] = useState<MemberRow | null>(null);

  const [plansOpen, setPlansOpen] = useState(false);
  const [planForm, setPlanForm] = useState(EMPTY_PLAN_FORM);
  const [planSaving, setPlanSaving] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<Plan | null>(null);

  const activeMembers = useMemo(() => members.filter((m) => !m.archived_at), [members]);
  const archivedMembers = useMemo(() => members.filter((m) => m.archived_at), [members]);

  const rows = useMemo(
    () =>
      activeMembers.map((m) => {
        const membership = latestMembership(m);
        return { member: m, membership, status: dueStatus(membership) };
      }),
    [activeMembers]
  );

  const matchesQuery = (m: MemberRow) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return m.full_name?.toLowerCase().includes(q) || m.dni?.includes(q) || m.email.toLowerCase().includes(q);
  };

  const filtered = rows.filter((r) => {
    if (filter !== 'all' && r.status !== filter) return false;
    return matchesQuery(r.member);
  });

  const filteredArchived = archivedMembers.filter(matchesQuery);

  const activeCount = rows.filter((r) => r.status === 'al_dia' || r.status === 'por_vencer').length;
  const porVencerCount = rows.filter((r) => r.status === 'por_vencer').length;
  const vencidaCount = rows.filter((r) => r.status === 'vencida');

  const handleConfirmArchive = async () => {
    if (!archivingMember) return;
    try {
      await archiveMember(archivingMember.id);
    } finally {
      setArchivingMember(null);
    }
  };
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
      const selectedPlan = activePlans.find((p) => p.id === newMember.plan_id);
      const { profile, membership } = await addMember({
        full_name: newMember.full_name,
        email: newMember.email,
        dni: newMember.dni || undefined,
        phone: newMember.phone || undefined,
        plan: selectedPlan
          ? { id: selectedPlan.id, name: selectedPlan.name, price: newMember.plan_price ? Number(newMember.plan_price) : selectedPlan.price }
          : undefined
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

  const resetPlanForm = () => {
    setPlanForm(EMPTY_PLAN_FORM);
    setPlanError(null);
  };

  const startEditPlan = (plan: Plan) => {
    setPlanForm({
      id: plan.id,
      name: plan.name,
      price: String(plan.price),
      session_count: plan.session_count != null ? String(plan.session_count) : '',
      is_active: plan.is_active
    });
    setPlanError(null);
  };

  const handleSavePlan = async () => {
    if (!planForm.name || !planForm.price) {
      setPlanError('Nombre y precio son obligatorios.');
      return;
    }
    setPlanSaving(true);
    setPlanError(null);
    try {
      const input = {
        name: planForm.name,
        price: Number(planForm.price),
        session_count: planForm.session_count ? Number(planForm.session_count) : null,
        is_active: planForm.is_active
      };
      if (planForm.id) {
        await updatePlan(planForm.id, input);
      } else {
        await createPlan(input);
      }
      resetPlanForm();
    } catch {
      setPlanError('No se pudo guardar el plan.');
    } finally {
      setPlanSaving(false);
    }
  };

  const handleDeletePlan = async () => {
    if (!deletingPlan) return;
    try {
      await deletePlan(deletingPlan.id);
    } catch {
      setPlanError('No se pudo eliminar el plan. Puede tener socios asociados.');
    } finally {
      setDeletingPlan(null);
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
        <div className="flex items-center gap-gutter-sm">
          <button
            onClick={() => {
              resetPlanForm();
              setPlansOpen(true);
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors duration-120"
          >
            <Settings className="w-[18px] h-[18px]" />
            Gestionar planes
          </button>
          <button
            onClick={() => setAltaOpen((v) => !v)}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-120"
          >
            <UserPlus className="w-[18px] h-[18px]" />
            Dar de alta socio
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <article className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <span className="font-title text-title-md text-on-surface-variant">Socios activos</span>
          <div>
            <p className="font-headline text-display-lg text-on-surface tabular-nums">{activeCount}</p>
            <p className="font-body text-body-md text-on-surface-variant">{activeMembers.length} en el padrón total</p>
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
              <span className="font-label text-label-lg text-on-surface">Plan</span>
              <select
                value={newMember.plan_id}
                onChange={(e) => {
                  const plan = activePlans.find((p) => p.id === e.target.value);
                  setNewMember((p) => ({ ...p, plan_id: e.target.value, plan_price: plan ? String(plan.price) : '' }));
                }}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                <option value="">Sin plan por ahora</option>
                {activePlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {planLabel(p)} — $ {p.price.toLocaleString('es-AR')}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Precio del plan</span>
              <input
                type="number"
                value={newMember.plan_price}
                onChange={(e) => setNewMember((p) => ({ ...p, plan_price: e.target.value }))}
                disabled={!newMember.plan_id}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-50"
              />
            </label>
            <button
              onClick={handleAddMember}
              disabled={saving}
              className="md:col-span-1 w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
            >
              {saving ? 'Guardando...' : newMember.plan_id ? 'Registrar y cobrar' : 'Dar de alta'}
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
              ['vencida', `Vencidas (${vencidaCount.length})`],
              ['no_socios', `No socios (${archivedMembers.length})`]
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
        ) : filter === 'no_socios' ? (
          <div className="bg-surface border border-outline-variant rounded-md overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Socio</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Email</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Teléfono</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Fecha de baja</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredArchived.map((member) => (
                  <tr key={member.id} className="hover:bg-surface-container-low transition-colors duration-120">
                    <td className="px-gutter-md py-3.5 font-title text-title-md text-on-surface">{member.full_name || '(sin nombre)'}</td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-on-surface-variant">{member.email}</td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-on-surface-variant">{member.phone || '—'}</td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface-variant tabular-nums">
                      {member.archived_at ? new Date(member.archived_at).toLocaleDateString('es-AR') : '—'}
                    </td>
                    <td className="px-gutter-md py-3.5 text-right">
                      <button
                        onClick={() => restoreMember(member.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-low"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reactivar
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredArchived.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-gutter-md py-8 text-center font-body text-body-md text-on-surface-variant">
                      No hay socios dados de baja.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bg-surface border border-outline-variant rounded-md overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Socio</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">DNI</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Plan mensual</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Vencimiento / turnos</th>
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
                      {membership?.sessions_remaining !== null && membership?.sessions_remaining !== undefined ? (
                        <>
                          {membership.sessions_remaining} turnos
                          {membership?.end_date && <span className="block text-mono-sm">hasta {new Date(membership.end_date).toLocaleDateString('es-AR')}</span>}
                        </>
                      ) : membership?.end_date ? (
                        new Date(membership.end_date).toLocaleDateString('es-AR')
                      ) : (
                        '—'
                      )}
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
                      <div className="inline-flex items-center gap-1.5">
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
                        <button
                          onClick={() => setArchivingMember(member)}
                          aria-label="Eliminar socio"
                          className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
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

      <Modal open={plansOpen} onClose={() => setPlansOpen(false)} title="Planes del gimnasio" maxWidth="max-w-lg">
        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`flex items-center justify-between gap-gutter-md rounded-md border border-outline-variant px-gutter-md py-3 ${
                  plan.is_active ? 'bg-surface' : 'bg-surface-container-low opacity-70'
                }`}
              >
                <div>
                  <p className="font-title text-title-md text-on-surface">{planLabel(plan)}</p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    $ {plan.price.toLocaleString('es-AR')} {plan.session_count == null ? '/ mes' : ''}
                    {!plan.is_active && ' · Inactivo'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => startEditPlan(plan)}
                    aria-label="Editar plan"
                    className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:bg-surface-container-low"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeletingPlan(plan)}
                    aria-label="Eliminar plan"
                    className="inline-flex items-center justify-center w-8 h-8 rounded text-error hover:bg-error-container"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {plans.length === 0 && <p className="font-body text-body-md text-on-surface-variant">Todavía no creaste ningún plan.</p>}
          </div>

          <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
            <h3 className="font-title text-title-md text-on-surface">{planForm.id ? 'Editar plan' : 'Nuevo plan'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-on-surface">Nombre *</span>
                <input
                  value={planForm.name}
                  onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ej. Pase Libre"
                  className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-on-surface">Precio *</span>
                <input
                  type="number"
                  value={planForm.price}
                  onChange={(e) => setPlanForm((p) => ({ ...p, price: e.target.value }))}
                  className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-on-surface">Turnos (bono)</span>
                <input
                  type="number"
                  value={planForm.session_count}
                  onChange={(e) => setPlanForm((p) => ({ ...p, session_count: e.target.value }))}
                  placeholder="Vacío = mensual ilimitado"
                  className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 w-fit">
              <input
                type="checkbox"
                checked={planForm.is_active}
                onChange={(e) => setPlanForm((p) => ({ ...p, is_active: e.target.checked }))}
                className="w-4 h-4"
              />
              <span className="font-label text-label-md text-on-surface">Plan activo (visible al dar de alta socios)</span>
            </label>

            {planError && <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-2.5 font-body text-body-sm">{planError}</div>}

            <div className="flex gap-gutter-sm">
              {planForm.id && (
                <button
                  onClick={resetPlanForm}
                  className="flex-1 py-2.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low"
                >
                  Cancelar
                </button>
              )}
              <button
                onClick={handleSavePlan}
                disabled={planSaving}
                className="flex-1 inline-flex items-center justify-center gap-gutter-sm py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
              >
                <Plus className="w-[18px] h-[18px]" />
                {planSaving ? 'Guardando...' : planForm.id ? 'Guardar cambios' : 'Crear plan'}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deletingPlan}
        title="Eliminar plan"
        message={`¿Seguro que querés eliminar el plan "${deletingPlan?.name}"? Los socios con este plan no se verán afectados.`}
        confirmLabel="Eliminar"
        danger
        onConfirm={handleDeletePlan}
        onCancel={() => setDeletingPlan(null)}
      />

      <ConfirmDialog
        open={!!archivingMember}
        title="Eliminar socio"
        message={`¿Seguro que querés eliminar a "${archivingMember?.full_name || archivingMember?.email}"? Dejará de aparecer en el padrón de socios, pero sus datos y su historial se guardan en "No socios" para poder contactarlo más adelante.`}
        confirmLabel="Eliminar"
        danger
        onConfirm={handleConfirmArchive}
        onCancel={() => setArchivingMember(null)}
      />
    </div>
  );
};

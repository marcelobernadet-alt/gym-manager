import React, { useEffect, useState } from 'react';
import { ArrowLeft, Pencil, Banknote, Repeat } from 'lucide-react';
import { useMembers, latestMembership, dueStatus } from '../../hooks/useMembers';
import { useOrders } from '../../hooks/useOrders';
import { usePlans } from '../../hooks/usePlans';
import { supabase } from '../../lib/supabase';
import { Modal } from '../ui/Modal';

const planLabel = (plan: { name: string; session_count: number | null }) =>
  plan.session_count != null ? `${plan.name} (bono de ${plan.session_count})` : plan.name;

const toDateStr = (d: Date) => d.toISOString().slice(0, 10);

const PAYMENT_LABEL: Record<string, string> = {
  mercadopago_qr: 'Mercado Pago QR',
  mercadopago_card: 'Mercado Pago Tarjeta',
  mercadopago_link: 'Mercado Pago Link',
  cash: 'Efectivo',
  manual: 'Manual'
};

export const FichaSocio: React.FC<{
  memberId: string;
  onBack: () => void;
  onChargeMembership: (memberLabel: string, memberId: string, membershipId: string, planName: string, price: number) => void;
}> = ({ memberId, onBack, onChargeMembership }) => {
  const { members, updateMember, addMembership, updateMembership } = useMembers();
  const { plans } = usePlans();
  const { orders } = useOrders({ clientId: memberId, all: false });
  const member = members.find((m) => m.id === memberId);
  const membership = member ? latestMembership(member) : undefined;
  const status = dueStatus(membership);

  const [editing, setEditing] = useState(false);
  const [changingPlan, setChangingPlan] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [planSaving, setPlanSaving] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    dni: '',
    phone: '',
    birth_date: '',
    address: '',
    health_coverage: '',
    emergency_contact: '',
    medical_fitness_expiry: '',
    notes: ''
  });
  const [saving, setSaving] = useState(false);
  const [sessionsThisMonth, setSessionsThisMonth] = useState<number | null>(null);

  useEffect(() => {
    if (!member) return;
    setForm({
      full_name: member.full_name ?? '',
      dni: member.dni ?? '',
      phone: member.phone ?? '',
      birth_date: member.birth_date ?? '',
      address: member.address ?? '',
      health_coverage: member.health_coverage ?? '',
      emergency_contact: member.emergency_contact ?? '',
      medical_fitness_expiry: member.medical_fitness_expiry ?? '',
      notes: member.notes ?? ''
    });
  }, [member]);

  useEffect(() => {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    supabase
      .from('gm_bookings')
      .select('id', { count: 'exact', head: true })
      .eq('client_id', memberId)
      .in('status', ['booked', 'attended'])
      .gte('created_at', monthStart.toISOString())
      .then(({ count }) => setSessionsThisMonth(count ?? 0));
  }, [memberId]);

  if (!member) {
    return (
      <button onClick={onBack} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-sm">
        <ArrowLeft className="w-[18px] h-[18px]" /> Volver a socios
      </button>
    );
  }

  const initials = (member.full_name || member.email).charAt(0).toUpperCase();

  const openChangePlan = () => {
    setSelectedPlanId(membership?.plan_id ?? '');
    setPlanError(null);
    setChangingPlan(true);
  };

  const handleChangePlan = async () => {
    const plan = plans.find((p) => p.id === selectedPlanId);
    if (!plan) {
      setPlanError('Elegí un plan.');
      return;
    }
    setPlanSaving(true);
    setPlanError(null);
    try {
      const endDate = toDateStr(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
      const planFields = {
        plan_id: plan.id,
        plan_name: plan.name,
        price: plan.price,
        status: 'active' as const,
        end_date: endDate,
        sessions_remaining: plan.session_count,
        low_sessions_notified_at: null
      };
      if (membership) {
        await updateMembership(membership.id, planFields);
      } else {
        await addMembership(member.id, { ...planFields, start_date: toDateStr(new Date()) });
      }
      setChangingPlan(false);
    } catch {
      setPlanError('No se pudo cambiar el plan.');
    } finally {
      setPlanSaving(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateMember(member.id, {
        full_name: form.full_name,
        dni: form.dni || null,
        phone: form.phone || null,
        birth_date: form.birth_date || null,
        address: form.address || null,
        health_coverage: form.health_coverage || null,
        emergency_contact: form.emergency_contact || null,
        medical_fitness_expiry: form.medical_fitness_expiry || null,
        notes: form.notes || null
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-low"
          >
            <ArrowLeft className="w-[18px] h-[18px]" /> Volver a socios
          </button>
          <div className="flex items-center gap-gutter-sm">
            <div className="w-12 h-12 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-headline text-headline-md">
              {initials}
            </div>
            <div>
              <div className="flex items-center gap-gutter-sm">
                <h1 className="font-headline text-headline-lg text-on-surface">{member.full_name || member.email}</h1>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                  {status === 'vencida' ? 'Vencida' : status === 'por_vencer' ? 'Por vencer' : status === 'sin_plan' ? 'Sin plan' : 'Al día'}
                </span>
              </div>
              <p className="font-mono text-mono-md text-on-surface-variant tabular-nums">{member.dni ? `DNI ${member.dni}` : member.email}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <button
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1.5 px-gutter-md py-2.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low"
          >
            <Pencil className="w-[18px] h-[18px]" /> Editar datos
          </button>
          <button
            onClick={openChangePlan}
            className="inline-flex items-center gap-1.5 px-gutter-md py-2.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low"
          >
            <Repeat className="w-[18px] h-[18px]" /> Cambiar plan
          </button>
          {membership && (
            <button
              onClick={() => onChargeMembership(member.full_name || member.email, member.id, membership.id, membership.plan_name, membership.price)}
              className="inline-flex items-center gap-1.5 px-gutter-md py-2.5 rounded bg-mercadopago text-on-mercadopago font-label text-label-lg hover:opacity-90"
            >
              <Banknote className="w-[18px] h-[18px]" /> Cobrar o renovar cuota
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-5 flex flex-col gap-gutter-md">
          <article className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <header className="pb-gutter-sm border-b border-outline-variant">
              <h2 className="font-headline text-headline-md text-on-surface">Datos personales</h2>
            </header>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-on-surface-variant">DNI</dt>
                <dd className="font-mono text-mono-md text-on-surface tabular-nums">{member.dni || '—'}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-on-surface-variant">Fecha de nacimiento</dt>
                <dd className="font-mono text-mono-md text-on-surface tabular-nums">
                  {member.birth_date ? new Date(member.birth_date).toLocaleDateString('es-AR') : '—'}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-on-surface-variant">Teléfono / WhatsApp</dt>
                <dd className="font-mono text-mono-md text-on-surface tabular-nums">{member.phone || '—'}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-on-surface-variant">Fecha de alta</dt>
                <dd className="font-mono text-mono-md text-on-surface tabular-nums">{new Date(member.created_at).toLocaleDateString('es-AR')}</dd>
              </div>
              <div className="sm:col-span-2 flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-on-surface-variant">Correo electrónico</dt>
                <dd className="font-body text-body-md text-on-surface">{member.email}</dd>
              </div>
              <div className="sm:col-span-2 flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-on-surface-variant">Domicilio</dt>
                <dd className="font-body text-body-md text-on-surface">{member.address || '—'}</dd>
              </div>
            </dl>
          </article>

          <article className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <header className="pb-gutter-sm border-b border-outline-variant">
              <h2 className="font-headline text-headline-md text-on-surface">Salud y contacto de emergencia</h2>
            </header>
            <dl className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <dt className="font-body text-body-md text-on-surface-variant">Apto médico</dt>
                <dd className="font-mono text-mono-md text-on-surface tabular-nums">
                  {member.medical_fitness_expiry ? `Vence ${new Date(member.medical_fitness_expiry).toLocaleDateString('es-AR')}` : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm">
                <dt className="font-body text-body-md text-on-surface-variant">Cobertura médica</dt>
                <dd className="font-body text-body-md text-on-surface">{member.health_coverage || '—'}</dd>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm">
                <dt className="font-body text-body-md text-on-surface-variant">Contacto de emergencia</dt>
                <dd className="font-body text-body-md text-on-surface">{member.emergency_contact || '—'}</dd>
              </div>
              <div className="pt-gutter-xs border-t border-outline-variant flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-on-surface-variant">Observaciones</dt>
                <dd className="font-body text-body-md text-on-surface">{member.notes || '—'}</dd>
              </div>
            </dl>
          </article>
        </section>

        <section className="lg:col-span-7 flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
            <article className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Plan contratado</span>
              <p className="font-headline text-headline-md text-on-surface">{membership?.plan_name || '—'}</p>
              {membership && <span className="font-mono text-mono-md text-primary tabular-nums">$ {membership.price.toLocaleString('es-AR')} / mes</span>}
            </article>
            {membership?.sessions_remaining !== null && membership?.sessions_remaining !== undefined && (
              <article className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">Turnos restantes</span>
                <p className="font-headline text-headline-md text-on-surface tabular-nums">{membership.sessions_remaining}</p>
              </article>
            )}
            <article className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Próximo vencimiento</span>
              <p className="font-headline text-headline-md text-on-surface tabular-nums">
                {membership?.end_date ? new Date(membership.end_date).toLocaleDateString('es-AR') : '—'}
              </p>
            </article>
            <article className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Clases reservadas este mes</span>
              <p className="font-headline text-headline-md text-on-surface tabular-nums">{sessionsThisMonth ?? '—'}</p>
            </article>
          </div>

          <article className="bg-surface border border-outline-variant rounded-md overflow-x-auto">
            <header className="px-gutter-md py-gutter-md border-b border-outline-variant">
              <h2 className="font-headline text-headline-md text-on-surface">Historial de cobros y comprobantes</h2>
              <p className="font-body text-body-md text-on-surface-variant">Cuotas mensuales y consumos de productos facturados al socio.</p>
            </header>
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Fecha</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Concepto</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Medio</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Comprobante</th>
                  <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant text-right">Importe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface-variant tabular-nums">
                      {new Date(o.created_at).toLocaleDateString('es-AR')}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-on-surface">
                      {(o.order_items ?? []).map((i) => i.description || i.products?.name).filter(Boolean).join(' + ') || '—'}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-mercadopago">{PAYMENT_LABEL[o.payment_method] ?? o.payment_method}</td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface-variant tabular-nums">
                      {o.invoice_number ? `C 0001-${String(o.invoice_number).padStart(5, '0')}` : '—'}
                    </td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface tabular-nums text-right">$ {o.total.toLocaleString('es-AR')}</td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-gutter-md py-6 text-center font-body text-body-md text-on-surface-variant">
                      Todavía no hay cobros registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </article>
        </section>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Editar datos del socio" maxWidth="max-w-lg">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="font-label text-label-sm text-on-surface-variant">Nombre y apellido</span>
            <input
              value={form.full_name}
              onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">DNI</span>
            <input
              value={form.dni}
              onChange={(e) => setForm((p) => ({ ...p, dni: e.target.value }))}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Teléfono</span>
            <input
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Fecha de nacimiento</span>
            <input
              type="date"
              value={form.birth_date}
              onChange={(e) => setForm((p) => ({ ...p, birth_date: e.target.value }))}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Vencimiento apto médico</span>
            <input
              type="date"
              value={form.medical_fitness_expiry}
              onChange={(e) => setForm((p) => ({ ...p, medical_fitness_expiry: e.target.value }))}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="font-label text-label-sm text-on-surface-variant">Domicilio</span>
            <input
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Cobertura médica</span>
            <input
              value={form.health_coverage}
              onChange={(e) => setForm((p) => ({ ...p, health_coverage: e.target.value }))}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Contacto de emergencia</span>
            <input
              value={form.emergency_contact}
              onChange={(e) => setForm((p) => ({ ...p, emergency_contact: e.target.value }))}
              placeholder="Nombre · teléfono"
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="font-label text-label-sm text-on-surface-variant">Observaciones</span>
            <textarea
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              rows={2}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full mt-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
        >
          {saving ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </Modal>

      <Modal open={changingPlan} onClose={() => setChangingPlan(false)} title="Cambiar plan" maxWidth="max-w-md">
        <div className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Plan</span>
            <select
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="">Seleccioná un plan</option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {planLabel(plan)} — $ {plan.price.toLocaleString('es-AR')}
                </option>
              ))}
            </select>
          </label>
          {planError && <p className="font-body text-body-sm text-error">{planError}</p>}
          <button
            onClick={handleChangePlan}
            disabled={planSaving}
            className="w-full py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
          >
            {planSaving ? 'Guardando...' : 'Guardar plan'}
          </button>
        </div>
      </Modal>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Wallet, TrendingUp, TrendingDown } from 'lucide-react';
import { useExpenses } from '../../hooks/useExpenses';
import { useOrders } from '../../hooks/useOrders';
import type { Expense } from '../../types';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Spinner } from '../ui/Spinner';

const CATEGORIES = ['Alquiler', 'Sueldos', 'Servicios', 'Mantenimiento', 'Impuestos', 'Otros'];

const toDateStr = (d: Date) => d.toISOString().slice(0, 10);

const EMPTY_FORM = { description: '', category: CATEGORIES[0], amount: '', expense_date: toDateStr(new Date()), notes: '' };

export const Egresos: React.FC = () => {
  const { expenses, loading, addExpense, updateExpense, deleteExpense } = useExpenses();
  const { orders } = useOrders({ all: true });

  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const monthStart = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const totalThisMonth = expenses.filter((e) => new Date(e.expense_date) >= monthStart).reduce((sum, e) => sum + e.amount, 0);
  const totalAll = expenses.reduce((sum, e) => sum + e.amount, 0);
  const incomeThisMonth = orders
    .filter((o) => o.status === 'paid' && new Date(o.created_at) >= monthStart)
    .reduce((sum, o) => sum + o.total, 0);
  const profitThisMonth = incomeThisMonth - totalThisMonth;

  const openNew = () => {
    setEditingExpense(null);
    setForm(EMPTY_FORM);
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (expense: Expense) => {
    setEditingExpense(expense);
    setForm({
      description: expense.description,
      category: expense.category || CATEGORIES[0],
      amount: String(expense.amount),
      expense_date: expense.expense_date,
      notes: expense.notes ?? ''
    });
    setError(null);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!form.description || !form.amount) {
      setError('Descripción e importe son obligatorios.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        description: form.description,
        category: form.category || null,
        amount: Number(form.amount),
        expense_date: form.expense_date,
        notes: form.notes || null
      };
      if (editingExpense) await updateExpense(editingExpense.id, payload);
      else await addExpense(payload);
      setFormOpen(false);
    } catch {
      setError('No se pudo guardar el egreso.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Egresos</h1>
          <p className="font-body text-body-md text-on-surface-variant">Cargá los pagos mensuales del gimnasio: alquiler, sueldos, servicios y demás gastos.</p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container"
        >
          <Plus className="w-[18px] h-[18px]" />
          Cargar egreso
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
        <article className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Ingresos de este mes</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">$ {incomeThisMonth.toLocaleString('es-AR')}</span>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Egresos de este mes</span>
          <span className="font-headline text-headline-lg text-error tabular-nums">$ {totalThisMonth.toLocaleString('es-AR')}</span>
        </article>
        <article
          className={`rounded-md p-gutter-md flex flex-col justify-between gap-1 border ${
            profitThisMonth >= 0 ? 'bg-success-container border-success-container' : 'bg-error-container border-error-container'
          }`}
        >
          <span className={`font-label text-label-sm ${profitThisMonth >= 0 ? 'text-on-success-container' : 'text-on-error-container'}`}>Rentabilidad del mes</span>
          <span className={`inline-flex items-center gap-1.5 font-headline text-headline-lg tabular-nums ${profitThisMonth >= 0 ? 'text-on-success-container' : 'text-on-error-container'}`}>
            {profitThisMonth >= 0 ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}$ {profitThisMonth.toLocaleString('es-AR')}
          </span>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Egresos totales registrados</span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">$ {totalAll.toLocaleString('es-AR')}</span>
        </article>
      </div>

      <article className="bg-surface border border-outline-variant rounded-md overflow-x-auto">
        <header className="px-gutter-md py-gutter-md border-b border-outline-variant">
          <h2 className="font-headline text-headline-md text-on-surface">Historial de egresos</h2>
        </header>
        {loading ? (
          <div className="py-12 flex justify-center">
            <Spinner />
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Fecha</th>
                <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Categoría</th>
                <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Descripción</th>
                <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant text-right">Importe</th>
                <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {expenses.map((expense) => (
                <tr key={expense.id} className="hover:bg-surface-container-low transition-colors duration-120">
                  <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface-variant tabular-nums">
                    {new Date(expense.expense_date).toLocaleDateString('es-AR')}
                  </td>
                  <td className="px-gutter-md py-3.5 font-body text-body-md text-on-surface">{expense.category || '—'}</td>
                  <td className="px-gutter-md py-3.5 font-body text-body-md text-on-surface">{expense.description}</td>
                  <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface tabular-nums text-right">$ {expense.amount.toLocaleString('es-AR')}</td>
                  <td className="px-gutter-md py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openEdit(expense)} aria-label="Editar" className="p-1.5 rounded text-on-surface-variant hover:bg-surface-container-low">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(expense.id)}
                        aria-label="Eliminar"
                        className="p-1.5 rounded text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {expenses.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-gutter-md py-10 text-center font-body text-body-md text-on-surface-variant">
                    <Wallet className="w-6 h-6 mx-auto mb-2 text-on-surface-variant" />
                    Todavía no cargaste ningún egreso.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </article>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editingExpense ? 'Editar egreso' : 'Cargar egreso'}>
        <div className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Descripción *</span>
            <input
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Ej. Alquiler de diciembre"
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Categoría</span>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Importe ($) *</span>
              <input
                type="number"
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Fecha</span>
            <input
              type="date"
              value={form.expense_date}
              onChange={(e) => setForm((p) => ({ ...p, expense_date: e.target.value }))}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Observaciones</span>
            <textarea
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              rows={2}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          {error && <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-3 font-body text-body-md">{error}</div>}
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editingExpense ? 'Guardar cambios' : 'Guardar egreso'}
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eliminar egreso"
        message="Esta acción no se puede deshacer."
        danger
        confirmLabel="Eliminar"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteExpense(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

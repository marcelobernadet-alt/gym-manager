import React, { useMemo, useState } from 'react';
import { Search, PackagePlus, Package, Pencil, Trash2, Plus, Receipt, QrCode } from 'lucide-react';
import { useProducts } from '../../hooks/useProducts';
import { useMembers, latestMembership, dueStatus } from '../../hooks/useMembers';
import { useOrders } from '../../hooks/useOrders';
import type { Product, SaleLine, PaymentMethod, Order } from '../../types';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Spinner } from '../ui/Spinner';
import { PasarelaMercadoPago } from './PasarelaMercadoPago';
import { Comprobante } from './Comprobante';

const EMPTY_PRODUCT = { name: '', description: '', price: '', currency: 'ARS', stock: '', image_url: '', category: '', is_active: true };

type View = { type: 'pos' } | { type: 'pasarela' } | { type: 'comprobante'; order: Order };

export const ProductosFacturacion: React.FC = () => {
  const { products, loading, createProduct, updateProduct, deleteProduct } = useProducts({ includeInactive: true });
  const { members } = useMembers();
  const { charge, getOrder } = useOrders({ all: true });

  const [query, setQuery] = useState('');
  const [newProductOpen, setNewProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [cart, setCart] = useState<SaleLine[]>([]);
  const [memberQuery, setMemberQuery] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [view, setView] = useState<View>({ type: 'pos' });
  const [cashProcessing, setCashProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedMember = members.find((m) => m.id === selectedMemberId);
  const selectedMembership = selectedMember ? latestMembership(selectedMember) : undefined;
  const selectedMembershipDue = selectedMembership ? dueStatus(selectedMembership) : 'sin_plan';

  const filteredProducts = products.filter((p) => !query || p.name.toLowerCase().includes(query.toLowerCase()));
  const filteredMembers = memberQuery
    ? members.filter((m) => m.full_name?.toLowerCase().includes(memberQuery.toLowerCase()) || m.email.toLowerCase().includes(memberQuery.toLowerCase()))
    : [];

  const total = cart.reduce((sum, l) => sum + l.amount, 0);
  const memberLabel = selectedMember ? selectedMember.full_name || selectedMember.email : 'Consumidor Final';

  const addProduct = (product: Product) => {
    setCart((prev) => {
      const key = `product:${product.id}`;
      const existing = prev.find((l) => l.key === key);
      if (existing && existing.kind === 'product') {
        return prev.map((l) => (l.key === key && l.kind === 'product' ? { ...l, quantity: Math.min(l.quantity + 1, product.stock) } : l));
      }
      return [...prev, { key, kind: 'product', label: product.name, amount: product.price, productId: product.id, quantity: 1 }];
    });
  };

  const changeQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.key !== key || l.kind !== 'product') return l;
          const product = products.find((p) => p.id === l.productId);
          const nextQty = Math.min(Math.max(l.quantity + delta, 0), product?.stock ?? 999);
          return { ...l, quantity: nextQty, amount: (product?.price ?? l.amount / l.quantity) * nextQty };
        })
        .filter((l) => l.kind !== 'product' || l.quantity > 0)
    );
  };

  const addMembershipLine = () => {
    if (!selectedMember || !selectedMembership) return;
    const monthLabel = new Date().toLocaleDateString('es-AR', { month: 'long' });
    setCart((prev) => [
      ...prev.filter((l) => l.kind !== 'membership'),
      {
        key: 'membership',
        kind: 'membership',
        label: `Cuota mensual — ${selectedMembership.plan_name} (${monthLabel})`,
        amount: selectedMembership.price,
        membershipId: selectedMembership.id
      }
    ]);
  };

  const removeLine = (key: string) => setCart((prev) => prev.filter((l) => l.key !== key));

  const resetSale = () => {
    setCart([]);
    setSelectedMemberId(null);
    setMemberQuery('');
  };

  const handleConfirmMercadoPago = async (method: PaymentMethod) => {
    const orderId = await charge(cart, selectedMemberId, method, 'pos');
    const order = await getOrder(orderId);
    resetSale();
    setView({ type: 'comprobante', order });
  };

  const handleCash = async () => {
    if (cart.length === 0) return;
    setCashProcessing(true);
    setError(null);
    try {
      const orderId = await charge(cart, selectedMemberId, 'cash', 'pos');
      const order = await getOrder(orderId);
      resetSale();
      setView({ type: 'comprobante', order });
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo emitir el comprobante.');
    } finally {
      setCashProcessing(false);
    }
  };

  const openNewProduct = () => {
    setEditingProduct(null);
    setForm(EMPTY_PRODUCT);
    setNewProductOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setForm({
      name: p.name,
      description: p.description ?? '',
      price: String(p.price),
      currency: p.currency,
      stock: String(p.stock),
      image_url: p.image_url ?? '',
      category: p.category ?? '',
      is_active: p.is_active
    });
    setNewProductOpen(true);
  };

  const handleSaveProduct = async () => {
    if (!form.name) return;
    setSaving(true);
    const payload = {
      name: form.name,
      description: form.description || null,
      price: Number(form.price) || 0,
      currency: form.currency,
      stock: Number(form.stock) || 0,
      image_url: form.image_url || null,
      category: form.category || null,
      is_active: form.is_active
    };
    try {
      if (editingProduct) await updateProduct(editingProduct.id, payload);
      else await createProduct(payload);
      setNewProductOpen(false);
    } finally {
      setSaving(false);
    }
  };

  if (view.type === 'pasarela') {
    return <PasarelaMercadoPago memberLabel={memberLabel} lines={cart} onBack={() => setView({ type: 'pos' })} onConfirm={handleConfirmMercadoPago} />;
  }

  if (view.type === 'comprobante') {
    return <Comprobante order={view.order} onBack={() => setView({ type: 'pos' })} />;
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Productos, venta y facturación</h1>
          <p className="font-body text-body-md text-on-surface-variant">Creá artículos nuevos, armá el pedido en mostrador y emití el comprobante.</p>
        </div>
        <button
          onClick={openNewProduct}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low"
        >
          <PackagePlus className="w-[18px] h-[18px]" />
          Crear producto
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-8 flex flex-col gap-gutter-md">
          <div className="relative w-full sm:w-72 flex items-center">
            <Search className="w-5 h-5 text-on-surface-variant absolute left-3 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="search"
              placeholder="Buscar producto..."
              className="w-full rounded bg-surface border border-outline-variant pl-10 pr-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <Spinner />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-stretch">
              {filteredProducts.map((product) => (
                <article key={product.id} className="h-full bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md">
                  <div className="flex items-start gap-gutter-md">
                    <div className="w-20 h-20 rounded bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0 overflow-hidden">
                      {product.image_url ? (
                        <img src={product.image_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Package className="w-7 h-7 text-on-surface-variant" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <div className="flex items-start justify-between gap-gutter-sm">
                        <span className="font-label text-label-sm text-on-surface-variant">{product.category || 'Producto'}</span>
                        <div className="flex gap-1 shrink-0">
                          <button onClick={() => openEditProduct(product)} aria-label="Editar" className="p-1 rounded text-on-surface-variant hover:bg-surface-container-low">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => setDeleteTarget(product.id)} aria-label="Eliminar" className="p-1 rounded text-on-surface-variant hover:bg-error-container hover:text-on-error-container">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <h3 className="font-title text-title-md text-on-surface truncate">{product.name}</h3>
                      <p className="font-body text-body-md text-on-surface-variant">
                        Stock: {product.stock} {!product.is_active && '· Inactivo'}
                      </p>
                    </div>
                  </div>
                  <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
                    <span className="font-mono text-mono-md text-on-surface tabular-nums">$ {product.price.toLocaleString('es-AR')}</span>
                    <button
                      disabled={product.stock <= 0}
                      onClick={() => addProduct(product)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-container disabled:opacity-40"
                    >
                      <Plus className="w-4 h-4" />
                      {product.stock <= 0 ? 'Sin stock' : 'Agregar'}
                    </button>
                  </footer>
                </article>
              ))}
              {filteredProducts.length === 0 && <p className="font-body text-body-md text-on-surface-variant col-span-full py-6 text-center">No hay productos cargados.</p>}
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md lg:sticky lg:top-24">
          <header className="pb-gutter-sm border-b border-outline-variant">
            <h2 className="font-headline text-headline-md text-on-surface">Comprobante de venta</h2>
          </header>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Socio o consumidor final</span>
            {selectedMember ? (
              <div className="flex items-center justify-between bg-surface-container-low rounded px-3 py-2">
                <span className="font-body text-body-md text-on-surface truncate">{memberLabel}</span>
                <button onClick={() => setSelectedMemberId(null)} className="font-label text-label-sm text-on-surface-variant hover:text-on-surface">
                  Quitar
                </button>
              </div>
            ) : (
              <div className="relative">
                <input
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="Consumidor Final — buscar socio..."
                  className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                {filteredMembers.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full bg-surface border border-outline-variant rounded shadow-xl max-h-40 overflow-y-auto">
                    {filteredMembers.slice(0, 6).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          setSelectedMemberId(m.id);
                          setMemberQuery('');
                        }}
                        className="w-full text-left px-3 py-2 font-body text-body-md text-on-surface hover:bg-surface-container-low"
                      >
                        {m.full_name || m.email}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </label>

          {selectedMember && selectedMembership && (selectedMembershipDue === 'vencida' || selectedMembershipDue === 'por_vencer') && (
            <button
              onClick={addMembershipLine}
              className="inline-flex items-center justify-center gap-gutter-sm px-3 py-2 rounded bg-secondary-container text-on-secondary-container font-label text-label-sm"
            >
              <Receipt className="w-4 h-4" />
              Agregar cuota {selectedMembershipDue === 'vencida' ? 'vencida' : 'por vencer'} — $ {selectedMembership.price.toLocaleString('es-AR')}
            </button>
          )}

          <div className="flex flex-col gap-gutter-sm py-gutter-sm border-y border-outline-variant min-h-12">
            {cart.length === 0 && <p className="font-body text-body-md text-on-surface-variant">Agregá productos desde el catálogo.</p>}
            {cart.map((line) => (
              <div key={line.key} className="flex items-center justify-between gap-gutter-sm">
                <div className="min-w-0">
                  <p className="font-title text-title-md text-on-surface truncate">{line.label}</p>
                  {line.kind === 'product' && (
                    <div className="flex items-center gap-2 mt-0.5">
                      <button onClick={() => changeQty(line.key, -1)} className="w-5 h-5 rounded bg-surface-container-low flex items-center justify-center text-on-surface">
                        −
                      </button>
                      <span className="font-body text-body-md text-on-surface-variant">{line.quantity}</span>
                      <button onClick={() => changeQty(line.key, 1)} className="w-5 h-5 rounded bg-surface-container-low flex items-center justify-center text-on-surface">
                        +
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-gutter-sm shrink-0">
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">$ {line.amount.toLocaleString('es-AR')}</span>
                  {line.kind === 'membership' && (
                    <button onClick={() => removeLine(line.key)} aria-label="Quitar" className="text-on-surface-variant hover:text-error">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <span className="font-title text-title-md text-on-surface">Total a facturar</span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">$ {total.toLocaleString('es-AR')}</span>
          </div>

          {error && <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-3 font-body text-body-md">{error}</div>}

          <div className="flex flex-col gap-gutter-sm">
            <button
              onClick={() => setView({ type: 'pasarela' })}
              disabled={cart.length === 0}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded bg-mercadopago text-on-mercadopago font-label text-label-lg hover:opacity-90 disabled:opacity-50"
            >
              <QrCode className="w-[18px] h-[18px]" />
              Facturar y cobrar con Mercado Pago
            </button>
            <button
              onClick={handleCash}
              disabled={cart.length === 0 || cashProcessing}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low disabled:opacity-50"
            >
              <Receipt className="w-[18px] h-[18px]" />
              {cashProcessing ? 'Procesando...' : 'Emitir comprobante en efectivo'}
            </button>
          </div>
        </aside>
      </div>

      <Modal open={newProductOpen} onClose={() => setNewProductOpen(false)} title={editingProduct ? 'Editar producto' : 'Nuevo producto en catálogo'}>
        <div className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Nombre *</span>
            <input
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Ej. Pre-entreno 300 g"
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Descripción</span>
            <textarea
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              rows={2}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Precio ($)</span>
              <input
                type="number"
                value={form.price}
                onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Stock</span>
              <input
                type="number"
                value={form.stock}
                onChange={(e) => setForm((p) => ({ ...p, stock: e.target.value }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Categoría</span>
              <input
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                placeholder="Suplementos, Accesorios..."
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Moneda</span>
              <input
                value={form.currency}
                onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">URL de imagen</span>
            <input
              value={form.image_url}
              onChange={(e) => setForm((p) => ({ ...p, image_url: e.target.value }))}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2 font-body text-body-md text-on-surface">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))} />
            Visible en la tienda online
          </label>
          <button
            onClick={handleSaveProduct}
            disabled={!form.name || saving}
            className="w-full py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editingProduct ? 'Guardar cambios' : 'Guardar producto'}
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eliminar producto"
        message="Esta acción no se puede deshacer."
        danger
        confirmLabel="Eliminar"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteProduct(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

import React, { useState } from 'react';
import { ShoppingCart, Plus, Minus, Package } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useProducts } from '../../hooks/useProducts';
import { useOrders } from '../../hooks/useOrders';
import type { CartLine } from '../../types';
import { Spinner } from '../ui/Spinner';
import { Modal } from '../ui/Modal';

export const Store: React.FC = () => {
  const { profile } = useAuth();
  const { products, loading } = useProducts();
  const { charge } = useOrders({ clientId: profile?.id });
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addToCart = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === productId);
      if (existing) {
        return prev.map((l) => (l.product.id === productId ? { ...l, quantity: Math.min(l.quantity + 1, product.stock) } : l));
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const changeQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.product.id === productId ? { ...l, quantity: Math.min(Math.max(l.quantity + delta, 0), l.product.stock) } : l))
        .filter((l) => l.quantity > 0)
    );
  };

  const total = cart.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
  const cartCount = cart.reduce((sum, l) => sum + l.quantity, 0);

  const handleCheckout = async () => {
    if (!profile || cart.length === 0) return;
    setCheckingOut(true);
    setError(null);
    try {
      const lines = cart.map((l) => ({
        key: `product:${l.product.id}`,
        kind: 'product' as const,
        label: l.product.name,
        amount: l.product.price * l.quantity,
        productId: l.product.id,
        quantity: l.quantity
      }));
      const orderId = await charge(lines, profile.id, 'cash', 'store');
      setConfirmedOrderId(orderId);
      setCart([]);
      setCartOpen(false);
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo completar la compra.');
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg text-on-surface">Tienda</h1>
        <button onClick={() => setCartOpen(true)} className="relative p-2.5 rounded bg-surface border border-outline-variant">
          <ShoppingCart className="w-5 h-5 text-on-surface" />
          {cartCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-primary text-on-primary text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
              {cartCount}
            </span>
          )}
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner />
        </div>
      ) : products.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant py-8 text-center">Todavía no hay productos a la venta.</p>
      ) : (
        <div className="grid grid-cols-2 gap-gutter-md">
          {products.map((product) => (
            <div key={product.id} className="bg-surface border border-outline-variant rounded-md overflow-hidden flex flex-col">
              <div className="aspect-square bg-surface-container-low flex items-center justify-center">
                {product.image_url ? (
                  <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                ) : (
                  <Package className="w-8 h-8 text-on-surface-variant" />
                )}
              </div>
              <div className="p-gutter-sm flex-1 flex flex-col">
                <p className="font-title text-title-md text-on-surface truncate">{product.name}</p>
                <p className="font-mono text-mono-md text-on-surface-variant mb-gutter-sm tabular-nums">$ {product.price.toLocaleString('es-AR')}</p>
                <button
                  disabled={product.stock <= 0}
                  onClick={() => addToCart(product.id)}
                  className="mt-auto w-full py-2 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-container disabled:opacity-40 disabled:bg-surface-container"
                >
                  {product.stock <= 0 ? 'Sin stock' : 'Agregar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={cartOpen} onClose={() => setCartOpen(false)} title="Tu carrito">
        {cart.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant text-center py-6">El carrito está vacío.</p>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              {cart.map((line) => (
                <div key={line.product.id} className="flex items-center gap-gutter-sm">
                  <div className="flex-1 min-w-0">
                    <p className="font-body text-body-md text-on-surface truncate">{line.product.name}</p>
                    <p className="font-mono text-mono-md text-on-surface-variant tabular-nums">$ {line.product.price.toLocaleString('es-AR')}</p>
                  </div>
                  <div className="flex items-center gap-gutter-sm">
                    <button onClick={() => changeQty(line.product.id, -1)} className="w-7 h-7 rounded bg-surface-container-low flex items-center justify-center">
                      <Minus className="w-3 h-3 text-on-surface" />
                    </button>
                    <span className="font-body text-body-md w-5 text-center text-on-surface">{line.quantity}</span>
                    <button
                      onClick={() => changeQty(line.product.id, 1)}
                      disabled={line.quantity >= line.product.stock}
                      className="w-7 h-7 rounded bg-surface-container-low flex items-center justify-center disabled:opacity-40"
                    >
                      <Plus className="w-3 h-3 text-on-surface" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {error && <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-3 font-body text-body-md">{error}</div>}

            <div className="border-t border-outline-variant pt-gutter-md flex items-center justify-between">
              <span className="font-title text-title-md text-on-surface">Total</span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">$ {total.toLocaleString('es-AR')}</span>
            </div>

            <button
              onClick={handleCheckout}
              disabled={checkingOut}
              className="w-full py-3 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
            >
              {checkingOut ? 'Procesando...' : 'Confirmar compra'}
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!confirmedOrderId} onClose={() => setConfirmedOrderId(null)} title="¡Compra confirmada!">
        <p className="font-body text-body-md text-on-surface-variant">
          Tu pedido fue registrado. Podés pasar a retirarlo por el gimnasio o coordinar la entrega con el equipo.
        </p>
        <button
          onClick={() => setConfirmedOrderId(null)}
          className="w-full mt-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container"
        >
          Listo
        </button>
      </Modal>
    </div>
  );
};

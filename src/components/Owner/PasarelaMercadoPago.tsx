import React, { useState } from 'react';
import { ArrowLeft, Lock, QrCode, CreditCard, Link as LinkIcon, CheckCircle2, ChevronRight } from 'lucide-react';
import type { PaymentMethod, SaleLine } from '../../types';

const METHODS: { id: PaymentMethod; label: string; description: string; icon: React.ElementType }[] = [
  { id: 'mercadopago_qr', label: 'Código QR en mostrador', description: 'El socio escanea desde la app de Mercado Pago', icon: QrCode },
  { id: 'mercadopago_card', label: 'Tarjeta de débito o crédito', description: 'Carga manual desde el lector o Point', icon: CreditCard },
  { id: 'mercadopago_link', label: 'Enviar link de pago por WhatsApp', description: 'Ideal para renovar cuotas a distancia', icon: LinkIcon }
];

export const PasarelaMercadoPago: React.FC<{
  memberLabel: string;
  lines: SaleLine[];
  onBack: () => void;
  onConfirm: (method: PaymentMethod) => Promise<void>;
}> = ({ memberLabel, lines, onBack, onConfirm }) => {
  const [method, setMethod] = useState<PaymentMethod>('mercadopago_qr');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const total = lines.reduce((sum, l) => sum + l.amount, 0);

  const handleConfirm = async () => {
    setConfirming(true);
    setError(null);
    try {
      await onConfirm(method);
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo registrar el cobro.');
      setConfirming(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-md">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-low"
          >
            <ArrowLeft className="w-[18px] h-[18px]" />
            Volver
          </button>
          <span className="font-headline text-headline-md text-on-surface">Cobro con Mercado Pago</span>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-mercadopago-tint text-on-mercadopago-tint font-label text-label-sm">
          <Lock className="w-[14px] h-[14px]" />
          Conexión segura Mercado Pago
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-7 flex flex-col gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg text-on-surface">Elegí cómo cobrar</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              La acreditación se registra en la ficha del socio y genera el comprobante.
            </p>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethod(m.id)}
                className={`w-full text-left bg-surface rounded-md p-gutter-md flex items-center justify-between gap-gutter-md transition-colors duration-120 ${
                  method === m.id ? 'border-2 border-mercadopago' : 'border border-outline-variant hover:border-mercadopago'
                }`}
              >
                <div className="flex items-center gap-gutter-md">
                  <div
                    className={`w-11 h-11 rounded flex items-center justify-center shrink-0 ${
                      method === m.id ? 'bg-mercadopago-tint text-on-mercadopago-tint' : 'bg-surface-container-low text-on-surface'
                    }`}
                  >
                    <m.icon className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-title text-title-md text-on-surface">{m.label}</p>
                    <p className="font-body text-body-md text-on-surface-variant">{m.description}</p>
                  </div>
                </div>
                {method === m.id ? (
                  <span className="font-label text-label-sm bg-mercadopago-tint text-on-mercadopago-tint px-2.5 py-0.5 rounded-full">Activo</span>
                ) : (
                  <ChevronRight className="w-5 h-5 text-on-surface-variant" />
                )}
              </button>
            ))}
          </div>

          {method === 'mercadopago_qr' && (
            <div className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex items-center gap-gutter-lg">
              <div className="w-28 h-28 rounded bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0">
                <QrCode className="w-16 h-16 text-on-surface" />
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <span className="font-label text-label-sm text-on-mercadopago-tint bg-mercadopago-tint px-2.5 py-0.5 rounded-full self-start">
                  Esperando confirmación
                </span>
                <h2 className="font-headline text-headline-md text-on-surface">Mostrá este QR al socio</h2>
                <p className="font-body text-body-md text-on-surface-variant">El estado se confirma al tocar "Confirmar cobro".</p>
              </div>
            </div>
          )}

          {method === 'mercadopago_card' && (
            <div className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-md text-on-surface">Datos de tarjeta</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="sm:col-span-2 flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-on-surface">Número de tarjeta</span>
                  <input
                    type="text"
                    placeholder="4509 7800 1234 5678"
                    className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-on-surface">Vencimiento</span>
                  <input
                    type="text"
                    placeholder="08/29"
                    className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-on-surface">Código de seguridad</span>
                  <input
                    type="text"
                    placeholder="123"
                    className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
              </div>
            </div>
          )}

          {method === 'mercadopago_link' && (
            <div className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-on-surface">Link de pago</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Se genera al confirmar, para enviarlo por WhatsApp junto con el comprobante.
              </p>
            </div>
          )}
        </section>

        <aside className="lg:col-span-5 bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <header className="pb-gutter-sm border-b border-outline-variant">
            <h2 className="font-headline text-headline-md text-on-surface">Resumen del cobro</h2>
            <p className="font-body text-body-md text-on-surface-variant">Socio: {memberLabel}</p>
          </header>

          <div className="flex flex-col gap-gutter-sm pb-gutter-md border-b border-outline-variant">
            {lines.map((l) => (
              <div key={l.key} className="flex items-center justify-between">
                <span className="font-body text-body-md text-on-surface">{l.label}</span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">$ {l.amount.toLocaleString('es-AR')}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <span className="font-title text-title-md text-on-surface">Total a cobrar</span>
            <span className="font-headline text-display-lg text-on-surface tabular-nums">$ {total.toLocaleString('es-AR')}</span>
          </div>

          {error && <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-3 font-body text-body-md">{error}</div>}

          <button
            type="button"
            onClick={handleConfirm}
            disabled={confirming || lines.length === 0}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded bg-mercadopago text-on-mercadopago font-label text-label-lg hover:opacity-90 disabled:opacity-60"
          >
            <CheckCircle2 className="w-[18px] h-[18px]" />
            {confirming ? 'Procesando...' : `Confirmar cobro $ ${total.toLocaleString('es-AR')}`}
          </button>
        </aside>
      </div>
    </div>
  );
};

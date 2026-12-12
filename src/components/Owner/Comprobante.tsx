import React, { useState } from 'react';
import { Users, Send, X, Info } from 'lucide-react';
import type { Order } from '../../types';

const PAYMENT_LABEL: Record<string, string> = {
  mercadopago_qr: 'Mercado Pago QR',
  mercadopago_card: 'Mercado Pago Tarjeta',
  mercadopago_link: 'Mercado Pago Link',
  cash: 'Efectivo',
  manual: 'Manual'
};

const TAX_CONDITION_LABEL: Record<string, string> = {
  consumidor_final: 'Consumidor Final',
  monotributo: 'Monotributo',
  responsable_inscripto: 'Responsable Inscripto',
  exento: 'Exento'
};

export const Comprobante: React.FC<{ order: Order; onBack: () => void }> = ({ order, onBack }) => {
  const [toast, setToast] = useState(false);
  const gymName = import.meta.env.VITE_GYM_NAME || 'Vidafit';
  const gymAddress = import.meta.env.VITE_GYM_ADDRESS || 'Completá la dirección del local en VITE_GYM_ADDRESS';
  const gymCuit = import.meta.env.VITE_GYM_CUIT || 'Pendiente de configurar';

  const invoiceLabel = order.invoice_number ? `0001-${String(order.invoice_number).padStart(5, '0')}` : '—';
  const memberName = order.profiles?.full_name || 'Consumidor Final';
  const memberDni = order.profiles?.dni;
  const taxCondition = TAX_CONDITION_LABEL[order.profiles?.tax_condition ?? 'consumidor_final'];
  const paymentLabel = PAYMENT_LABEL[order.payment_method] ?? order.payment_method;

  const whatsappHref = order.profiles?.phone
    ? `https://wa.me/${order.profiles.phone.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
        `Hola ${memberName.split(' ')[0]}! Te paso el comprobante Nº ${invoiceLabel} de ${gymName} por $ ${order.total.toLocaleString('es-AR')}.`
      )}`
    : null;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-md flex-wrap">
        <div className="flex items-center gap-gutter-md">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-low"
          >
            Nueva venta
          </button>
          <span className="font-headline text-headline-md text-on-surface">Comprobante emitido</span>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
          Cobro aprobado · {paymentLabel}
        </span>
      </div>

      <article className="bg-surface border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
        <header className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md pb-gutter-lg border-b border-outline-variant items-start">
          <div className="md:col-span-6 flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-on-surface">{gymName}</h1>
            <p className="font-body text-body-md text-on-surface-variant">{gymAddress}</p>
            <p className="font-mono text-mono-md text-on-surface-variant tabular-nums">CUIT {gymCuit}</p>
          </div>

          <div className="md:col-span-6 md:text-right flex flex-col md:items-end gap-1">
            <span className="inline-flex items-center justify-center px-3 py-1 rounded bg-surface-container-low border border-outline-variant font-headline text-headline-md text-on-surface">
              Comprobante interno
            </span>
            <p className="font-mono text-mono-md text-on-surface tabular-nums">Nº {invoiceLabel}</p>
            <p className="font-mono text-mono-md text-on-surface-variant tabular-nums">
              {new Date(order.created_at).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })} hs
            </p>
          </div>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pb-gutter-md border-b border-outline-variant">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-on-surface-variant">Socio / Receptor</span>
            <span className="font-title text-title-md text-on-surface">{memberName}</span>
            {memberDni && <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">DNI {memberDni}</span>}
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-on-surface-variant">Condición frente al IVA</span>
            <span className="font-body text-body-md text-on-surface">{taxCondition}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-on-surface-variant">Medio de cobro</span>
            <span className="font-body text-body-md text-mercadopago">{paymentLabel}</span>
          </div>
        </section>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant">Descripción</th>
                <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant text-right">Cant.</th>
                <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant text-right">Precio unit.</th>
                <th className="px-gutter-md py-3 font-label text-label-sm text-on-surface-variant text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {(order.order_items ?? []).map((item) => (
                <tr key={item.id}>
                  <td className="px-gutter-md py-3.5 font-body text-body-md text-on-surface">
                    {item.kind === 'membership' ? item.description : item.products?.name}
                  </td>
                  <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface-variant tabular-nums text-right">{item.quantity}</td>
                  <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface-variant tabular-nums text-right">
                    $ {item.unit_price.toLocaleString('es-AR')}
                  </td>
                  <td className="px-gutter-md py-3.5 font-mono text-mono-md text-on-surface tabular-nums text-right">
                    $ {(item.unit_price * item.quantity).toLocaleString('es-AR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="pt-gutter-md border-t border-outline-variant flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-lg">
          <div className="flex items-start gap-gutter-sm max-w-sm">
            <Info className="w-4 h-4 text-on-surface-variant shrink-0 mt-0.5" />
            <p className="font-body text-body-md text-on-surface-variant">
              Documento interno de uso administrativo, sin validez fiscal. Pendiente de integración con un servicio de facturación
              electrónica (AFIP).
            </p>
          </div>

          <div className="flex flex-col items-end gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">Importe total</span>
            <span className="font-headline text-display-lg text-on-surface tabular-nums">$ {order.total.toLocaleString('es-AR')}</span>
          </div>
        </footer>
      </article>

      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-gutter-md py-2.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low"
        >
          <Users className="w-[18px] h-[18px]" />
          Ir al padrón de socios
        </button>

        {whatsappHref ? (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            onClick={() => setToast(true)}
            className="inline-flex items-center gap-1.5 px-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container"
          >
            <Send className="w-[18px] h-[18px]" />
            Enviar comprobante por WhatsApp
          </a>
        ) : (
          <span className="font-body text-body-md text-on-surface-variant">Agregá un teléfono al socio para poder enviarle el comprobante.</span>
        )}
      </div>

      {toast && (
        <div className="rounded-md bg-success-container text-on-success-container px-gutter-md py-3 flex items-center justify-between gap-gutter-sm">
          <span className="font-label text-label-lg">Se abrió WhatsApp con el comprobante Nº {invoiceLabel} para {memberName}.</span>
          <button onClick={() => setToast(false)} aria-label="Cerrar aviso">
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>
      )}
    </div>
  );
};

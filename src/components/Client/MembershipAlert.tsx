import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { Membership } from '../../types';
import type { DueStatus } from '../../hooks/useMembers';

// Aviso bien visible (no solo el mail) para cuando a un socio le quedan pocos
// turnos de su bono o se le acerca/pasó el vencimiento de la cuota mensual.
export const MembershipAlert: React.FC<{ membership: Membership | undefined; status: DueStatus }> = ({ membership, status }) => {
  if (!membership || (status !== 'por_vencer' && status !== 'vencida')) return null;

  const isBono = membership.sessions_remaining !== null;
  let message: string;

  if (isBono) {
    message =
      status === 'vencida'
        ? 'Te quedaste sin turnos en tu bono. Renovalo en recepción para poder seguir reservando clases.'
        : `Te ${membership.sessions_remaining === 1 ? 'queda' : 'quedan'} ${membership.sessions_remaining} ${
            membership.sessions_remaining === 1 ? 'turno' : 'turnos'
          } en tu bono. Renovalo pronto para no quedarte sin clases.`;
  } else {
    const endLabel = membership.end_date ? new Date(membership.end_date).toLocaleDateString('es-AR') : '';
    message =
      status === 'vencida'
        ? `Tu cuota venció${endLabel ? ` el ${endLabel}` : ''}. Renovala en recepción para volver a reservar clases.`
        : `Tu cuota vence${endLabel ? ` el ${endLabel}` : ' pronto'}. Renovala para seguir entrenando sin interrupciones.`;
  }

  const danger = status === 'vencida';

  return (
    <div
      className={`flex items-start gap-gutter-sm rounded-md p-gutter-md ${
        danger ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container'
      }`}
    >
      <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
      <p className="font-body text-body-md">{message}</p>
    </div>
  );
};

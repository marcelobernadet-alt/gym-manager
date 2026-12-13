import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { Membership } from '../../types';
import type { DueStatus } from '../../hooks/useMembers';

// Aviso bien visible (no solo el mail) para cuando a un socio le quedan pocos
// turnos de su bono o se le acerca/pasó el vencimiento de la cuota mensual.
export const MembershipAlert: React.FC<{ membership: Membership | undefined; status: DueStatus }> = ({ membership, status }) => {
  if (!membership || (status !== 'por_vencer' && status !== 'vencida')) return null;

  const reasons: string[] = [];

  if (membership.sessions_remaining !== null) {
    if (membership.sessions_remaining <= 0) {
      reasons.push('te quedaste sin turnos en tu bono');
    } else if (membership.sessions_remaining <= 2) {
      reasons.push(
        `te ${membership.sessions_remaining === 1 ? 'queda' : 'quedan'} ${membership.sessions_remaining} ${
          membership.sessions_remaining === 1 ? 'turno' : 'turnos'
        } en tu bono`
      );
    }
  }

  if (membership.end_date) {
    const end = new Date(membership.end_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((end.getTime() - today.getTime()) / 86400000);
    const endLabel = end.toLocaleDateString('es-AR');
    if (diffDays < 0) {
      reasons.push(`tu cuota venció el ${endLabel}`);
    } else if (diffDays <= 7) {
      reasons.push(`tu cuota vence el ${endLabel}`);
    }
  }

  let message: string;
  if (reasons.length === 0) {
    message = 'Tu cuota está por vencer. Renovala en recepción para seguir entrenando sin interrupciones.';
  } else {
    const joined = reasons.join(' y ');
    const sentence = joined.charAt(0).toUpperCase() + joined.slice(1);
    message = `${sentence}. ${
      status === 'vencida'
        ? 'Renovala en recepción para poder seguir reservando clases.'
        : 'Renovala pronto para seguir entrenando sin interrupciones.'
    }`;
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

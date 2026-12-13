import React from 'react';
import { Calendar, ShoppingBag, Clock, MapPin } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMyMembership } from '../../hooks/useMyMembership';
import { useMyBookings } from '../../hooks/useBookings';
import { dueStatus } from '../../hooks/useMembers';
import { MembershipAlert } from './MembershipAlert';
import type { ClientTab } from './ClientShell';
import type { DueStatus } from '../../hooks/useMembers';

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

export const ClientHome: React.FC<{ onNavigate: (tab: ClientTab) => void }> = ({ onNavigate }) => {
  const { profile } = useAuth();
  const { membership } = useMyMembership(profile?.id);
  const { bookings } = useMyBookings(profile?.id);
  const status = dueStatus(membership ?? undefined);

  const nextBooking = bookings
    .filter((b) => b.class_sessions && new Date(b.class_sessions.start_time) > new Date())
    .sort((a, b) => new Date(a.class_sessions!.start_time).getTime() - new Date(b.class_sessions!.start_time).getTime())[0];

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div>
        <p className="font-body text-body-md text-on-surface-variant">Hola,</p>
        <h1 className="font-headline text-headline-lg text-on-surface">{profile?.full_name || profile?.email}</h1>
      </div>

      <MembershipAlert membership={membership ?? undefined} status={status} />

      <div className="bg-surface border border-outline-variant rounded-md p-gutter-lg">
        <div className="flex items-center justify-between mb-1">
          <p className="font-label text-label-sm text-on-surface-variant">Tu cuota mensual</p>
          <span className={`font-label text-label-sm px-2.5 py-0.5 rounded-full ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span>
        </div>
        {membership ? (
          <>
            <p className="font-title text-title-md text-on-surface">{membership.plan_name}</p>
            {membership.sessions_remaining !== null ? (
              <p className="font-body text-body-md text-on-surface-variant mt-1">
                {membership.sessions_remaining} {membership.sessions_remaining === 1 ? 'turno disponible' : 'turnos disponibles'}
              </p>
            ) : (
              membership.end_date && (
                <p className="font-body text-body-md text-on-surface-variant mt-1">Vence el {new Date(membership.end_date).toLocaleDateString('es-AR')}</p>
              )
            )}
          </>
        ) : (
          <p className="font-body text-body-md text-on-surface-variant">Todavía no tenés una cuota asignada. Hablá con recepción.</p>
        )}
      </div>

      <div>
        <p className="font-label text-label-sm text-on-surface-variant mb-gutter-sm">Próxima clase</p>
        {nextBooking?.class_sessions ? (
          <div className="bg-surface border border-outline-variant rounded-md p-gutter-md flex items-center gap-gutter-md">
            <div
              className="w-10 h-10 rounded flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${nextBooking.class_sessions.gym_classes?.color ?? '#0F6A00'}20` }}
            >
              <Calendar className="w-5 h-5" style={{ color: nextBooking.class_sessions.gym_classes?.color ?? '#0F6A00' }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-title text-title-md text-on-surface truncate">{nextBooking.class_sessions.gym_classes?.name}</p>
              <div className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface-variant mt-0.5 flex-wrap">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {new Date(nextBooking.class_sessions.start_time).toLocaleString('es-AR', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
                {nextBooking.class_sessions.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {nextBooking.class_sessions.location}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <button
            onClick={() => onNavigate('calendar')}
            className="w-full bg-surface border border-dashed border-outline-variant rounded-md p-gutter-md font-body text-body-md text-on-surface-variant hover:border-primary hover:text-primary transition-colors duration-120"
          >
            No tenés clases reservadas. Reservá una →
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-gutter-md">
        <button
          onClick={() => onNavigate('calendar')}
          className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col items-start gap-2 hover:border-primary transition-colors duration-120"
        >
          <Calendar className="w-5 h-5 text-primary" />
          <span className="font-title text-title-md text-on-surface">Calendario de clases</span>
        </button>
        <button
          onClick={() => onNavigate('store')}
          className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col items-start gap-2 hover:border-primary transition-colors duration-120"
        >
          <ShoppingBag className="w-5 h-5 text-primary" />
          <span className="font-title text-title-md text-on-surface">Tienda online</span>
        </button>
      </div>
    </div>
  );
};

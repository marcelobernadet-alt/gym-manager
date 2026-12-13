import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Users, Clock, MapPin, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useClassSessions } from '../../hooks/useClasses';
import { useMyBookings } from '../../hooks/useBookings';
import { occupancyClass } from '../../lib/occupancy';
import { Spinner } from '../ui/Spinner';

function startOfWeek(date: Date) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
}

const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const ClassCalendar: React.FC = () => {
  const { profile } = useAuth();
  const [weekOffset, setWeekOffset] = useState(0);
  const [busySessionId, setBusySessionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const weekStart = useMemo(() => {
    const d = startOfWeek(new Date());
    d.setDate(d.getDate() + weekOffset * 7);
    return d;
  }, [weekOffset]);
  const weekEnd = useMemo(() => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 7);
    return d;
  }, [weekStart]);

  const { sessions, loading, refresh } = useClassSessions(weekStart, weekEnd);
  const { bookings, book, cancel } = useMyBookings(profile?.id);

  const myBookingBySession = new Map(bookings.map((b) => [b.session_id, b]));

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  const handleToggle = async (sessionId: string, isBooked: boolean) => {
    setError(null);
    setBusySessionId(sessionId);
    try {
      if (isBooked) {
        const booking = myBookingBySession.get(sessionId)!;
        await cancel(booking.id);
      } else {
        await book(sessionId);
      }
      await refresh();
    } catch (err: any) {
      if (err?.message?.includes('duplicate')) {
        setError('Ya tenés un lugar reservado en esta clase.');
      } else if (err?.message?.includes('turnos disponibles')) {
        setError(err.message);
      } else {
        setError('No se pudo completar la acción.');
      }
    } finally {
      setBusySessionId(null);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg text-on-surface">Calendario de clases</h1>
        <div className="flex items-center gap-gutter-sm">
          <button onClick={() => setWeekOffset((w) => w - 1)} className="p-2 rounded bg-surface border border-outline-variant hover:bg-surface-container-low">
            <ChevronLeft className="w-4 h-4 text-on-surface" />
          </button>
          <button onClick={() => setWeekOffset((w) => w + 1)} className="p-2 rounded bg-surface border border-outline-variant hover:bg-surface-container-low">
            <ChevronRight className="w-4 h-4 text-on-surface" />
          </button>
        </div>
      </div>

      <p className="font-body text-body-md text-on-surface-variant">
        {weekStart.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })} —{' '}
        {new Date(weekEnd.getTime() - 86400000).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}
        {weekOffset !== 0 && (
          <button onClick={() => setWeekOffset(0)} className="ml-2 font-label text-label-sm text-primary">
            Hoy
          </button>
        )}
      </p>

      {error && <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-3 font-body text-body-md">{error}</div>}

      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner />
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-lg">
          {days.map((day, idx) => {
            const daySessions = sessions.filter((s) => {
              const d = new Date(s.start_time);
              return d.toDateString() === day.toDateString();
            });
            const isToday = day.toDateString() === new Date().toDateString();
            return (
              <div key={idx}>
                <p className={`font-label text-label-sm mb-gutter-sm ${isToday ? 'text-primary' : 'text-on-surface-variant'}`}>
                  {DAY_LABELS[idx]} {day.getDate()}
                  {isToday && ' · Hoy'}
                </p>
                {daySessions.length === 0 ? (
                  <p className="font-body text-body-md text-on-surface-variant pb-2">Sin clases</p>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    {daySessions.map((session) => {
                      const cls = session.gym_classes;
                      const isBooked = myBookingBySession.has(session.id);
                      const full = (session.booked_count ?? 0) >= session.capacity;
                      const busy = busySessionId === session.id;
                      const occ = occupancyClass(session.booked_count ?? 0, session.capacity);
                      return (
                        <div
                          key={session.id}
                          className={`border border-outline-variant rounded-md p-gutter-md flex items-center gap-gutter-md transition-colors duration-120 ${occ || 'bg-surface'}`}
                        >
                          <div className="w-1.5 self-stretch rounded-full shrink-0" style={{ backgroundColor: cls?.color ?? '#0F6A00' }} />
                          <div className="flex-1 min-w-0">
                            <p className={`font-title text-title-md truncate ${occ ? '' : 'text-on-surface'}`}>{cls?.name}</p>
                            <div className={`flex items-center gap-gutter-sm font-body text-body-md mt-0.5 flex-wrap ${occ ? 'opacity-90' : 'text-on-surface-variant'}`}>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                {new Date(session.start_time).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              {session.location && (
                                <span className="flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5" />
                                  {session.location}
                                </span>
                              )}
                              <span className="flex items-center gap-1">
                                <Users className="w-3.5 h-3.5" />
                                {session.booked_count ?? 0}/{session.capacity}
                              </span>
                            </div>
                          </div>
                          <button
                            disabled={busy || (full && !isBooked)}
                            onClick={() => handleToggle(session.id, isBooked)}
                            className={`shrink-0 px-3 py-2 rounded font-label text-label-sm transition-colors duration-120 disabled:opacity-50 ${
                              isBooked
                                ? 'bg-success-container text-on-success-container'
                                : full
                                  ? 'bg-surface-container-low text-on-surface-variant'
                                  : 'bg-primary text-on-primary hover:bg-primary-container'
                            }`}
                          >
                            {busy ? '...' : isBooked ? (
                              <span className="flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Reservado
                              </span>
                            ) : full ? (
                              'Completo'
                            ) : (
                              'Reservar'
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

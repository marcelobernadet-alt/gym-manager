import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Clock, Users, CalendarDays, ChevronDown } from 'lucide-react';
import { useGymClasses, useClassSessions, useClassSchedules } from '../../hooks/useClasses';
import { occupancyClass } from '../../lib/occupancy';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Spinner } from '../ui/Spinner';

const COLORS = ['#0F6A00', '#007BB5', '#B45309', '#BA1A1A', '#A3276B', '#426836'];

const EMPTY_CLASS = { name: '', description: '', instructor_name: '', duration_min: 60, category: '', color: COLORS[0] };

// weekday sigue la convención de Date#getDay(): 0 = domingo ... 6 = sábado.
const WEEKDAYS: { value: number; label: string }[] = [
  { value: 1, label: 'Lunes' },
  { value: 2, label: 'Martes' },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves' },
  { value: 5, label: 'Viernes' },
  { value: 6, label: 'Sábado' },
  { value: 0, label: 'Domingo' }
];

const EMPTY_BATCH = { weekdays: [] as number[], timeInput: '', times: [] as string[], capacity: '15', location: '' };

export const Clases: React.FC = () => {
  const { classes, loading, createClass, deleteClass } = useGymClasses();
  const from = useMemo(() => new Date(), []);
  const to = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d;
  }, []);
  const { sessions, deleteSession } = useClassSessions(from, to);
  const { schedules, createSchedules, deleteSchedule } = useClassSchedules();

  const [newClassOpen, setNewClassOpen] = useState(false);
  const [newClass, setNewClass] = useState(EMPTY_CLASS);
  const [scheduleFor, setScheduleFor] = useState<string | null>(null);
  const [batch, setBatch] = useState(EMPTY_BATCH);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'class' | 'session' | 'schedule'; id: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingSlot, setSavingSlot] = useState(false);
  const [expandedUpcoming, setExpandedUpcoming] = useState<Set<string>>(new Set());

  const toggleUpcoming = (classId: string) => {
    setExpandedUpcoming((prev) => {
      const next = new Set(prev);
      if (next.has(classId)) next.delete(classId);
      else next.add(classId);
      return next;
    });
  };

  const handleCreateClass = async () => {
    if (!newClass.name) return;
    await createClass({ ...newClass, is_active: true });
    setNewClass(EMPTY_CLASS);
    setNewClassOpen(false);
  };

  const toggleBatchWeekday = (value: number) => {
    setBatch((p) => ({ ...p, weekdays: p.weekdays.includes(value) ? p.weekdays.filter((d) => d !== value) : [...p.weekdays, value] }));
  };

  const addBatchTime = () => {
    if (!batch.timeInput || batch.times.includes(batch.timeInput)) return;
    setBatch((p) => ({ ...p, times: [...p.times, p.timeInput].sort(), timeInput: '' }));
  };

  const removeBatchTime = (time: string) => {
    setBatch((p) => ({ ...p, times: p.times.filter((t) => t !== time) }));
  };

  // Crea el cruce de todos los días seleccionados x todas las horas seleccionadas,
  // salteando las combinaciones que ya existen para esta clase.
  const handleAddBatch = async () => {
    if (!scheduleFor || batch.weekdays.length === 0 || batch.times.length === 0) return;
    setError(null);
    setSavingSlot(true);
    try {
      const existing = schedulesByClass(scheduleFor);
      const inputs = batch.weekdays.flatMap((weekday) =>
        batch.times
          .filter((time) => !existing.some((s) => s.weekday === weekday && s.start_time.slice(0, 5) === time))
          .map((time) => ({
            class_id: scheduleFor,
            weekday,
            start_time: `${time}:00`,
            capacity: Number(batch.capacity) || 15,
            location: batch.location || null,
            is_active: true
          }))
      );
      await createSchedules(inputs);
      setBatch((p) => ({ ...EMPTY_BATCH, capacity: p.capacity, location: p.location }));
    } catch {
      setError('No se pudieron guardar los horarios.');
    } finally {
      setSavingSlot(false);
    }
  };

  const sessionsByClass = (classId: string) =>
    sessions.filter((s) => s.class_id === classId).sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

  const schedulesByClass = (classId: string) =>
    [...schedules.filter((s) => s.class_id === classId)].sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time));

  // Agrupa los horarios recurrentes por día para no mostrar una tarjeta por
  // cada uno (si hay varias horas el mismo día, quedan todas en una sola línea).
  const groupedSchedulesByClass = (classId: string) => {
    const byDay = new Map<number, string[]>();
    for (const s of schedulesByClass(classId)) {
      byDay.set(s.weekday, [...(byDay.get(s.weekday) ?? []), s.start_time.slice(0, 5)]);
    }
    return WEEKDAYS.filter((d) => byDay.has(d.value)).map((d) => ({ day: d, times: byDay.get(d.value)! }));
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Clases</h1>
          <p className="font-body text-body-md text-on-surface-variant">Creá clases grupales y programá sus horarios y cupos.</p>
        </div>
        <button
          onClick={() => setNewClassOpen(true)}
          className="inline-flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container"
        >
          <Plus className="w-[18px] h-[18px]" /> Nueva clase
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner />
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-md">
          {classes.map((cls) => (
            <div key={cls.id} className="bg-surface border border-outline-variant rounded-md p-gutter-md">
              <div className="flex items-start justify-between gap-gutter-sm flex-wrap">
                <div className="flex items-center gap-gutter-md">
                  <div className="w-2 h-10 rounded-full" style={{ backgroundColor: cls.color }} />
                  <div>
                    <p className="font-title text-title-md text-on-surface">{cls.name}</p>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {cls.instructor_name && `${cls.instructor_name} · `}
                      {cls.duration_min} min
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-gutter-sm">
                  <button
                    onClick={() => setScheduleFor(cls.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface border border-outline-variant font-label text-label-sm text-on-surface hover:bg-surface-container-low"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    Calendario semanal
                  </button>
                  <button
                    onClick={() => setDeleteTarget({ type: 'class', id: cls.id })}
                    className="p-2 rounded bg-surface border border-outline-variant text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-gutter-sm flex flex-col gap-1">
                {groupedSchedulesByClass(cls.id).map(({ day, times }) => (
                  <div key={day.value} className="flex items-center gap-1.5 w-fit bg-secondary-container text-on-secondary-container rounded px-2.5 py-1">
                    <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-label text-label-sm">{day.label}</span>
                    <span className="font-mono text-mono-sm">{times.join(' · ')}</span>
                  </div>
                ))}
                {groupedSchedulesByClass(cls.id).length === 0 && (
                  <p className="font-body text-body-md text-on-surface-variant">Sin horarios recurrentes todavía.</p>
                )}
              </div>

              {(() => {
                const upcoming = sessionsByClass(cls.id);
                const isOpen = expandedUpcoming.has(cls.id);
                return (
                  <div className="mt-gutter-sm">
                    <button
                      onClick={() => toggleUpcoming(cls.id)}
                      disabled={upcoming.length === 0}
                      className="flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant hover:text-on-surface disabled:hover:text-on-surface-variant"
                    >
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-120 ${isOpen ? 'rotate-180' : ''}`} />
                      {upcoming.length === 0 ? 'Sin próximas clases programadas' : `Próximas clases (${upcoming.length})`}
                    </button>
                    {isOpen && upcoming.length > 0 && (
                      <div className="mt-gutter-sm max-h-56 overflow-y-auto flex flex-wrap content-start gap-gutter-sm pr-1">
                        {upcoming.map((s) => {
                          const occ = occupancyClass(s.booked_count ?? 0, s.capacity);
                          return (
                            <div
                              key={s.id}
                              className={`flex items-center gap-2 rounded px-2.5 py-1.5 font-body text-body-md transition-colors duration-120 ${
                                occ || 'bg-surface-container-low text-on-surface'
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5 opacity-70" />
                              {new Date(s.start_time).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              <span className="flex items-center gap-1 opacity-80">
                                <Users className="w-3.5 h-3.5" />
                                {s.booked_count ?? 0}/{s.capacity}
                              </span>
                              <button
                                onClick={() => setDeleteTarget({ type: 'session', id: s.id })}
                                className="opacity-80 hover:opacity-100 hover:text-error"
                                title="Cancelar esta clase puntual"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          ))}
          {classes.length === 0 && <p className="font-body text-body-md text-on-surface-variant py-6 text-center">Todavía no creaste ninguna clase.</p>}
        </div>
      )}

      <Modal open={newClassOpen} onClose={() => setNewClassOpen(false)} title="Nueva clase">
        <div className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Nombre *</span>
            <input
              value={newClass.name}
              onChange={(e) => setNewClass((p) => ({ ...p, name: e.target.value }))}
              placeholder="Ej: Spinning"
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Instructor</span>
            <input
              value={newClass.instructor_name}
              onChange={(e) => setNewClass((p) => ({ ...p, instructor_name: e.target.value }))}
              className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Duración (min)</span>
              <input
                type="number"
                value={newClass.duration_min}
                onChange={(e) => setNewClass((p) => ({ ...p, duration_min: Number(e.target.value) }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Categoría</span>
              <input
                value={newClass.category}
                onChange={(e) => setNewClass((p) => ({ ...p, category: e.target.value }))}
                placeholder="Ej: Cardio"
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">Color</span>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setNewClass((p) => ({ ...p, color: c }))}
                  className={`w-7 h-7 rounded-full ${newClass.color === c ? 'ring-2 ring-offset-2 ring-primary' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <button
            onClick={handleCreateClass}
            disabled={!newClass.name}
            className="w-full py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
          >
            Crear clase
          </button>
        </div>
      </Modal>

      <Modal
        open={!!scheduleFor}
        onClose={() => {
          setScheduleFor(null);
          setError(null);
          setBatch(EMPTY_BATCH);
        }}
        title="Calendario semanal"
        maxWidth="max-w-lg"
      >
        <div className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-sm text-on-surface-variant">
            Elegí el día y la hora de cada clase. Queda guardado para siempre: se van a seguir generando turnos todas las semanas hasta que vos lo cambies o lo borres.
          </p>

          <div className="flex flex-col gap-gutter-sm">
            {WEEKDAYS.map((day) => {
              const daySlots = scheduleFor
                ? schedulesByClass(scheduleFor).filter((s) => s.weekday === day.value)
                : [];
              return (
                <div key={day.value} className="flex items-start gap-gutter-sm">
                  <span className="w-24 pt-2 shrink-0 font-label text-label-md text-on-surface">{day.label}</span>
                  <div className="flex-1 flex flex-wrap gap-1.5">
                    {daySlots.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center gap-1.5 bg-surface-container-low rounded px-2.5 py-1.5 font-mono text-mono-sm text-on-surface"
                      >
                        {s.start_time.slice(0, 5)}
                        <span className="text-on-surface-variant">· cupo {s.capacity}</span>
                        {s.location && <span className="text-on-surface-variant">· {s.location}</span>}
                        <button
                          onClick={() => setDeleteTarget({ type: 'schedule', id: s.id })}
                          className="text-on-surface-variant hover:text-error"
                          aria-label="Eliminar horario"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {daySlots.length === 0 && <span className="pt-2 font-body text-body-sm text-on-surface-variant">Sin clase</span>}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
            <h3 className="font-title text-title-md text-on-surface">Agregar horarios</h3>
            <p className="font-body text-body-sm text-on-surface-variant">
              Elegí uno o más días y una o más horas: se crea un horario para cada combinación.
            </p>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Días</span>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => toggleBatchWeekday(d.value)}
                    className={`px-3 py-1.5 rounded-full font-label text-label-sm transition-colors duration-120 ${
                      batch.weekdays.includes(d.value)
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
                    }`}
                  >
                    {d.label.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Horas</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {batch.times.map((t) => (
                  <div key={t} className="flex items-center gap-1.5 bg-secondary-container text-on-secondary-container rounded-full pl-3 pr-1.5 py-1 font-mono text-mono-sm">
                    {t}
                    <button onClick={() => removeBatchTime(t)} aria-label="Quitar hora" className="hover:opacity-70">
                      ×
                    </button>
                  </div>
                ))}
                <input
                  type="time"
                  value={batch.timeInput}
                  onChange={(e) => setBatch((p) => ({ ...p, timeInput: e.target.value }))}
                  className="rounded bg-surface border border-outline-variant px-3 py-1.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addBatchTime}
                  disabled={!batch.timeInput}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-surface border border-outline-variant font-label text-label-sm text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Hora
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-on-surface-variant">Cupo</span>
                <input
                  type="number"
                  value={batch.capacity}
                  onChange={(e) => setBatch((p) => ({ ...p, capacity: e.target.value }))}
                  className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-on-surface-variant">Sala</span>
                <input
                  value={batch.location}
                  onChange={(e) => setBatch((p) => ({ ...p, location: e.target.value }))}
                  className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            {error && <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-3 font-body text-body-md">{error}</div>}
            <button
              onClick={handleAddBatch}
              disabled={batch.weekdays.length === 0 || batch.times.length === 0 || savingSlot}
              className="w-full inline-flex items-center justify-center gap-gutter-sm py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
            >
              <Plus className="w-[18px] h-[18px]" />
              {savingSlot
                ? 'Guardando...'
                : batch.weekdays.length && batch.times.length
                  ? `Agregar ${batch.weekdays.length * batch.times.length} horario${batch.weekdays.length * batch.times.length > 1 ? 's' : ''}`
                  : 'Agregar horarios'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget?.type === 'class' ? 'Eliminar clase' : deleteTarget?.type === 'schedule' ? 'Eliminar horario recurrente' : 'Cancelar clase'}
        message={
          deleteTarget?.type === 'class'
            ? 'Se eliminará la clase y todos sus horarios programados. Esta acción no se puede deshacer.'
            : deleteTarget?.type === 'schedule'
              ? 'Se deja de generar este horario todas las semanas. Las clases ya reservadas por socios no se cancelan.'
              : 'Se cancelará esta clase puntual y las reservas asociadas.'
        }
        danger
        confirmLabel="Eliminar"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.type === 'class') await deleteClass(deleteTarget.id);
          else if (deleteTarget.type === 'schedule') await deleteSchedule(deleteTarget.id);
          else await deleteSession(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

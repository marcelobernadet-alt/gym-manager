import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Clock, Users } from 'lucide-react';
import { useGymClasses, useClassSessions } from '../../hooks/useClasses';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Spinner } from '../ui/Spinner';

const COLORS = ['#0F6A00', '#007BB5', '#B45309', '#BA1A1A', '#A3276B', '#426836'];

const EMPTY_CLASS = { name: '', description: '', instructor_name: '', duration_min: 60, category: '', color: COLORS[0] };

export const Clases: React.FC = () => {
  const { classes, loading, createClass, deleteClass } = useGymClasses();
  const from = useMemo(() => new Date(), []);
  const to = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d;
  }, []);
  const { sessions, createSession, deleteSession } = useClassSessions(from, to);

  const [newClassOpen, setNewClassOpen] = useState(false);
  const [newClass, setNewClass] = useState(EMPTY_CLASS);
  const [scheduleFor, setScheduleFor] = useState<string | null>(null);
  const [newSession, setNewSession] = useState({ date: '', time: '', capacity: '15', location: '' });
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'class' | 'session'; id: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreateClass = async () => {
    if (!newClass.name) return;
    await createClass({ ...newClass, is_active: true });
    setNewClass(EMPTY_CLASS);
    setNewClassOpen(false);
  };

  const handleCreateSession = async () => {
    const cls = classes.find((c) => c.id === scheduleFor);
    if (!cls || !newSession.date || !newSession.time) return;
    setError(null);
    const start = new Date(`${newSession.date}T${newSession.time}:00`);
    const end = new Date(start.getTime() + cls.duration_min * 60000);
    try {
      await createSession({
        class_id: cls.id,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        capacity: Number(newSession.capacity) || 15,
        location: newSession.location || null
      });
      setScheduleFor(null);
      setNewSession({ date: '', time: '', capacity: '15', location: '' });
    } catch {
      setError('No se pudo programar la clase.');
    }
  };

  const sessionsByClass = (classId: string) =>
    sessions.filter((s) => s.class_id === classId).sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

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
                    className="px-3 py-1.5 rounded bg-surface border border-outline-variant font-label text-label-sm text-on-surface hover:bg-surface-container-low"
                  >
                    Programar horario
                  </button>
                  <button
                    onClick={() => setDeleteTarget({ type: 'class', id: cls.id })}
                    className="p-2 rounded bg-surface border border-outline-variant text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-gutter-sm flex flex-wrap gap-gutter-sm">
                {sessionsByClass(cls.id).map((s) => (
                  <div key={s.id} className="flex items-center gap-2 bg-surface-container-low rounded px-2.5 py-1.5 font-body text-body-md text-on-surface">
                    <Clock className="w-3.5 h-3.5 text-on-surface-variant" />
                    {new Date(s.start_time).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    <span className="flex items-center gap-1 text-on-surface-variant">
                      <Users className="w-3.5 h-3.5" />
                      {s.booked_count ?? 0}/{s.capacity}
                    </span>
                    <button onClick={() => setDeleteTarget({ type: 'session', id: s.id })} className="text-on-surface-variant hover:text-error">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {sessionsByClass(cls.id).length === 0 && <p className="font-body text-body-md text-on-surface-variant">Sin horarios programados.</p>}
              </div>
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

      <Modal open={!!scheduleFor} onClose={() => setScheduleFor(null)} title="Programar horario">
        <div className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Fecha</span>
              <input
                type="date"
                value={newSession.date}
                onChange={(e) => setNewSession((p) => ({ ...p, date: e.target.value }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Hora</span>
              <input
                type="time"
                value={newSession.time}
                onChange={(e) => setNewSession((p) => ({ ...p, time: e.target.value }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Cupo</span>
              <input
                type="number"
                value={newSession.capacity}
                onChange={(e) => setNewSession((p) => ({ ...p, capacity: e.target.value }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Sala / Ubicación</span>
              <input
                value={newSession.location}
                onChange={(e) => setNewSession((p) => ({ ...p, location: e.target.value }))}
                className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>
          {error && <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-3 font-body text-body-md">{error}</div>}
          <button
            onClick={handleCreateSession}
            disabled={!newSession.date || !newSession.time}
            className="w-full py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
          >
            Programar
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget?.type === 'class' ? 'Eliminar clase' : 'Eliminar horario'}
        message={
          deleteTarget?.type === 'class'
            ? 'Se eliminará la clase y todos sus horarios programados. Esta acción no se puede deshacer.'
            : 'Se eliminará este horario y las reservas asociadas.'
        }
        danger
        confirmLabel="Eliminar"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.type === 'class') await deleteClass(deleteTarget.id);
          else await deleteSession(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

import React, { useMemo } from 'react';
import { Users, Banknote, Calendar, AlertTriangle } from 'lucide-react';
import { useMembers, latestMembership, dueStatus } from '../../hooks/useMembers';
import { useClassSessions } from '../../hooks/useClasses';
import { useOrders } from '../../hooks/useOrders';
import type { OwnerTab } from './OwnerShell';

export const OwnerDashboard: React.FC<{ onNavigate: (tab: OwnerTab) => void }> = ({ onNavigate }) => {
  const { members } = useMembers();
  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const todayEnd = useMemo(() => {
    const d = new Date(todayStart);
    d.setDate(d.getDate() + 1);
    return d;
  }, [todayStart]);
  const { sessions } = useClassSessions(todayStart, todayEnd);
  const { orders } = useOrders({ all: true });

  const activeMembers = members.filter((m) => dueStatus(latestMembership(m)) !== 'vencida' && dueStatus(latestMembership(m)) !== 'sin_plan').length;
  const pendingCount = members.filter((m) => dueStatus(latestMembership(m)) === 'vencida').length;
  const todayRevenue = orders
    .filter((o) => new Date(o.created_at) >= todayStart && o.status === 'paid')
    .reduce((sum, o) => sum + o.total, 0);

  const stats = [
    { label: 'Socios activos', value: activeMembers, icon: Users },
    { label: 'Cuotas vencidas', value: pendingCount, icon: AlertTriangle },
    { label: 'Clases hoy', value: sessions.length, icon: Calendar },
    { label: 'Cobrado hoy', value: `$ ${todayRevenue.toLocaleString('es-AR')}`, icon: Banknote }
  ];

  return (
    <div className="flex flex-col gap-gutter-lg">
      <h1 className="font-headline text-headline-lg text-on-surface">Resumen</h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col gap-1">
            <Icon className="w-5 h-5 text-primary" />
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">{value}</p>
            <p className="font-body text-body-md text-on-surface-variant">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 gap-gutter-md">
        <button
          onClick={() => onNavigate('socios')}
          className="bg-surface border border-outline-variant rounded-md p-gutter-lg text-left hover:border-primary transition-colors duration-120"
        >
          <Users className="w-5 h-5 text-primary mb-2" />
          <p className="font-title text-title-md text-on-surface">Socios y cobros</p>
          <p className="font-body text-body-md text-on-surface-variant mt-1">Dar de alta socios, cobrar o renovar cuotas mensuales.</p>
        </button>
        <button
          onClick={() => onNavigate('productos')}
          className="bg-surface border border-outline-variant rounded-md p-gutter-lg text-left hover:border-primary transition-colors duration-120"
        >
          <Banknote className="w-5 h-5 text-primary mb-2" />
          <p className="font-title text-title-md text-on-surface">Productos y facturación</p>
          <p className="font-body text-body-md text-on-surface-variant mt-1">Vender productos de mostrador y emitir el comprobante.</p>
        </button>
      </div>

      <div>
        <p className="font-label text-label-sm text-on-surface-variant mb-gutter-sm">Últimas ventas</p>
        <div className="flex flex-col gap-gutter-sm">
          {orders.slice(0, 5).map((o) => (
            <div key={o.id} className="bg-surface border border-outline-variant rounded-md p-gutter-md flex items-center justify-between">
              <div>
                <p className="font-title text-title-md text-on-surface">{o.profiles?.full_name || 'Consumidor final'}</p>
                <p className="font-body text-body-md text-on-surface-variant">
                  {new Date(o.created_at).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  {' · '}
                  {o.source === 'pos' ? 'Mostrador' : 'Tienda online'}
                </p>
              </div>
              <p className="font-mono text-mono-md text-on-surface tabular-nums">$ {o.total.toLocaleString('es-AR')}</p>
            </div>
          ))}
          {orders.length === 0 && <p className="font-body text-body-md text-on-surface-variant">Todavía no hay ventas registradas.</p>}
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { LayoutDashboard, Users, Package, Calendar, LogOut, Eye, Megaphone, Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { OwnerDashboard } from './OwnerDashboard';
import { SociosCobros } from './SociosCobros';
import { ProductosFacturacion } from './ProductosFacturacion';
import { Clases } from './Clases';
import { Comunidad } from './Comunidad';
import { Egresos } from './Egresos';

type OwnerTab = 'dashboard' | 'socios' | 'productos' | 'clases' | 'comunidad' | 'egresos';

const TABS: { id: OwnerTab; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Inicio', icon: LayoutDashboard },
  { id: 'socios', label: 'Socios y cobros', icon: Users },
  { id: 'productos', label: 'Productos y facturación', icon: Package },
  { id: 'clases', label: 'Clases', icon: Calendar },
  { id: 'comunidad', label: 'Comunidad', icon: Megaphone },
  { id: 'egresos', label: 'Egresos', icon: Wallet }
];

export const OwnerShell: React.FC<{ onPreviewClient: () => void }> = ({ onPreviewClient }) => {
  const { profile, logout } = useAuth();
  const [tab, setTab] = useState<OwnerTab>('dashboard');
  const initials = (profile?.full_name || profile?.email || '?').charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-surface border-b border-outline-variant sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-page-margin h-16 flex items-center justify-between gap-gutter-lg">
          <div className="flex items-center gap-gutter-lg min-w-0">
            <div className="flex items-center gap-gutter-sm shrink-0">
              <img src="/logo.png" alt="" className="w-9 h-9 rounded-full object-cover" />
              <span className="font-headline text-headline-md text-on-surface hidden sm:inline">Vidafit</span>
            </div>

            <nav aria-label="Navegación principal" className="flex items-center gap-gutter-xs overflow-x-auto">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-gutter-xs px-3 py-2 rounded font-label text-label-lg whitespace-nowrap transition-colors duration-120 ${
                    tab === id ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                  <span className="hidden md:inline">{label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-gutter-md shrink-0">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-sm">
                {initials}
              </div>
              <div className="hidden sm:block">
                <p className="font-label text-label-sm text-on-surface">{profile?.full_name || profile?.email}</p>
                <p className="font-body text-body-md text-on-surface-variant">Recepción</p>
              </div>
            </div>
            <button
              onClick={onPreviewClient}
              className="hidden sm:inline-flex items-center gap-gutter-xs px-3 py-2 rounded font-label text-label-lg text-on-surface-variant hover:bg-surface-container-low transition-colors duration-120"
            >
              <Eye className="w-[18px] h-[18px]" />
              Ver como socio
            </button>
            <button
              onClick={logout}
              aria-label="Cerrar sesión"
              className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container-low transition-colors duration-120"
            >
              <LogOut className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-page-margin py-gutter-lg">
        {tab === 'dashboard' && <OwnerDashboard onNavigate={setTab} />}
        {tab === 'socios' && <SociosCobros />}
        {tab === 'productos' && <ProductosFacturacion />}
        {tab === 'clases' && <Clases />}
        {tab === 'comunidad' && <Comunidad />}
        {tab === 'egresos' && <Egresos />}
      </main>
    </div>
  );
};

export type { OwnerTab };

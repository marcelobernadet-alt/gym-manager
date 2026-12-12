import React, { useState } from 'react';
import { Home, Calendar, ShoppingBag, User, Dumbbell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ClientHome } from './ClientHome';
import { ClassCalendar } from './ClassCalendar';
import { Store } from './Store';
import { ClientProfile } from './ClientProfile';

type ClientTab = 'home' | 'calendar' | 'store' | 'profile';

const TABS: { id: ClientTab; label: string; icon: React.ElementType }[] = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'calendar', label: 'Clases', icon: Calendar },
  { id: 'store', label: 'Tienda', icon: ShoppingBag },
  { id: 'profile', label: 'Perfil', icon: User }
];

export const ClientShell: React.FC = () => {
  const { profile } = useAuth();
  const [tab, setTab] = useState<ClientTab>('home');
  const gymName = import.meta.env.VITE_GYM_NAME || 'Vidafit';
  const initials = (profile?.full_name || profile?.email || '?').charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="bg-surface border-b border-outline-variant sticky top-0 z-20 px-gutter-md h-14 flex items-center justify-between max-w-md mx-auto">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center">
            <Dumbbell className="w-4 h-4 text-on-primary-container" />
          </div>
          <span className="font-headline text-headline-md text-on-surface">{gymName}</span>
        </div>
        <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-sm">{initials}</div>
      </header>

      <div className="max-w-md mx-auto px-gutter-md pt-gutter-md">
        {tab === 'home' && <ClientHome onNavigate={setTab} />}
        {tab === 'calendar' && <ClassCalendar />}
        {tab === 'store' && <Store />}
        {tab === 'profile' && <ClientProfile />}
      </div>

      <nav className="fixed bottom-0 left-0 right-0 bg-surface border-t border-outline-variant pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-md mx-auto grid grid-cols-4">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex flex-col items-center gap-1 py-3 font-label text-label-sm transition-colors duration-120 ${
                tab === id ? 'text-primary' : 'text-on-surface-variant'
              }`}
            >
              <Icon className="w-5 h-5" />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
};

export type { ClientTab };

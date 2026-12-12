import React, { useState } from 'react';
import { Dumbbell, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const GoogleIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
  </svg>
);

export const LoginScreen: React.FC = () => {
  const { loginWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gymName = import.meta.env.VITE_GYM_NAME || 'Vidafit';

  const handleClick = async () => {
    setLoading(true);
    setError(null);
    try {
      await loginWithGoogle();
    } catch (err) {
      console.error(err);
      setError('No se pudo iniciar sesión con Google. Intentá de nuevo.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background">
      <aside className="hidden lg:flex lg:col-span-5 bg-inverse-surface text-inverse-on-surface p-gutter-xl flex-col justify-between gap-gutter-xl">
        <div className="flex items-center gap-gutter-md">
          <div className="w-12 h-12 rounded-full bg-primary-container flex items-center justify-center shrink-0">
            <Dumbbell className="w-6 h-6 text-on-primary-container" />
          </div>
          <div>
            <p className="font-headline text-headline-md">{gymName}</p>
            <p className="font-body text-body-md text-surface-variant">Gestión de gimnasio</p>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-md max-w-md">
          <h1 className="font-headline text-display-lg">Reservá clases, seguí tu cuota y comprá en la tienda.</h1>
          <p className="font-body text-body-lg text-surface-variant">
            Si sos del staff, también entrás por aquí para administrar socios, cobros y productos del local.
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm pt-gutter-lg border-t border-outline">
          <ShieldCheck className="w-4 h-4 text-surface-variant" />
          <span className="font-label text-label-sm text-surface-variant">Autenticación segura con Google</span>
        </div>
      </aside>

      <main className="lg:col-span-7 flex items-center justify-center p-gutter-xl">
        <section className="w-full max-w-md bg-surface border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
          <header className="flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-headline-lg text-on-surface">Ingresá a {gymName}</h2>
            <p className="font-body text-body-md text-on-surface-variant">Usá tu cuenta de Google para entrar.</p>
          </header>

          {error && (
            <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-3 font-body text-body-md">{error}</div>
          )}

          <button
            onClick={handleClick}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors duration-120 disabled:opacity-60"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-outline-variant border-t-primary rounded-full animate-spin" />
            ) : (
              <GoogleIcon className="w-5 h-5" />
            )}
            <span>{loading ? 'Redirigiendo...' : 'Continuar con Google'}</span>
          </button>

          <footer className="pt-gutter-md border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-md text-on-surface-variant">OAuth 2.0</span>
            <Lock className="w-4 h-4 text-on-surface-variant" />
          </footer>
        </section>
      </main>
    </div>
  );
};

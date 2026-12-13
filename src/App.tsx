import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { LoginScreen } from './components/LoginScreen';
import { ClientShell } from './components/Client/ClientShell';
import { OwnerShell } from './components/Owner/OwnerShell';
import { FullScreenSpinner } from './components/ui/Spinner';

const App: React.FC = () => {
  const { session, profile, loading } = useAuth();
  const [previewClient, setPreviewClient] = useState(false);

  if (loading) return <FullScreenSpinner />;
  if (!session) return <LoginScreen />;
  if (!profile) return <FullScreenSpinner />;

  if (profile.role !== 'owner') return <ClientShell />;

  if (!previewClient) return <OwnerShell onPreviewClient={() => setPreviewClient(true)} />;

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-30 bg-inverse-surface text-inverse-on-surface px-page-margin py-2 flex items-center justify-between gap-gutter-md">
        <span className="font-label text-label-sm">Vista previa: así ve la app un socio</span>
        <button
          onClick={() => setPreviewClient(false)}
          className="inline-flex items-center gap-1.5 font-label text-label-sm underline underline-offset-2 hover:no-underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Volver a administrador
        </button>
      </div>
      <ClientShell />
    </div>
  );
};

export default App;

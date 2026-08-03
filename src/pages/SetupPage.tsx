import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, Loader2, Shield } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';

export function SetupPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error' | 'exists'>('idle');
  const [message, setMessage] = useState('');

  const runBootstrap = async () => {
    setStatus('loading');
    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bootstrap-admin`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus('error');
        setMessage(data?.error || `Erreur ${res.status}`);
        return;
      }
      if (data.reset) {
        setStatus('success');
        setMessage(data.message || 'Mot de passe réinitialisé.');
      } else if (data.already) {
        setStatus('exists');
        setMessage(data.message || 'Le super administrateur existe déjà.');
      } else {
        setStatus('success');
        setMessage(data.message || 'Super administrateur créé.');
      }
    } catch (e) {
      setStatus('error');
      setMessage((e as Error).message);
    }
  };

  useEffect(() => {
    runBootstrap();
  }, []);

  return (
    <div className="min-h-screen bg-ink-50 flex flex-col items-center justify-center p-6">
      <Logo size="lg" />
      <div className="mt-10 w-full max-w-md bg-white rounded-2xl border border-ink-200/70 card-shadow p-8 text-center">
        <div className="h-14 w-14 rounded-2xl bg-brand-50 flex items-center justify-center mx-auto mb-4">
          <Shield size={26} className="text-brand-600" />
        </div>
        <h1 className="font-display font-extrabold text-xl text-ink-900">Initialisation de la plateforme</h1>
        <p className="mt-2 text-sm text-ink-500">
          Création du compte super administrateur prédéfini.
        </p>

        <div className="mt-6">
          {status === 'loading' && (
            <div className="flex items-center justify-center gap-2 text-ink-500">
              <Loader2 size={20} className="animate-spin" />
              <span className="text-sm">Création en cours…</span>
            </div>
          )}
          {status === 'success' && (
            <div className="flex flex-col items-center gap-2 text-emerald-600">
              <CheckCircle2 size={24} />
              <span className="text-sm font-medium">Super administrateur créé avec succès.</span>
            </div>
          )}
          {status === 'exists' && (
            <div className="flex flex-col items-center gap-2 text-brand-600">
              <CheckCircle2 size={24} />
              <span className="text-sm font-medium">Le super administrateur existe déjà.</span>
            </div>
          )}
          {status === 'error' && (
            <div className="flex flex-col items-center gap-2 text-red-600">
              <AlertTriangle size={24} />
              <span className="text-sm font-medium">{message}</span>
            </div>
          )}
        </div>

        {message && status !== 'error' && (
          <p className="mt-4 text-xs text-ink-400">{message}</p>
        )}

        <div className="mt-6 flex flex-col gap-2">
          <Button className="w-full" onClick={() => navigate('/login')} disabled={status === 'loading'}>
            Se connecter
          </Button>
          <Button variant="ghost" size="sm" onClick={runBootstrap} disabled={status === 'loading'}>
            Relancer l'initialisation
          </Button>
        </div>
      </div>
      {user && (
        <p className="mt-6 text-xs text-ink-400">Vous êtes connecté — retour au <button className="text-brand-600 underline" onClick={() => navigate('/dashboard')}>tableau de bord</button></p>
      )}
    </div>
  );
}

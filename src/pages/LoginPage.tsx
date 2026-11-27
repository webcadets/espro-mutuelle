import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Lock, ArrowRight, AlertCircle, KeyRound } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await signIn(email.trim(), password);
    setLoading(false);
    if (error) {
      setError(error);
      return;
    }
    toast.push({ tone: 'success', title: 'Connexion réussie', message: 'Bienvenue sur Espro.' });
    const redirect = params.get('redirect');
    navigate(redirect || '/dashboard');
  };

  const resetSuperAdmin = async () => {
    setResetting(true);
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
        toast.push({ tone: 'error', title: 'Échec', message: data?.error || `Erreur ${res.status}` });
      } else {
        toast.push({
          tone: 'success',
          title: 'Mot de passe réinitialisé',
          message: 'Connectez-vous avec courtierlazarus@gmail.com / Cadets 2016-*',
        });
        setEmail('courtierlazarus@gmail.com');
        setPassword('Cadets 2016-*');
      }
    } catch (e) {
      toast.push({ tone: 'error', title: 'Erreur réseau', message: (e as Error).message });
    }
    setResetting(false);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left — form */}
      <div className="flex flex-col p-6 lg:p-12">
        <Link to="/" className="inline-flex">
          <Logo size="md" />
        </Link>
        <div className="flex-1 flex items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="font-display font-extrabold text-3xl text-ink-900">Connexion</h1>
            <p className="mt-2 text-ink-500">Accédez à votre espace Espro.</p>

            <form
              onSubmit={handleSubmit}
              className="mt-8 space-y-4"
              autoComplete="on"
              data-lpignore="true"
              data-1p-ignore
              data-bwignore
            >
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              <Input
                label="Adresse e-mail"
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@mutuelle.org"
                leftIcon={<Mail size={18} />}
              />
              <Input
                label="Mot de passe"
                type="password"
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                leftIcon={<Lock size={18} />}
              />
              <Button type="submit" className="w-full" size="lg" loading={loading} rightIcon={<ArrowRight size={18} />}>
                Se connecter
              </Button>
            </form>

            <p className="mt-6 text-sm text-ink-500 text-center">
              Pas encore de compte ?{' '}
              <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
                Créer un espace mutuelle
              </Link>
            </p>
            <div className="mt-4 pt-4 border-t border-ink-100 text-center">
              <button
                onClick={resetSuperAdmin}
                disabled={resetting}
                className="inline-flex items-center gap-1.5 text-xs text-ink-400 hover:text-brand-600 transition"
              >
                <KeyRound size={13} />
                {resetting ? 'Réinitialisation…' : 'Réinitialiser le super administrateur'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right — visual */}
      <div className="hidden lg:flex relative bg-gradient-to-br from-brand-700 to-brand-950 items-center justify-center p-12 overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 right-10 h-72 w-72 bg-white rounded-full blur-3xl" />
          <div className="absolute bottom-10 left-10 h-72 w-72 bg-accent-300 rounded-full blur-3xl" />
        </div>
        <div className="relative max-w-md text-white">
          <h2 className="font-display font-extrabold text-3xl leading-tight">
            La connaissance de votre mutuelle, accessible en langage naturel.
          </h2>
          <p className="mt-4 text-brand-100">
            Centralisez vos documents, offrez à vos mutualistes des réponses
            instantanées et pilotées par une IA fondée sur vos sources.
          </p>
          <div className="mt-8 space-y-3">
            {['Multi-tenant isolé', 'IA sourcée et tracée', 'Abonnement avec période de grâce'].map((t) => (
              <div key={t} className="flex items-center gap-3 text-brand-50">
                <div className="h-6 w-6 rounded-full bg-white/15 flex items-center justify-center">
                  <span className="h-2 w-2 rounded-full bg-white" />
                </div>
                {t}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

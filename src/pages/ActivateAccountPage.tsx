import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PageLoader } from '@/components/ui/Feedback';

const minimumPasswordLength = 8;

export function ActivateAccountPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (authLoading) return <PageLoader label="Vérification de votre session…" />;
  if (!user) return <Navigate to="/login" replace />;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (password.length < minimumPasswordLength) {
      setError(`Le mot de passe doit contenir au moins ${minimumPasswordLength} caractères.`);
      return;
    }

    if (password !== passwordConfirmation) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setPassword('');
      setPasswordConfirmation('');
      setSuccess(true);
      window.setTimeout(() => navigate('/app', { replace: true }), 800);
    } catch (unexpectedError) {
      console.error('account activation error', unexpectedError);
      setError("Une erreur inattendue est survenue lors de l'activation.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="flex flex-col p-6 lg:p-12">
        <div className="inline-flex">
          <Logo size="md" />
        </div>
        <div className="flex-1 flex items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="font-display font-extrabold text-3xl text-ink-900">Activez votre compte</h1>
            <p className="mt-2 text-ink-500">
              Bienvenue sur ESPRO. Définissez votre mot de passe pour finaliser l’activation de votre compte.
            </p>

            {success ? (
              <div className="mt-8 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                <span>Votre compte est activé.</span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-8 space-y-4" autoComplete="on">
                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
                <Input
                  label="Nouveau mot de passe"
                  type="password"
                  name="newPassword"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Min. 8 caractères"
                  leftIcon={<Lock size={18} />}
                  hint="8 caractères minimum"
                />
                <Input
                  label="Confirmer le mot de passe"
                  type="password"
                  name="passwordConfirmation"
                  autoComplete="new-password"
                  required
                  value={passwordConfirmation}
                  onChange={(event) => setPasswordConfirmation(event.target.value)}
                  placeholder="Répétez votre mot de passe"
                  leftIcon={<Lock size={18} />}
                />
                <Button type="submit" className="w-full" size="lg" loading={submitting}>
                  Activer mon compte
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>

      <div className="hidden lg:flex items-center justify-center bg-gradient-to-br from-brand-700 to-brand-950 p-12 text-white">
        <div className="max-w-md">
          <h2 className="font-display text-3xl font-extrabold leading-tight">Votre espace mutuelle est prêt.</h2>
          <p className="mt-4 text-brand-100">Activez votre compte pour accéder au tableau de bord, aux documents et à vos membres.</p>
        </div>
      </div>
    </div>
  );
}

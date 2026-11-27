import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, Lock } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PageLoader } from '@/components/ui/Feedback';
import type { Mutuelle } from '@/lib/types';

type PublicMutuelle = Pick<Mutuelle, 'id' | 'name'>;

export function MutualistResetPassword() {
  const { slug } = useParams();
  const { session, user, profile, loading: authLoading } = useAuth();
  const [mutuelle, setMutuelle] = useState<PublicMutuelle | null>(null);
  const [resolving, setResolving] = useState(true);
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    if (!slug) {
      setResolving(false);
      return () => { active = false; };
    }

    supabase.rpc('resolve_mutuelle_by_slug', { p_custom_link_slug: slug }).then(({ data }) => {
      if (!active) return;
      setMutuelle((data?.[0] as PublicMutuelle) ?? null);
      setResolving(false);
    });

    return () => { active = false; };
  }, [slug]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (newPassword !== confirmation) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    if (updateError) {
      setError('Le lien de réinitialisation est invalide ou expiré.');
      setSaving(false);
      return;
    }

    setSaving(false);
    setSaved(true);
  };

  if (authLoading || resolving) return <PageLoader label="Vérification du lien…" />;
  if (!mutuelle) return <Navigate to={`/m/${slug ?? ''}`} replace />;
  if (!session || !user || session.user.id !== user.id || !profile || profile.id !== user.id) {
    return <ResetError message="Le lien de réinitialisation est invalide ou expiré." />;
  }
  if (profile.role !== 'mutualist' || profile.mutuelle_id !== mutuelle.id) {
    return <ResetError message="Ce lien ne correspond pas à l'espace de cette mutuelle." />;
  }

  return (
    <div className="min-h-screen bg-ink-50 flex flex-col">
      <header className="h-16 glass border-b border-ink-200/70 flex items-center px-4 lg:px-8">
        <Link to="/"><Logo size="sm" /></Link>
      </header>
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-ink-200/70 card-shadow p-8 animate-fade-in">
          <div className="h-14 w-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-5">
            <Building2 size={26} className="text-brand-600" />
          </div>
          <h1 className="font-display font-extrabold text-2xl text-ink-900">Réinitialiser votre mot de passe</h1>
          <p className="mt-2 text-sm text-ink-500">Espace de {mutuelle.name}.</p>

          {saved ? (
            <div className="mt-7 space-y-4">
              <p className="text-sm text-emerald-700">Votre mot de passe a été modifié avec succès.</p>
              <Link to={`/m/${slug}`}>
                <Button className="w-full" size="lg" rightIcon={<ArrowRight size={18} />}>Retour à la connexion</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-7 space-y-4" autoComplete="on">
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              <Input
                label="Nouveau mot de passe"
                type="password"
                name="new-password"
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                leftIcon={<Lock size={18} />}
              />
              <Input
                label="Confirmer le nouveau mot de passe"
                type="password"
                name="new-password-confirmation"
                autoComplete="new-password"
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                leftIcon={<Lock size={18} />}
              />
              <Button type="submit" className="w-full" size="lg" loading={saving} rightIcon={<ArrowRight size={18} />}>
                Enregistrer mon nouveau mot de passe
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

function ResetError({ message }: { message: string }) {
  return (
    <div className="min-h-screen bg-ink-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-red-200 p-8 text-center">
        <AlertCircle size={28} className="text-red-600 mx-auto" />
        <h1 className="mt-4 font-display font-extrabold text-2xl text-ink-900">Réinitialisation impossible</h1>
        <p className="mt-2 text-sm text-ink-500">{message}</p>
      </div>
    </div>
  );
}

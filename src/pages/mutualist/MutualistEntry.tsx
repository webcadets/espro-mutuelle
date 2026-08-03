import { useEffect, useState } from 'react';
import { useParams, Navigate, useNavigate } from 'react-router-dom';
import { Building2, ArrowRight, MessageSquare, FileText, Bot } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/Feedback';
import { computeSubscriptionState } from '@/lib/subscription';
import type { Mutuelle, Subscription } from '@/lib/types';

/** Resolves /m/:slug — shows the mutuelle entry page or redirects to chat. */
export function MutualistEntry() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, profile, loading } = useAuth();
  const [mutuelle, setMutuelle] = useState<Mutuelle | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [resolving, setResolving] = useState(true);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      const { data: mu } = await supabase.from('mutuelles').select('*').eq('custom_link_slug', slug).maybeSingle();
      setMutuelle((mu as Mutuelle) ?? null);
      if (mu) {
        const { data: sub } = await supabase.from('subscriptions').select('*').eq('mutuelle_id', mu.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
        setSubscription((sub as Subscription) ?? null);
      }
      setResolving(false);
    })();
  }, [slug]);

  if (loading || resolving) return <PageLoader label="Chargement de l'espace…" />;
  console.log("Slug :", slug);
console.log("Mutuelle :", mutuelle);
  if (!mutuelle) return <Navigate to="/login" replace />;

  const subState = computeSubscriptionState(subscription);
  const link = `/m/${slug}/chat`;

  // If logged in and belongs to this mutuelle, go to the mutualist home
  if (user && profile && profile.mutuelle_id === mutuelle.id && !subState?.blocked) {
    return <Navigate to={`/m/${slug}/home`} replace />;
  }

  return (
    <div className="min-h-screen bg-ink-50 flex flex-col">
      <header className="h-16 glass border-b border-ink-200/70 flex items-center px-4 lg:px-8">
        <Logo size="sm" />
      </header>
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-ink-200/70 card-shadow p-8 text-center animate-fade-in">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center mx-auto mb-5">
            <Building2 size={30} className="text-white" />
          </div>
          <h1 className="font-display font-extrabold text-2xl text-ink-900">{mutuelle.name}</h1>
          {mutuelle.description && <p className="mt-2 text-sm text-ink-500">{mutuelle.description}</p>}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-brand-50">
              <Bot size={20} className="text-brand-600 mx-auto" />
              <p className="mt-1.5 text-xs font-medium text-brand-700">IA sourcée</p>
            </div>
            <div className="p-3 rounded-xl bg-ink-50">
              <FileText size={20} className="text-ink-500 mx-auto" />
              <p className="mt-1.5 text-xs font-medium text-ink-600">Documents</p>
            </div>
          </div>

          {subState?.blocked ? (
            <div className="mt-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              L'accès à cet espace est temporairement suspendu. Contactez votre mutuelle.
            </div>
          ) : (
            <div className="mt-6 space-y-2">
              <Button className="w-full" size="lg" rightIcon={<ArrowRight size={18} />} onClick={() => {  if (user) {navigate(link);} else {navigate(`/m/${slug}/chat`);}}}>
                <MessageSquare size={18} /> Poser une question
              </Button>
              {!user && (
                <p className="text-xs text-ink-400">Vous devrez créer un compte pour accéder à l'IA.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

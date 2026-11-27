import { useEffect, useState } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { supabase, STORAGE_BUCKET } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { PageLoader } from '@/components/ui/Feedback';
import { MutualistLogin } from './MutualistLogin';
import type { Mutuelle } from '@/lib/types';

type PublicMutuelle = Pick<Mutuelle, 'id' | 'name' | 'description' | 'logo_url' | 'primary_color' | 'secondary_color'>;

const ESPRO_FALLBACK_PRIMARY_COLOR = '#0d9488';
const ESPRO_FALLBACK_SECONDARY_COLOR = '#0f172a';
const hexColorPattern = /^#[0-9a-f]{6}$/i;

function sanitizeHexColor(value: string | null | undefined, fallback: string) {
  return value && hexColorPattern.test(value) ? value : fallback;
}

/** Resolves /m/:slug — shows the mutuelle entry page or redirects to chat. */
export function MutualistEntry() {
  const { slug } = useParams();
  const { user, profile, loading } = useAuth();
  const [mutuelle, setMutuelle] = useState<PublicMutuelle | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [resolving, setResolving] = useState(true);

  useEffect(() => {
    let active = true;

    if (!slug) {
      setMutuelle(null);
      setResolving(false);
      return () => { active = false; };
    }

    supabase.rpc('resolve_mutuelle_by_slug', { p_custom_link_slug: slug }).then(async ({ data, error }) => {
      if (!active) return;
      if (error) console.error('mutuelle resolution error', error);
      const resolved = (data?.[0] as PublicMutuelle) ?? null;

      if (resolved?.logo_url) {
        const { data: signedUrlData, error: signedUrlError } = await supabase.storage
          .from(STORAGE_BUCKET)
          .createSignedUrl(resolved.logo_url, 300);
        if (!active) return;
        if (signedUrlError) console.error('mutuelle logo signed url error', signedUrlError);
        setLogoUrl(signedUrlData?.signedUrl ?? null);
      } else {
        setLogoUrl(null);
      }

      setMutuelle(resolved);
      setResolving(false);
    });

    return () => { active = false; };
  }, [slug]);

  if (loading || resolving) return <PageLoader label="Chargement de l'espace…" />;
  if (!mutuelle) return <NotFound />;

  if (user && profile && profile.role === 'mutualist' && profile.mutuelle_id === mutuelle.id && profile.is_active) {
    return <Navigate to={`/m/${slug}/home`} replace />;
  }

  if (user) {
    if (profile?.role === 'mutualist' && profile.mutuelle_id === mutuelle.id && !profile.is_active) {
      return <AccessDenied message="Votre accès à cette mutuelle a été désactivé. Veuillez contacter l'administrateur." />;
    }
    return <AccessDenied />;
  }

  return (
    <MutualistLogin
      mutuelleName={mutuelle.name}
      slug={slug ?? ''}
      logoUrl={logoUrl}
      primaryColor={sanitizeHexColor(mutuelle.primary_color, ESPRO_FALLBACK_PRIMARY_COLOR)}
      secondaryColor={sanitizeHexColor(mutuelle.secondary_color, ESPRO_FALLBACK_SECONDARY_COLOR)}
    />
  );
}

function NotFound() {
  return (
    <div className="min-h-screen bg-ink-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-ink-200/70 p-8 text-center">
        <Building2 size={28} className="text-ink-400 mx-auto" />
        <h1 className="mt-4 font-display font-extrabold text-2xl text-ink-900">Mutuelle introuvable</h1>
        <p className="mt-2 text-sm text-ink-500">Ce lien personnalisé n'est pas valide.</p>
      </div>
    </div>
  );
}

function AccessDenied({ message = "Ce compte n'est pas un mutualiste de cette mutuelle." }: { message?: string }) {
  return (
    <div className="min-h-screen bg-ink-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-red-200 p-8 text-center">
        <Building2 size={28} className="text-red-600 mx-auto" />
        <h1 className="mt-4 font-display font-extrabold text-2xl text-ink-900">Accès refusé</h1>
        <p className="mt-2 text-sm text-ink-500">{message}</p>
      </div>
    </div>
  );
}

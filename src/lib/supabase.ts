import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

type AuthCallbackType = 'invite' | null;

function getAuthCallbackType(): AuthCallbackType {
  if (typeof window === 'undefined') return null;

  const type = new URLSearchParams(window.location.hash.slice(1)).get('type');
  return type === 'invite' ? 'invite' : null;
}

export let authCallbackType = getAuthCallbackType();

export function clearAuthCallbackHash() {
  if (typeof window === 'undefined') return;

  if (window.location.hash) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }

  authCallbackType = null;
}

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Variables Supabase manquantes. Créez un fichier .env avec VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY (Dashboard → Settings → API).',
  );
}

if (import.meta.env.DEV) {
  const looksLikeJwt = supabaseAnonKey.startsWith('eyJ');
  const looksLikePublishable = supabaseAnonKey.startsWith('sb_publishable_');
  if (!looksLikeJwt && !looksLikePublishable) {
    console.warn(
      '[Espro] VITE_SUPABASE_ANON_KEY semble invalide. Copiez la clé « anon / publishable » depuis le dashboard Supabase.',
    );
  }
  if (!supabaseUrl.includes('supabase.co') && !supabaseUrl.includes('supabase.in')) {
    console.warn('[Espro] VITE_SUPABASE_URL ne ressemble pas à une URL Supabase.');
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const STORAGE_BUCKET = 'mutuelle-docs';

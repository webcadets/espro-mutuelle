import { useEffect, useState, useCallback } from 'react';
import { supabase, STORAGE_BUCKET } from './supabase';
import { useAuth } from './auth';
import type { Mutuelle, Subscription } from './types';
import { computeSubscriptionState, type SubscriptionRuntime } from './subscription';

interface MutuelleContext {
  mutuelle: Mutuelle | null;
  subscription: Subscription | null;
  subState: SubscriptionRuntime | null;
  logoUrl: string | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

export function useMutuelleContext(): MutuelleContext {
  const { profile } = useAuth();
  const [mutuelle, setMutuelle] = useState<Mutuelle | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!profile?.mutuelle_id) {
      setMutuelle(null);
      setSubscription(null);
      setLogoUrl(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const [mutRes, subRes] = await Promise.all([
      supabase.from('mutuelles').select('*').eq('id', profile.mutuelle_id).maybeSingle(),
      supabase
        .from('subscriptions')
        .select('*')
        .eq('mutuelle_id', profile.mutuelle_id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    const nextMutuelle = (mutRes.data as Mutuelle) ?? null;
    setMutuelle(nextMutuelle);
    setSubscription((subRes.data as Subscription) ?? null);

    if (nextMutuelle?.logo_url) {
      const { data: signedUrlData, error: signedUrlError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .createSignedUrl(nextMutuelle.logo_url, 300);
      if (signedUrlError) console.error('mutuelle logo signed url error', signedUrlError);
      setLogoUrl(signedUrlData?.signedUrl ?? null);
    } else {
      setLogoUrl(null);
    }
    setLoading(false);
  }, [profile?.mutuelle_id]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    mutuelle,
    subscription,
    subState: computeSubscriptionState(subscription),
    logoUrl,
    loading,
    refresh: load,
  };
}

import { useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';
import type { Mutuelle, Subscription } from './types';
import { computeSubscriptionState, type SubscriptionRuntime } from './subscription';

interface MutuelleContext {
  mutuelle: Mutuelle | null;
  subscription: Subscription | null;
  subState: SubscriptionRuntime | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

export function useMutuelleContext(): MutuelleContext {
  const { profile } = useAuth();
  const [mutuelle, setMutuelle] = useState<Mutuelle | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!profile?.mutuelle_id) {
      setMutuelle(null);
      setSubscription(null);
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
    setMutuelle((mutRes.data as Mutuelle) ?? null);
    setSubscription((subRes.data as Subscription) ?? null);
    setLoading(false);
  }, [profile?.mutuelle_id]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    mutuelle,
    subscription,
    subState: computeSubscriptionState(subscription),
    loading,
    refresh: load,
  };
}

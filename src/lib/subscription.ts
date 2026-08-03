import type { Subscription, SubscriptionStatus } from './types';
import { MONTHLY_GRACE_DAYS, TRIAL_DAYS } from './types';

export interface SubscriptionRuntime {
  status: SubscriptionStatus;
  label: string;
  daysLeft: number | null;       // days until current period / trial / grace ends
  inTrial: boolean;
  inGrace: boolean;
  blocked: boolean;              // access should be blocked
  periodEnd: Date | null;
  graceEnd: Date | null;
  trialEnd: Date | null;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
}

const LABELS: Record<SubscriptionStatus, string> = {
  trial: 'Période d’essai',
  active: 'Actif',
  grace: 'En grâce (5 jours)',
  expired: 'Expiré',
  suspended: 'Suspendu',
  cancelled: 'Annulé',
};

const TONES: Record<SubscriptionStatus, SubscriptionRuntime['tone']> = {
  trial: 'warning',
  active: 'success',
  grace: 'warning',
  expired: 'danger',
  suspended: 'danger',
  cancelled: 'neutral',
};

export function daysBetween(from: Date, to: Date): number {
  return Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Compute the runtime state of a subscription based on its stored fields and the
 * current clock. Recomputes the effective status (trial / active / grace /
 * expired / suspended) so the UI reflects reality even if a cron hasn't run.
 */
export function computeSubscriptionState(sub: Subscription | null): SubscriptionRuntime | null {
  if (!sub) return null;
  const now = new Date();

  const trialEnd = sub.trial_ends_at ? new Date(sub.trial_ends_at) : null;
  const periodEnd = sub.current_period_end ? new Date(sub.current_period_end) : null;
  const graceEnd = sub.grace_ends_at ? new Date(sub.grace_ends_at) : null;

  let effective: SubscriptionStatus = sub.status;

  if (sub.status === 'cancelled') {
    effective = 'cancelled';
  } else if (trialEnd && now < trialEnd) {
    effective = 'trial';
  } else if (trialEnd && now >= trialEnd && sub.status === 'trial' && !periodEnd) {
    // trial ended, never paid -> expired (no grace for trial)
    effective = 'expired';
  } else if (periodEnd && now < periodEnd) {
    effective = 'active';
  } else if (periodEnd && now >= periodEnd) {
    // period ended — monthly gets grace, annual could too but spec keeps grace for monthly
    if (sub.plan === 'monthly') {
      const grace = graceEnd ?? new Date(periodEnd.getTime() + MONTHLY_GRACE_DAYS * 24 * 60 * 60 * 1000);
      if (now < grace) effective = 'grace';
      else effective = 'suspended';
    } else {
      effective = 'suspended';
    }
  }

  const inTrial = effective === 'trial';
  const inGrace = effective === 'grace';
  const blocked = effective === 'expired' || effective === 'suspended';

  let daysLeft: number | null = null;
  if (inTrial && trialEnd) daysLeft = daysBetween(now, trialEnd);
  else if (effective === 'active' && periodEnd) daysLeft = daysBetween(now, periodEnd);
  else if (inGrace) {
    const g = graceEnd ?? (periodEnd ? new Date(periodEnd.getTime() + MONTHLY_GRACE_DAYS * 24 * 60 * 60 * 1000) : null);
    if (g) daysLeft = daysBetween(now, g);
  }

  return {
    status: effective,
    label: LABELS[effective],
    daysLeft,
    inTrial,
    inGrace,
    blocked,
    periodEnd,
    graceEnd: graceEnd,
    trialEnd,
    tone: TONES[effective],
  };
}

export function trialEndDate(from: Date = new Date()): Date {
  return new Date(from.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
}

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

export function formatFCFA(amount: number | null | undefined): string {
  if (amount == null) return '—';
  return new Intl.NumberFormat('fr-FR').format(amount) + ' FCFA';
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

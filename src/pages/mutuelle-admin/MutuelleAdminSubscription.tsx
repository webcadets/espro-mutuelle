import { useEffect, useState } from 'react';
import { CreditCard, CheckCircle2, Calendar, Clock, RefreshCw, AlertTriangle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useMutuelleContext } from '@/lib/useMutuelleContext';
import { PageHeader } from '@/components/ui/StatCard';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { formatFCFA, formatDate, computeSubscriptionState } from '@/lib/subscription';
import { PLAN_PRICING, TRIAL_DAYS, MONTHLY_GRACE_DAYS, type Payment, type SubscriptionPlan } from '@/lib/types';

export function MutuelleAdminSubscription() {
  const { profile } = useAuth();
  const toast = useToast();
  const { mutuelle, subscription, subState, refresh } = useMutuelleContext();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [switching, setSwitching] = useState(false);

  const mutuelleId = profile?.mutuelle_id;

  useEffect(() => {
    if (!mutuelleId) return;
    supabase.from('payments').select('*').eq('mutuelle_id', mutuelleId).order('created_at', { ascending: false }).then(({ data }) => setPayments((data as Payment[]) ?? []));
  }, [mutuelleId]);

  const switchPlan = async (plan: SubscriptionPlan) => {
    if (!subscription || !mutuelleId) return;
    if (!confirm(`Passer au plan ${plan === 'annual' ? 'annuel' : 'mensuel'} (${formatFCFA(PLAN_PRICING[plan].amount)}) ? Un administrateur de la plateforme devra valider le paiement.`)) return;
    setSwitching(true);
    const { error } = await supabase.from('subscriptions').update({ plan, amount: PLAN_PRICING[plan].amount }).eq('id', subscription.id);
    if (error) toast.push({ tone: 'error', title: 'Erreur', message: error.message });
    else toast.push({ tone: 'success', title: 'Plan mis à jour', message: 'En attente de validation du paiement.' });
    setSwitching(false);
    refresh();
  };

  const requestReactivation = async () => {
    toast.push({ tone: 'info', title: 'Réactivation', message: 'Contactez la plateforme ou validez un paiement pour réactiver l’accès.' });
  };

  if (!subscription || !subState) {
    return (
      <div>
        <PageHeader title="Abonnement" />
        <Card><CardBody><p className="text-sm text-ink-500 text-center py-8">Aucun abonnement actif. Contactez la plateforme.</p></CardBody></Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Abonnement" description="Gérez votre plan et suivez vos paiements." />

      {/* Status hero */}
      <Card className={`mb-6 p-6 ${subState.tone === 'danger' ? 'border-red-200' : subState.tone === 'warning' ? 'border-amber-200' : 'border-emerald-200'}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={`h-14 w-14 rounded-2xl flex items-center justify-center ${subState.tone === 'danger' ? 'bg-red-100 text-red-600' : subState.tone === 'warning' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
              <CreditCard size={26} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-extrabold text-xl text-ink-900">Plan {subscription.plan === 'annual' ? 'annuel' : 'mensuel'}</h2>
                <Badge tone={subState.tone === 'success' ? 'success' : subState.tone === 'warning' ? 'warning' : subState.tone === 'danger' ? 'danger' : 'neutral'} dot>{subState.label}</Badge>
              </div>
              <p className="text-sm text-ink-500 mt-1">{formatFCFA(subscription.amount)} · {subscription.currency}</p>
            </div>
          </div>
          {subState.blocked && (
            <Button leftIcon={<RefreshCw size={16} />} onClick={requestReactivation}>Demander la réactivation</Button>
          )}
        </div>

        {/* Timeline */}
        <div className="mt-6 grid sm:grid-cols-3 gap-3">
          <TimelineItem icon={<Calendar size={16} />} label="Démarré le" value={formatDate(subscription.started_at)} />
          {subState.inTrial && <TimelineItem icon={<Clock size={16} />} label="Fin de l'essai" value={formatDate(subscription.trial_ends_at)} highlight={subState.tone === 'warning'} />}
          {!subState.inTrial && <TimelineItem icon={<Calendar size={16} />} label="Fin de période" value={formatDate(subscription.current_period_end)} highlight={!!subState.daysLeft && subState.daysLeft <= 7} />}
          {subState.inGrace && <TimelineItem icon={<AlertTriangle size={16} />} label="Fin de la grâce (5 j)" value={formatDate(subState.graceEnd?.toISOString() ?? null)} highlight />}
        </div>

        {subState.inTrial && (
          <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
            Il vous reste <strong>{subState.daysLeft} jour(s)</strong> d'essai. Choisissez un plan ci-dessous pour continuer après l'essai.
          </div>
        )}
        {subState.inGrace && (
          <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
            Période de grâce active — il vous reste <strong>{subState.daysLeft} jour(s)</strong> avant la suspension. Un paiement valide réactivera immédiatement l'accès.
          </div>
        )}
        {subState.blocked && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
            Accès suspendu. Vos mutualistes ne peuvent plus interroger l'IA. Un paiement valide réactivera immédiatement l'accès.
          </div>
        )}
      </Card>

      {/* Plans */}
      <div className="grid md:grid-cols-2 gap-4 mb-6">
        {(['monthly', 'annual'] as SubscriptionPlan[]).map((plan) => {
          const isCurrent = subscription.plan === plan;
          return (
            <Card key={plan} className={`p-6 ${isCurrent ? 'border-2 border-brand-500' : ''}`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-ink-500">{plan === 'annual' ? 'Annuel' : 'Mensuel'}</p>
                  <p className="mt-1 font-display font-extrabold text-2xl text-ink-900">{PLAN_PRICING[plan].label}</p>
                </div>
                {isCurrent && <Badge tone="brand" dot>Plan actuel</Badge>}
              </div>
              <ul className="mt-4 space-y-2 text-sm text-ink-600">
                <li className="flex gap-2"><CheckCircle2 size={16} className="text-brand-600 shrink-0" /> Essai {TRIAL_DAYS} jours inclus</li>
                {plan === 'monthly' && <li className="flex gap-2"><CheckCircle2 size={16} className="text-brand-600 shrink-0" /> Période de grâce {MONTHLY_GRACE_DAYS} jours</li>}
                {plan === 'annual' && <li className="flex gap-2"><CheckCircle2 size={16} className="text-brand-600 shrink-0" /> 2 mois offerts vs mensuel</li>}
                <li className="flex gap-2"><CheckCircle2 size={16} className="text-brand-600 shrink-0" /> Tous les modules inclus</li>
              </ul>
              <Button className="w-full mt-5" variant={isCurrent ? 'outline' : 'primary'} disabled={isCurrent || switching} loading={switching} onClick={() => switchPlan(plan)}>
                {isCurrent ? 'Plan actuel' : 'Choisir ce plan'}
              </Button>
            </Card>
          );
        })}
      </div>

      {/* Payments */}
      <Card>
        <CardHeader title="Historique des paiements" subtitle={`${payments.length} paiement(s)`} />
        <CardBody className="p-0">
          {payments.length === 0 ? (
            <p className="p-6 text-sm text-ink-400 text-center">Aucun paiement enregistré pour l'instant.</p>
          ) : (
            <div className="divide-y divide-ink-100">
              {payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div className={`h-9 w-9 rounded-lg flex items-center justify-center ${p.status === 'validated' ? 'bg-emerald-50 text-emerald-600' : p.status === 'failed' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}>
                      <CheckCircle2 size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-ink-900">{formatFCFA(p.amount)}</p>
                      <p className="text-xs text-ink-400">{p.method ?? '—'} · {formatDate(p.paid_at || p.created_at)}</p>
                    </div>
                  </div>
                  <Badge tone={p.status === 'validated' ? 'success' : p.status === 'failed' ? 'danger' : 'warning'} dot>{p.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function TimelineItem({ icon, label, value, highlight }: { icon: React.ReactNode; label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`p-3 rounded-xl ${highlight ? 'bg-amber-50 border border-amber-200' : 'bg-ink-50'}`}>
      <div className="flex items-center gap-1.5 text-xs text-ink-500">{icon} {label}</div>
      <p className="mt-1 text-sm font-semibold text-ink-900">{value}</p>
    </div>
  );
}

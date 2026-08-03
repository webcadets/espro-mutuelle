import { useEffect, useState, useCallback } from 'react';
import { CreditCard, CheckCircle2, XCircle, Clock, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, PageLoader } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { formatFCFA, formatDate, computeSubscriptionState } from '@/lib/subscription';
import type { Subscription, Payment, Mutuelle, PaymentMethod } from '@/lib/types';

interface Row {
  sub: Subscription;
  mutuelle: Mutuelle;
  payments: Payment[];
}

export function SuperAdminSubscriptions() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [validateOpen, setValidateOpen] = useState<Row | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('mobile_money');
  const [amount, setAmount] = useState(25000);
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [subsRes, mutRes, payRes] = await Promise.all([
      supabase.from('subscriptions').select('*').order('created_at', { ascending: false }),
      supabase.from('mutuelles').select('id, name, slug'),
      supabase.from('payments').select('*').order('created_at', { ascending: false }),
    ]);
    const subs = (subsRes.data as Subscription[]) ?? [];
    const mutuelles = (mutRes.data as Pick<Mutuelle, 'id' | 'name' | 'slug'>[]) ?? [];
    const payments = (payRes.data as Payment[]) ?? [];
    const composed: Row[] = subs.map((sub) => ({
      sub,
      mutuelle: mutuelles.find((m) => m.id === sub.mutuelle_id) as Mutuelle,
      payments: payments.filter((p) => p.subscription_id === sub.id),
    }));
    setRows(composed);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = rows.filter((r) => {
    const matchesQuery = r.mutuelle?.name?.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === 'all' || r.sub.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const openValidate = (row: Row) => {
    setValidateOpen(row);
    setMethod('mobile_money');
    setAmount(row.sub.amount ?? (row.sub.plan === 'annual' ? 250000 : 25000));
    setReference('');
  };

  const confirmPayment = async () => {
    if (!validateOpen) return;
    setSaving(true);
    const sub = validateOpen.sub;
    const now = new Date();
    const periodStart = now;
    const periodEnd = new Date(now);
    if (sub.plan === 'monthly') periodEnd.setMonth(periodEnd.getMonth() + 1);
    else periodEnd.setFullYear(periodEnd.getFullYear() + 1);

    // Insert payment
    const { error: payErr } = await supabase.from('payments').insert({
      subscription_id: sub.id,
      mutuelle_id: sub.mutuelle_id,
      amount,
      currency: sub.currency,
      method,
      status: 'validated',
      reference: reference || null,
      paid_at: now.toISOString(),
    });
    if (payErr) {
      toast.push({ tone: 'error', title: 'Erreur', message: payErr.message });
      setSaving(false);
      return;
    }

    // Activate subscription + mutuelle
    await supabase.from('subscriptions').update({
      status: 'active',
      current_period_start: periodStart.toISOString(),
      current_period_end: periodEnd.toISOString(),
      trial_ends_at: null,
      grace_ends_at: null,
      amount,
    }).eq('id', sub.id);

    await supabase.from('mutuelles').update({ status: 'active' }).eq('id', sub.mutuelle_id);

    toast.push({ tone: 'success', title: 'Paiement validé', message: 'Abonnement activé et accès restaurés.' });
    setSaving(false);
    setValidateOpen(null);
    load();
  };

  if (loading) return <PageLoader label="Chargement des abonnements…" />;

  return (
    <div>
      <PageHeader title="Abonnements & paiements" description="Validez les paiements manuels et suivez les abonnements." />

      <Card className="mb-4 p-4 grid sm:grid-cols-2 gap-3">
        <Input leftIcon={<Search size={18} />} placeholder="Rechercher une mutuelle…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">Tous les statuts</option>
          <option value="trial">Essai</option>
          <option value="active">Actif</option>
          <option value="grace">En grâce</option>
          <option value="suspended">Suspendu</option>
          <option value="expired">Expiré</option>
        </Select>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<CreditCard size={24} />} title="Aucun abonnement" description="Les abonnements apparaîtront ici." />
        ) : (
          <div className="divide-y divide-ink-100">
            {filtered.map((row) => {
              const state = computeSubscriptionState(row.sub);
              return (
                <div key={row.sub.id} className="p-4 hover:bg-ink-50/50">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink-900 truncate">{row.mutuelle?.name ?? 'Mutuelle'}</p>
                      <p className="text-xs text-ink-400">
                        {row.sub.plan === 'annual' ? 'Annuel' : 'Mensuel'} · {formatFCFA(row.sub.amount)} · Depuis {formatDate(row.sub.started_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge tone={state?.tone === 'success' ? 'success' : state?.tone === 'warning' ? 'warning' : state?.tone === 'danger' ? 'danger' : 'neutral'} dot>
                        {state?.label ?? row.sub.status}
                      </Badge>
                      {state?.daysLeft != null && (
                        <span className="text-xs text-ink-400 hidden sm:inline">{state.daysLeft} j restants</span>
                      )}
                      <Button size="sm" variant="subtle" leftIcon={<CheckCircle2 size={16} />} onClick={() => openValidate(row)}>
                        Valider paiement
                      </Button>
                    </div>
                  </div>
                  {row.payments.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-ink-100 space-y-1.5">
                      {row.payments.slice(0, 3).map((p) => (
                        <div key={p.id} className="flex items-center justify-between text-xs">
                          <span className="text-ink-500 flex items-center gap-1.5">
                            {p.status === 'validated' ? <CheckCircle2 size={12} className="text-emerald-500" /> : p.status === 'failed' ? <XCircle size={12} className="text-red-500" /> : <Clock size={12} className="text-amber-500" />}
                            {p.method ?? '—'} · {formatDate(p.paid_at || p.created_at)}
                          </span>
                          <span className="font-medium text-ink-700">{formatFCFA(p.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Modal
        open={!!validateOpen}
        onClose={() => setValidateOpen(null)}
        title="Valider un paiement"
        description={validateOpen?.mutuelle?.name}
        footer={
          <>
            <Button variant="ghost" onClick={() => setValidateOpen(null)}>Annuler</Button>
            <Button loading={saving} leftIcon={<CheckCircle2 size={18} />} onClick={confirmPayment}>Valider & activer</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Montant (FCFA)" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
          <Select label="Moyen de paiement" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            <option value="mobile_money">Mobile Money</option>
            <option value="card">Carte bancaire</option>
            <option value="bank_transfer">Virement</option>
            <option value="manual">Manuel</option>
          </Select>
          <Input label="Référence (optionnel)" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="N° transaction" />
          <p className="text-xs text-ink-400">La validation active l'abonnement, fixe la nouvelle période et réactive l'accès.</p>
        </div>
      </Modal>
    </div>
  );
}

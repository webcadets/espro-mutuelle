export type UserRole = 'super_admin' | 'mutuelle_admin' | 'support_agent' | 'mutualist' | 'reader';

export type MutuelleStatus = 'active' | 'suspended' | 'trial' | 'grace' | 'expired';

export type SubscriptionStatus = 'trial' | 'active' | 'grace' | 'expired' | 'suspended' | 'cancelled';

export type SubscriptionPlan = 'monthly' | 'annual';

export type PaymentMethod = 'mobile_money' | 'card' | 'bank_transfer' | 'manual';

export type PaymentStatus = 'pending' | 'validated' | 'failed' | 'refunded';

export type DocumentStatus = 'draft' | 'published' | 'archived';

export interface Mutuelle {
  id: string;
  name: string;
  slug: string;
  custom_link_slug: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  contact_email: string | null;
  contact_phone: string | null;
  description: string | null;
  status: MutuelleStatus;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  mutuelle_id: string | null;
  role: UserRole;
  full_name: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  email?: string;
}

export interface DocumentCategory {
  id: string;
  mutuelle_id: string | null;
  parent_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  icon: string;
  color: string;
  order_index: number;
  is_system: boolean;
  is_locked: boolean;
  is_visible: boolean;
  is_active: boolean;
  is_pinned: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  /** Computed client-side */
  document_count?: number;
  total_size?: number;
  children_count?: number;
  display_name?: string;
}

export interface DocumentCategoryPreference {
  id: string;
  mutuelle_id: string;
  category_id: string;
  is_hidden: boolean;
  name_override: string | null;
  created_at: string;
  updated_at: string;
}

/** @deprecated Use DocumentCategory */
export type Category = DocumentCategory;

export interface DocumentItem {
  id: string;
  mutuelle_id: string;
  category_id: string | null;
  title: string;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  status: DocumentStatus;
  version: number;
  tags: string[];
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
  category?: Category | null;
  ingestion_status?: "pending" | "processing" | "completed" | "failed" | "skipped";
  ingestion_error?: string | null;
  indexed_at?: string | null;
}

export interface Conversation {
  id: string;
  mutuelle_id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface MessageSource {
  document_id: string;
  document_title: string;
  excerpt: string;
  source_number?: number;
  chunk_index?: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  mutuelle_id: string;
  role: 'user' | 'assistant';
  content: string;
  sources: MessageSource[] | null;
  created_at: string;
}

export interface Subscription {
  id: string;
  mutuelle_id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  started_at: string;
  trial_ends_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  grace_ends_at: string | null;
  auto_renew: boolean;
  amount: number | null;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  subscription_id: string;
  mutuelle_id: string;
  amount: number;
  currency: string;
  method: PaymentMethod | null;
  status: PaymentStatus;
  reference: string | null;
  paid_at: string | null;
  validated_by: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  mutuelle_id: string | null;
  actor_id: string | null;
  action: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface Notification {
  id: string;
  mutuelle_id: string | null;
  user_id: string | null;
  type: string;
  channel: 'email' | 'sms' | 'in_app';
  subject: string | null;
  body: string | null;
  status: 'queued' | 'sent' | 'failed';
  scheduled_for: string | null;
  created_at: string;
}

// Pricing in XOF (FCFA)
export const PLAN_PRICING: Record<SubscriptionPlan, { amount: number; label: string }> = {
  monthly: { amount: 25000, label: '25 000 FCFA / mois' },
  annual: { amount: 250000, label: '250 000 FCFA / an' },
};

export const TRIAL_DAYS = 7;
export const MONTHLY_GRACE_DAYS = 5;

export function subscriptionLabel(status: SubscriptionStatus): string {
  const map: Record<SubscriptionStatus, string> = {
    trial: 'Essai',
    active: 'Actif',
    grace: 'En grâce',
    expired: 'Expiré',
    suspended: 'Suspendu',
    cancelled: 'Annulé',
  };
  return map[status] ?? status;
}

export function roleLabel(role: UserRole): string {
  const map: Record<UserRole, string> = {
    super_admin: 'Super administrateur',
    mutuelle_admin: 'Administrateur mutuelle',
    support_agent: 'Agent support',
    mutualist: 'Mutualiste',
    reader: 'Lecteur',
  };
  return map[role] ?? role;
}

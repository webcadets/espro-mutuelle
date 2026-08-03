/*
# Espro SaaS Platform - Core Schema (Multi-tenant) - fix typo

Re-applies the full schema. Previous run failed on a syntax error in the
notifications delete policy (`public public.notifications`). This run corrects
that and is otherwise idempotent (uses IF NOT EXISTS / drop-if-exists).
*/

create extension if not exists "pgcrypto";

-- ============== MUTUELLES (TENANTS) ==============
create table if not exists public.mutuelles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  custom_link_slug text unique not null,
  logo_url text,
  contact_email text,
  contact_phone text,
  description text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============== PROFILES ==============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  mutuelle_id uuid references public.mutuelles(id) on delete set null,
  role text not null default 'mutualist',
  full_name text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============== CATEGORIES ==============
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  mutuelle_id uuid not null references public.mutuelles(id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

-- ============== DOCUMENTS ==============
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  mutuelle_id uuid not null references public.mutuelles(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  title text not null,
  file_path text not null,
  file_type text,
  file_size bigint,
  status text not null default 'published',
  version int not null default 1,
  tags text[] default '{}',
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============== CONVERSATIONS ==============
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  mutuelle_id uuid not null references public.mutuelles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'Nouvelle conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============== MESSAGES ==============
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  mutuelle_id uuid not null references public.mutuelles(id) on delete cascade,
  role text not null,
  content text not null,
  sources jsonb,
  created_at timestamptz not null default now()
);

-- ============== SUBSCRIPTIONS ==============
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  mutuelle_id uuid not null references public.mutuelles(id) on delete cascade,
  plan text not null,
  status text not null default 'trial',
  started_at timestamptz not null default now(),
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  grace_ends_at timestamptz,
  auto_renew boolean not null default true,
  amount numeric(12,2),
  currency text not null default 'XOF',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============== PAYMENTS ==============
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  mutuelle_id uuid not null references public.mutuelles(id) on delete cascade,
  amount numeric(12,2) not null,
  currency text not null default 'XOF',
  method text,
  status text not null default 'pending',
  reference text,
  paid_at timestamptz,
  validated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ============== ACTIVITY LOG ==============
create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  mutuelle_id uuid references public.mutuelles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ============== NOTIFICATIONS ==============
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  mutuelle_id uuid references public.mutuelles(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  type text not null,
  channel text not null default 'email',
  subject text,
  body text,
  status text not null default 'queued',
  scheduled_for timestamptz,
  created_at timestamptz not null default now()
);

-- ============== INDEXES ==============
create index if not exists idx_profiles_mutuelle on public.profiles(mutuelle_id);
create index if not exists idx_documents_mutuelle on public.documents(mutuelle_id);
create index if not exists idx_documents_category on public.documents(category_id);
create index if not exists idx_conversations_mutuelle on public.conversations(mutuelle_id);
create index if not exists idx_conversations_user on public.conversations(user_id);
create index if not exists idx_messages_conversation on public.messages(conversation_id);
create index if not exists idx_messages_mutuelle on public.messages(mutuelle_id);
create index if not exists idx_subscriptions_mutuelle on public.subscriptions(mutuelle_id);
create index if not exists idx_subscriptions_status on public.subscriptions(status);
create index if not exists idx_payments_mutuelle on public.payments(mutuelle_id);
create index if not exists idx_payments_subscription on public.payments(subscription_id);
create index if not exists idx_activity_mutuelle on public.activity_log(mutuelle_id);
create index if not exists idx_notifications_mutuelle on public.notifications(mutuelle_id);

-- ============== UPDATED_AT TRIGGER ==============
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['mutuelles','profiles','documents','conversations','subscriptions']
  loop
    execute format('drop trigger if exists trg_%s_updated on public.%s', t, t);
    execute format('create trigger trg_%s_updated before update on public.%s for each row execute function public.set_updated_at();', t, t);
  end loop;
end$$;

-- ============== AUTO-CREATE PROFILE ON SIGNUP ==============
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, role, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'role', 'mutualist'), new.raw_user_meta_data->>'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============== RLS ==============
alter table public.mutuelles enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.documents enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.activity_log enable row level security;
alter table public.notifications enable row level security;

create or replace function public.current_profile()
returns public.profiles language sql stable security definer set search_path = public as $$
  select * from public.profiles where id = auth.uid();
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'super_admin');
$$;

create or replace function public.current_mutuelle_id()
returns uuid language sql stable security definer set search_path = public as $$
  select mutuelle_id from public.profiles where id = auth.uid();
$$;

-- MUTUELLES
drop policy if exists "mutuelles_select_own_or_admin" on public.mutuelles;
create policy "mutuelles_select_own_or_admin" on public.mutuelles
  for select to authenticated
  using (public.is_super_admin() or id = public.current_mutuelle_id());

drop policy if exists "mutuelles_update_own_or_admin" on public.mutuelles;
create policy "mutuelles_update_own_or_admin" on public.mutuelles
  for update to authenticated
  using (public.is_super_admin() or id = public.current_mutuelle_id())
  with check (public.is_super_admin() or id = public.current_mutuelle_id());

drop policy if exists "mutuelles_insert_admin" on public.mutuelles;
create policy "mutuelles_insert_admin" on public.mutuelles
  for insert to authenticated
  with check (public.is_super_admin());

drop policy if exists "mutuelles_delete_admin" on public.mutuelles;
create policy "mutuelles_delete_admin" on public.mutuelles
  for delete to authenticated
  using (public.is_super_admin());

-- PROFILES
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.is_super_admin()
    or (mutuelle_id = public.current_mutuelle_id()
        and exists (select 1 from public.profiles p
                    where p.id = auth.uid() and p.role in ('mutuelle_admin','support_agent')))
  );

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_super_admin())
  with check (id = auth.uid() or public.is_super_admin());

drop policy if exists "profiles_insert_admin" on public.profiles;
create policy "profiles_insert_admin" on public.profiles
  for insert to authenticated
  with check (public.is_super_admin());

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin" on public.profiles
  for delete to authenticated
  using (public.is_super_admin());

-- CATEGORIES
drop policy if exists "categories_select" on public.categories;
create policy "categories_select" on public.categories
  for select to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "categories_insert" on public.categories;
create policy "categories_insert" on public.categories
  for insert to authenticated
  with check (
    public.is_super_admin()
    or (mutuelle_id = public.current_mutuelle_id()
        and exists (select 1 from public.profiles p
                    where p.id = auth.uid() and p.role in ('mutuelle_admin','support_agent')))
  );

drop policy if exists "categories_update" on public.categories;
create policy "categories_update" on public.categories
  for update to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id())
  with check (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "categories_delete" on public.categories;
create policy "categories_delete" on public.categories
  for delete to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

-- DOCUMENTS
drop policy if exists "documents_select" on public.documents;
create policy "documents_select" on public.documents
  for select to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "documents_insert" on public.documents;
create policy "documents_insert" on public.documents
  for insert to authenticated
  with check (
    public.is_super_admin()
    or (mutuelle_id = public.current_mutuelle_id()
        and exists (select 1 from public.profiles p
                    where p.id = auth.uid() and p.role in ('mutuelle_admin','support_agent')))
  );

drop policy if exists "documents_update" on public.documents;
create policy "documents_update" on public.documents
  for update to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id())
  with check (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "documents_delete" on public.documents;
create policy "documents_delete" on public.documents
  for delete to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

-- CONVERSATIONS
drop policy if exists "conversations_select" on public.conversations;
create policy "conversations_select" on public.conversations
  for select to authenticated
  using (
    public.is_super_admin()
    or (mutuelle_id = public.current_mutuelle_id()
        and (
          user_id = auth.uid()
          or exists (select 1 from public.profiles p
                     where p.id = auth.uid() and p.role in ('mutuelle_admin','support_agent'))
        ))
  );

drop policy if exists "conversations_insert" on public.conversations;
create policy "conversations_insert" on public.conversations
  for insert to authenticated
  with check (
    public.is_super_admin()
    or (mutuelle_id = public.current_mutuelle_id()
        and user_id = auth.uid())
  );

drop policy if exists "conversations_update" on public.conversations;
create policy "conversations_update" on public.conversations
  for update to authenticated
  using (public.is_super_admin() or user_id = auth.uid())
  with check (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "conversations_delete" on public.conversations;
create policy "conversations_delete" on public.conversations
  for delete to authenticated
  using (public.is_super_admin() or user_id = auth.uid());

-- MESSAGES
drop policy if exists "messages_select" on public.messages;
create policy "messages_select" on public.messages
  for select to authenticated
  using (
    public.is_super_admin()
    or (mutuelle_id = public.current_mutuelle_id()
        and exists (
          select 1 from public.conversations c
          where c.id = messages.conversation_id
            and (c.user_id = auth.uid()
                 or exists (select 1 from public.profiles p
                            where p.id = auth.uid() and p.role in ('mutuelle_admin','support_agent')))
        ))
  );

drop policy if exists "messages_insert" on public.messages;
create policy "messages_insert" on public.messages
  for insert to authenticated
  with check (
    public.is_super_admin()
    or (mutuelle_id = public.current_mutuelle_id()
        and exists (
          select 1 from public.conversations c
          where c.id = messages.conversation_id and c.user_id = auth.uid()
        ))
  );

drop policy if exists "messages_update" on public.messages;
create policy "messages_update" on public.messages
  for update to authenticated
  using (public.is_super_admin());

drop policy if exists "messages_delete" on public.messages;
create policy "messages_delete" on public.messages
  for delete to authenticated
  using (public.is_super_admin());

-- SUBSCRIPTIONS
drop policy if exists "subscriptions_select" on public.subscriptions;
create policy "subscriptions_select" on public.subscriptions
  for select to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "subscriptions_insert" on public.subscriptions;
create policy "subscriptions_insert" on public.subscriptions
  for insert to authenticated
  with check (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "subscriptions_update" on public.subscriptions;
create policy "subscriptions_update" on public.subscriptions
  for update to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id())
  with check (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "subscriptions_delete" on public.subscriptions;
create policy "subscriptions_delete" on public.subscriptions
  for delete to authenticated
  using (public.is_super_admin());

-- PAYMENTS
drop policy if exists "payments_select" on public.payments;
create policy "payments_select" on public.payments
  for select to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "payments_insert" on public.payments;
create policy "payments_insert" on public.payments
  for insert to authenticated
  with check (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "payments_update" on public.payments;
create policy "payments_update" on public.payments
  for update to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id())
  with check (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "payments_delete" on public.payments;
create policy "payments_delete" on public.payments
  for delete to authenticated
  using (public.is_super_admin());

-- ACTIVITY LOG
drop policy if exists "activity_select" on public.activity_log;
create policy "activity_select" on public.activity_log
  for select to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "activity_insert" on public.activity_log;
create policy "activity_insert" on public.activity_log
  for insert to authenticated
  with check (true);

drop policy if exists "activity_update" on public.activity_log;
create policy "activity_update" on public.activity_log
  for update to authenticated
  using (public.is_super_admin());

drop policy if exists "activity_delete" on public.activity_log;
create policy "activity_delete" on public.activity_log
  for delete to authenticated
  using (public.is_super_admin());

-- NOTIFICATIONS
drop policy if exists "notifications_select" on public.notifications;
create policy "notifications_select" on public.notifications
  for select to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id() or user_id = auth.uid());

drop policy if exists "notifications_insert" on public.notifications;
create policy "notifications_insert" on public.notifications
  for insert to authenticated
  with check (true);

drop policy if exists "notifications_update" on public.notifications;
create policy "notifications_update" on public.notifications
  for update to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "notifications_delete" on public.notifications;
create policy "notifications_delete" on public.notifications
  for delete to authenticated
  using (public.is_super_admin());

-- ============== STORAGE BUCKET ==============
insert into storage.buckets (id, name, public)
values ('mutuelle-docs', 'mutuelle-docs', false)
on conflict (id) do nothing;

drop policy if exists "docs_select_own" on storage.objects;
create policy "docs_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'mutuelle-docs');

drop policy if exists "docs_insert_admin" on storage.objects;
create policy "docs_insert_admin" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'mutuelle-docs'
    and (
      public.is_super_admin()
      or exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and p.role in ('mutuelle_admin','support_agent')
          and (storage.foldername(name))[1] = p.mutuelle_id::text
      )
    )
  );

drop policy if exists "docs_update_admin" on storage.objects;
create policy "docs_update_admin" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'mutuelle-docs'
    and (
      public.is_super_admin()
      or exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and p.role in ('mutuelle_admin','support_agent')
          and (storage.foldername(name))[1] = p.mutuelle_id::text
      )
    )
  );

drop policy if exists "docs_delete_admin" on storage.objects;
create policy "docs_delete_admin" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'mutuelle-docs'
    and (
      public.is_super_admin()
      or exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and p.role in ('mutuelle_admin','support_agent')
          and (storage.foldername(name))[1] = p.mutuelle_id::text
      )
    )
  );

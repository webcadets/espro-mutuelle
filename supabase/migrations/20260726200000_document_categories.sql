/*
# Document categories module — hierarchical categories with RLS

Migrates legacy `categories` table to `document_categories` with full metadata,
preferences for system categories, and updated document foreign keys.
*/

-- ============== DOCUMENT CATEGORIES ==============
create table if not exists public.document_categories (
  id uuid primary key default gen_random_uuid(),
  mutuelle_id uuid references public.mutuelles(id) on delete cascade,
  parent_id uuid references public.document_categories(id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  icon text not null default 'Folder',
  color text not null default '#14b8a6',
  order_index int not null default 0,
  is_system boolean not null default false,
  is_locked boolean not null default false,
  is_visible boolean not null default true,
  is_active boolean not null default true,
  is_pinned boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint document_categories_mutuelle_or_system check (
    (is_system = true and mutuelle_id is null) or (is_system = false and mutuelle_id is not null)
  )
);

-- Migrate legacy categories if table exists
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'categories'
  ) then
    insert into public.document_categories (
      id, mutuelle_id, parent_id, name, slug, description, icon, color,
      order_index, is_system, is_locked, is_visible, is_active, created_at, updated_at
    )
    select
      c.id,
      c.mutuelle_id,
      null,
      c.name,
      lower(regexp_replace(trim(c.name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(c.id::text, 1, 8),
      c.description,
      'Folder',
      '#14b8a6',
      row_number() over (partition by c.mutuelle_id order by c.created_at)::int,
      false,
      false,
      true,
      true,
      c.created_at,
      coalesce(c.created_at, now())
    from public.categories c
    on conflict (id) do nothing;

    alter table public.documents drop constraint if exists documents_category_id_fkey;
    alter table public.documents
      add constraint documents_category_id_fkey
      foreign key (category_id) references public.document_categories(id) on delete set null;

    drop table if exists public.categories cascade;
  end if;
end $$;

-- Ensure documents FK points to document_categories
do $$
begin
  if not exists (
    select 1 from information_schema.table_constraints
    where constraint_name = 'documents_category_id_fkey'
      and table_name = 'documents'
  ) then
    alter table public.documents
      add constraint documents_category_id_fkey
      foreign key (category_id) references public.document_categories(id) on delete set null;
  end if;
end $$;

-- ============== MUTUELLE PREFERENCES FOR SYSTEM CATEGORIES ==============
create table if not exists public.document_category_preferences (
  id uuid primary key default gen_random_uuid(),
  mutuelle_id uuid not null references public.mutuelles(id) on delete cascade,
  category_id uuid not null references public.document_categories(id) on delete cascade,
  is_hidden boolean not null default false,
  name_override text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (mutuelle_id, category_id)
);

-- ============== INDEXES ==============
create index if not exists idx_document_categories_mutuelle on public.document_categories(mutuelle_id);
create index if not exists idx_document_categories_parent on public.document_categories(parent_id);
create index if not exists idx_document_categories_slug on public.document_categories(mutuelle_id, slug);
create index if not exists idx_document_categories_order on public.document_categories(mutuelle_id, order_index);
create index if not exists idx_document_categories_system on public.document_categories(is_system) where is_system = true;
create index if not exists idx_document_category_prefs_mutuelle on public.document_category_preferences(mutuelle_id);

-- ============== UPDATED_AT TRIGGER ==============
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists document_categories_updated_at on public.document_categories;
create trigger document_categories_updated_at
  before update on public.document_categories
  for each row execute function public.set_updated_at();

drop trigger if exists document_category_preferences_updated_at on public.document_category_preferences;
create trigger document_category_preferences_updated_at
  before update on public.document_category_preferences
  for each row execute function public.set_updated_at();

-- ============== RLS ==============
alter table public.document_categories enable row level security;
alter table public.document_category_preferences enable row level security;

-- SELECT: own mutuelle categories + visible system categories
drop policy if exists "document_categories_select" on public.document_categories;
create policy "document_categories_select" on public.document_categories
  for select to authenticated
  using (
    public.is_super_admin()
    or mutuelle_id = public.current_mutuelle_id()
    or (is_system = true and is_active = true)
  );

-- INSERT
drop policy if exists "document_categories_insert" on public.document_categories;
create policy "document_categories_insert" on public.document_categories
  for insert to authenticated
  with check (
    public.is_super_admin()
    or (
      is_system = false
      and mutuelle_id = public.current_mutuelle_id()
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.role in ('mutuelle_admin', 'support_agent')
      )
    )
  );

-- UPDATE
drop policy if exists "document_categories_update" on public.document_categories;
create policy "document_categories_update" on public.document_categories
  for update to authenticated
  using (
    public.is_super_admin()
    or (
      is_system = false
      and mutuelle_id = public.current_mutuelle_id()
      and (is_locked = false or public.is_super_admin())
    )
    or (
      is_system = true
      and is_locked = false
      and mutuelle_id = public.current_mutuelle_id()
    )
  )
  with check (
    public.is_super_admin()
    or mutuelle_id = public.current_mutuelle_id()
  );

-- DELETE
drop policy if exists "document_categories_delete" on public.document_categories;
create policy "document_categories_delete" on public.document_categories
  for delete to authenticated
  using (
    public.is_super_admin()
    or (
      mutuelle_id = public.current_mutuelle_id()
      and is_locked = false
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.role in ('mutuelle_admin', 'support_agent')
      )
    )
  );

-- Super admin can insert system categories
drop policy if exists "document_categories_insert_system" on public.document_categories;
create policy "document_categories_insert_system" on public.document_categories
  for insert to authenticated
  with check (
    public.is_super_admin() and is_system = true and mutuelle_id is null
  );

-- Preferences RLS
drop policy if exists "document_category_prefs_select" on public.document_category_preferences;
create policy "document_category_prefs_select" on public.document_category_preferences
  for select to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "document_category_prefs_insert" on public.document_category_preferences;
create policy "document_category_prefs_insert" on public.document_category_preferences
  for insert to authenticated
  with check (
    public.is_super_admin()
    or (
      mutuelle_id = public.current_mutuelle_id()
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.role in ('mutuelle_admin', 'support_agent')
      )
    )
  );

drop policy if exists "document_category_prefs_update" on public.document_category_preferences;
create policy "document_category_prefs_update" on public.document_category_preferences
  for update to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id())
  with check (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

drop policy if exists "document_category_prefs_delete" on public.document_category_preferences;
create policy "document_category_prefs_delete" on public.document_category_preferences
  for delete to authenticated
  using (public.is_super_admin() or mutuelle_id = public.current_mutuelle_id());

create or replace function public.seed_default_document_categories(p_mutuelle_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  governance_id uuid;
  manuals_id uuid;
  forms_id uuid;
  category record;
begin
  if p_mutuelle_id is null then
    return;
  end if;

  insert into public.document_categories (
    mutuelle_id, parent_id, name, slug, description, icon, color,
    order_index, is_system, is_locked, is_visible, is_active, is_pinned
  )
  select p_mutuelle_id, null, 'Gouvernance', 'gouvernance', 'Documents de gouvernance et instances dirigeantes.', 'Landmark', '#6366f1', 0, false, true, true, true, true
  where not exists (
    select 1 from public.document_categories
    where mutuelle_id = p_mutuelle_id and parent_id is null and name = 'Gouvernance'
  )
  returning id into governance_id;

  if governance_id is null then
    select id into governance_id
    from public.document_categories
    where mutuelle_id = p_mutuelle_id and parent_id is null and name = 'Gouvernance'
    order by created_at
    limit 1;
  end if;

  insert into public.document_categories (
    mutuelle_id, parent_id, name, slug, description, icon, color,
    order_index, is_system, is_locked, is_visible, is_active, is_pinned
  )
  select p_mutuelle_id, null, 'Manuels', 'manuels', 'Manuels et documents de référence.', 'Book', '#0ea5e9', 10, false, true, true, true, true
  where not exists (
    select 1 from public.document_categories
    where mutuelle_id = p_mutuelle_id and parent_id is null and name = 'Manuels'
  )
  returning id into manuals_id;

  if manuals_id is null then
    select id into manuals_id
    from public.document_categories
    where mutuelle_id = p_mutuelle_id and parent_id is null and name = 'Manuels'
    order by created_at
    limit 1;
  end if;

  insert into public.document_categories (
    mutuelle_id, parent_id, name, slug, description, icon, color,
    order_index, is_system, is_locked, is_visible, is_active, is_pinned
  )
  select p_mutuelle_id, null, 'Formulaires', 'formulaires', 'Formulaires de la mutuelle.', 'FileText', '#14b8a6', 20, false, true, true, true, true
  where not exists (
    select 1 from public.document_categories
    where mutuelle_id = p_mutuelle_id and parent_id is null and name = 'Formulaires'
  )
  returning id into forms_id;

  if forms_id is null then
    select id into forms_id
    from public.document_categories
    where mutuelle_id = p_mutuelle_id and parent_id is null and name = 'Formulaires'
    order by created_at
    limit 1;
  end if;

  for category in
    select * from (values
      (governance_id, 'Statuts', 'statuts', 1),
      (governance_id, 'Règlement intérieur', 'reglement-interieur', 2),
      (governance_id, 'Assemblées Générales', 'assemblees-generales', 3),
      (governance_id, 'Conseil d''Administration', 'conseil-administration', 4),
      (governance_id, 'Bureau Exécutif', 'bureau-executif', 5),
      (governance_id, 'Charte de gouvernance', 'charte-gouvernance', 6),
      (governance_id, 'Code d''éthique', 'code-ethique', 7),
      (governance_id, 'Décisions', 'decisions', 8),
      (governance_id, 'Procès-verbaux', 'proces-verbaux', 9),
      (manuals_id, 'Partenaires', 'partenaires', 11),
      (manuals_id, 'City Land', 'city-land', 12),
      (manuals_id, 'Car Leasing', 'car-leasing', 13),
      (manuals_id, 'Tourisme', 'tourisme', 14),
      (forms_id, 'Formulaires', 'formulaires', 21)
    ) as defaults(parent_id, name, slug, order_index)
  loop
    insert into public.document_categories (
      mutuelle_id, parent_id, name, slug, order_index,
      is_system, is_locked, is_visible, is_active, is_pinned
    )
    select p_mutuelle_id, category.parent_id, category.name, category.slug, category.order_index,
      false, true, true, true, false
    where category.parent_id is not null
      and not exists (
        select 1 from public.document_categories
        where mutuelle_id = p_mutuelle_id
          and parent_id = category.parent_id
          and name = category.name
      );
  end loop;
end;
$$;

revoke all on function public.seed_default_document_categories(uuid) from public;
grant execute on function public.seed_default_document_categories(uuid) to service_role;

create or replace function public.seed_default_document_categories_on_mutuelle()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.seed_default_document_categories(new.id);
  return new;
end;
$$;

revoke all on function public.seed_default_document_categories_on_mutuelle() from public;

drop trigger if exists seed_default_document_categories_on_mutuelle on public.mutuelles;
create trigger seed_default_document_categories_on_mutuelle
after insert on public.mutuelles
for each row execute function public.seed_default_document_categories_on_mutuelle();

-- Backfill existing mutuelles without duplicating categories already present.
do $$
declare
  mutuelle record;
begin
  for mutuelle in select id from public.mutuelles loop
    perform public.seed_default_document_categories(mutuelle.id);
  end loop;
end;
$$;

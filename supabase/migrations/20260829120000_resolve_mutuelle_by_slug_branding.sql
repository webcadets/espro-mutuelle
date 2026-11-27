-- Extend resolve_mutuelle_by_slug() to also expose branding colors for the public /m/:slug portal.
-- Still SECURITY DEFINER, still scoped to a single mutuelle by slug, still no sensitive data exposed.
-- The return row type changes (new OUT columns), so the existing function must be dropped first.
drop function if exists public.resolve_mutuelle_by_slug(text);

create or replace function public.resolve_mutuelle_by_slug(
  p_custom_link_slug text
)
returns table (
  id uuid,
  name text,
  description text,
  logo_url text,
  primary_color text,
  secondary_color text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    m.id,
    m.name,
    m.description,
    m.logo_url,
    m.primary_color,
    m.secondary_color
  from public.mutuelles as m
  where p_custom_link_slug is not null
    and length(trim(p_custom_link_slug)) > 0
    and m.custom_link_slug = trim(p_custom_link_slug)
  limit 1;
$$;

revoke all on function public.resolve_mutuelle_by_slug(text) from public;

grant execute on function public.resolve_mutuelle_by_slug(text) to anon;
grant execute on function public.resolve_mutuelle_by_slug(text) to authenticated;

/*
# Fix profiles_select RLS — remove self-referencing EXISTS subquery

Replaces inline EXISTS on public.profiles with a SECURITY DEFINER helper
so mutuelle_admin and support_agent can read profiles in their mutuelle.
*/

create or replace function public.is_mutuelle_staff()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('mutuelle_admin', 'support_agent')
  );
end;
$$;

drop policy if exists "profiles_select" on public.profiles;

create policy "profiles_select" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.is_super_admin()
    or (
      mutuelle_id = public.current_mutuelle_id()
      and public.is_mutuelle_staff()
    )
  );

alter table public.mutuelles
  add column if not exists primary_color text not null default '#0f766e',
  add column if not exists secondary_color text not null default '#0f172a';

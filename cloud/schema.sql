-- Tabellen für den Vermittlungsdienst "kasse-drive".
-- Zugriff nur über den Dienst (Service-Rolle); Zeilensicherheit ist an, es gibt bewusst keine Freigaben.
create table if not exists public.kasse_accounts (
  sub text primary key,
  email text not null default '',
  refresh_token text not null,
  folder_id text,
  updated_at timestamptz not null default now()
);
create table if not exists public.kasse_devices (
  device_id text primary key,
  key_hash text not null,
  sub text not null references public.kasse_accounts(sub) on delete cascade,
  created_at timestamptz not null default now(),
  last_upload timestamptz
);
create table if not exists public.kasse_oauth_state (
  state text primary key,
  device_id text not null,
  key_hash text not null,
  created_at timestamptz not null default now()
);
alter table public.kasse_accounts enable row level security;
alter table public.kasse_devices enable row level security;
alter table public.kasse_oauth_state enable row level security;

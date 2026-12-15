-- Posteingang der Kasse: einmalige Aufträge (z. B. Tageszettel-Nachträge), die die Hauptkasse beim Öffnen abholt.
-- Nur der Vermittlungsdienst (service_role) liest und schreibt; Daten nie ins Repo schreiben.
create table if not exists public.kasse_inbox (
  id uuid primary key default gen_random_uuid(),
  sub text not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  done_by text,
  result jsonb
);
alter table public.kasse_inbox enable row level security;
revoke all on public.kasse_inbox from public, anon, authenticated;

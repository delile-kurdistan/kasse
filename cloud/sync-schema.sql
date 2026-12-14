-- Geräte-Abgleich der Kasse (Version 1.9.0).
-- Ergänzt die Tabellen des Vermittlungsdienstes "kasse-drive". Verändert oder löscht keine bestehenden Daten.
-- Zugriff nur über den Dienst (Service-Rolle); Zeilensicherheit ist an, es gibt bewusst keine Freigaben.
create sequence if not exists public.kasse_sync_seq;

-- Ein Datensatz je Produkt, Rabatt, Beleg, Abschluss und Einstellung.
create table if not exists public.kasse_sync (
  sub text not null references public.kasse_accounts(sub) on delete cascade,
  store text not null,
  key text not null,
  value jsonb,
  deleted boolean not null default false,
  seq bigint not null default nextval('public.kasse_sync_seq'),
  device_id text,
  updated_at timestamptz not null default now(),
  primary key (sub, store, key)
);
create index if not exists kasse_sync_sub_seq on public.kasse_sync (sub, seq);

-- Jede überschriebene oder gelöschte Fassung bleibt hier erhalten (nichts geht verloren).
create table if not exists public.kasse_sync_history (
  id bigserial primary key,
  sub text not null,
  store text not null,
  key text not null,
  value jsonb,
  deleted boolean,
  device_id text,
  replaced_at timestamptz not null default now()
);
create or replace function public.kasse_sync_keep_old() returns trigger language plpgsql as $$
begin
  insert into public.kasse_sync_history (sub, store, key, value, deleted, device_id) values (old.sub, old.store, old.key, old.value, old.deleted, old.device_id);
  return coalesce(new, old);
end $$;
drop trigger if exists kasse_sync_keep_old on public.kasse_sync;
create trigger kasse_sync_keep_old before update or delete on public.kasse_sync for each row execute function public.kasse_sync_keep_old();

-- Gruppe = alle Geräte eines Google-Kontos. main_device ist die Hauptkasse, deren Stand der Ausgangspunkt ist.
create table if not exists public.kasse_sync_groups (
  sub text primary key references public.kasse_accounts(sub) on delete cascade,
  main_device text not null,
  ready boolean not null default false,
  created_at timestamptz not null default now()
);

-- Kopplungscodes für weitere Geräte (10 Minuten gültig, einmal benutzbar).
create table if not exists public.kasse_pair (
  code_hash text primary key,
  sub text not null references public.kasse_accounts(sub) on delete cascade,
  created_by text not null,
  expires_at timestamptz not null
);

alter table public.kasse_sync enable row level security;
alter table public.kasse_sync_history enable row level security;
alter table public.kasse_sync_groups enable row level security;
alter table public.kasse_pair enable row level security;

-- Hochladen in einem Schritt. Belege und Abschlüsse werden nie gelöscht und nie durch einen
-- ANDEREN Beleg mit derselben Nummer überschrieben: dann meldet die Funktion einen Konflikt.
create or replace function public.kasse_sync_push(p_sub text, p_device text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r jsonb; ex record; conflicts jsonb := '[]'::jsonb; n int := 0;
  v_store text; v_key text; v_del boolean;
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    v_store := r->>'store'; v_key := r->>'key'; v_del := coalesce((r->>'deleted')::boolean, false);
    if v_store not in ('products', 'discounts', 'receipts', 'closings', 'settings') or v_key is null then continue; end if;
    select value, deleted into ex from public.kasse_sync where sub = p_sub and store = v_store and key = v_key for update;
    if v_store in ('receipts', 'closings') then
      if v_del then continue; end if;
      if found and not ex.deleted and (ex.value->>'ts') is distinct from (r->'value'->>'ts') then
        conflicts := conflicts || jsonb_build_array(jsonb_build_object('store', v_store, 'key', v_key));
        continue;
      end if;
    end if;
    insert into public.kasse_sync (sub, store, key, value, deleted, device_id)
      values (p_sub, v_store, v_key, case when v_del then null else r->'value' end, v_del, p_device)
      on conflict (sub, store, key) do update set value = excluded.value, deleted = excluded.deleted, device_id = excluded.device_id,
        seq = nextval('public.kasse_sync_seq'), updated_at = now();
    n := n + 1;
  end loop;
  return jsonb_build_object('saved', n, 'conflicts', conflicts);
end $$;
revoke all on function public.kasse_sync_push(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.kasse_sync_push(text, text, jsonb) to service_role;

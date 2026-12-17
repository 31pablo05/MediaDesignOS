-- ==========================================================
-- MEDIADESIGN OS — v0.19: abonos mensuales, tiempo por tarea,
-- aprobación del cliente por link y avisos con la app cerrada.
-- Correr UNA vez en Supabase → SQL Editor → Run. Se puede volver a correr.
-- ==========================================================

-- ---------- COBROS: abonos mensuales ----------
alter table payments add column if not exists recurring boolean not null default false;
alter table payments add column if not exists series_id uuid;
alter table payments add column if not exists period text; -- mes del abono, 'YYYY-MM'
-- Un solo cobro por mes de cada abono (si los dos abren la app a la vez, no se duplica)
create unique index if not exists payments_series_period_idx
  on payments(series_id, period) where series_id is not null and period is not null;

-- ---------- TIEMPO POR TAREA ----------
create table if not exists time_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  task_id uuid not null references tasks(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,          -- vacío = el reloj está corriendo
  minutes int,                   -- total, se guarda al parar o al cargar a mano
  note text,
  created_at timestamptz default now()
);
create index if not exists time_entries_task_idx on time_entries(task_id);
create index if not exists time_entries_ws_started_idx on time_entries(workspace_id, started_at);
-- Un solo reloj corriendo por persona
create unique index if not exists time_entries_one_running_idx on time_entries(user_id) where ended_at is null;

alter table time_entries enable row level security;
drop policy if exists "time_entries_all" on time_entries;
create policy "time_entries_all" on time_entries for all
  using (is_workspace_member(workspace_id))
  with check (is_workspace_member(workspace_id));

-- ---------- APROBACIÓN DEL CLIENTE POR LINK ----------
-- El cliente no tiene cuenta: entra con el link secreto y la función "cliente"
-- (supabase/functions/cliente) es la única que lee y responde con ese token.
create table if not exists client_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  task_id uuid not null references tasks(id) on delete cascade,
  version int not null default 1,
  token text not null unique,
  expires_at timestamptz not null,
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobado', 'cambios')),
  comment text,
  client_name text,
  responded_at timestamptz,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz default now()
);
create index if not exists client_reviews_task_idx on client_reviews(task_id);

alter table client_reviews enable row level security;
drop policy if exists "client_reviews_all" on client_reviews;
create policy "client_reviews_all" on client_reviews for all
  using (is_workspace_member(workspace_id))
  with check (is_workspace_member(workspace_id));

-- ---------- AVISOS CON LA APP CERRADA (Web Push) ----------
-- Cada celu o compu donde se activan los avisos guarda acá su "dirección" de push.
create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  chat boolean not null default true,  -- también los mensajes del Canal
  user_agent text,
  created_at timestamptz default now()
);
create index if not exists push_subscriptions_user_idx on push_subscriptions(user_id);

alter table push_subscriptions enable row level security;
drop policy if exists "push_subscriptions_own" on push_subscriptions;
create policy "push_subscriptions_own" on push_subscriptions for all
  using (user_id = auth.uid() and is_workspace_member(workspace_id))
  with check (user_id = auth.uid() and is_workspace_member(workspace_id));

-- ---------- TIEMPO REAL para las tablas nuevas ----------
do $$
declare
  t text;
begin
  foreach t in array array['time_entries', 'client_reviews'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;

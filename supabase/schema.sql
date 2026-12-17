-- ==========================================================
-- MEDIADESIGN OS — Esquema completo de base de datos
-- Pegar entero en Supabase → SQL Editor → Run (una sola vez)
-- ==========================================================

-- ---------- WORKSPACE Y USUARIOS ----------

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  avatar_url text,
  created_at timestamptz default now()
);

create table workspace_members (
  workspace_id uuid references workspaces(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz default now(),
  primary key (workspace_id, user_id)
);

-- ---------- CLIENTES Y PROYECTOS ----------

create table clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  status text not null default 'activo' check (status in ('activo', 'pausado', 'finalizado')),
  service text,
  contact_name text,
  phone text,
  email text,
  instagram text,
  website text,
  address text,
  notes text,
  links jsonb not null default '[]',
  created_at timestamptz default now()
);

create table projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  client_id uuid references clients(id) on delete cascade,
  name text not null,
  description text,
  status text not null default 'activo' check (status in ('activo', 'pausado', 'finalizado')),
  start_date date,
  due_date date,
  created_at timestamptz default now()
);

-- ---------- VENTAS ----------

create table deals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  company text,
  status text not null default 'nuevo_contacto'
    check (status in ('nuevo_contacto', 'propuesta_enviada', 'seguimiento', 'ganada', 'perdida')),
  service text,
  estimated_value numeric,
  owner_id uuid references profiles(id),
  next_action text,
  next_action_date date,
  notes text,
  lost_reason text,
  client_id uuid references clients(id) on delete set null,
  created_at timestamptz default now()
);

-- ---------- TAREAS (tabla central) ----------

create table tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  deal_id uuid references deals(id) on delete set null,

  title text not null,
  description text,

  type text not null default 'otro'
    check (type in ('reel', 'post', 'historia', 'carrusel', 'propuesta_web', 'propuesta_redes',
                    'sitio_web', 'branding', 'administracion', 'venta', 'otro')),
  area text not null default 'client_work'
    check (area in ('client_work', 'internal', 'sales', 'administration')),

  assignee_id uuid references profiles(id),
  reviewer_id uuid references profiles(id),

  stage text not null default 'pendiente'
    check (stage in ('pendiente', 'en_trabajo', 'revision', 'aprobado')),
  output_status text not null default 'sin_programar'
    check (output_status in ('sin_programar', 'programado', 'listo')),

  priority text not null default 'media' check (priority in ('alta', 'media', 'baja')),
  requires_review boolean not null default true,

  blocked boolean not null default false,
  blocked_reason text,

  due_date date,
  scheduled_at timestamptz,
  current_version integer not null default 1,

  created_by uuid references profiles(id),
  requested_by uuid references profiles(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  updated_by uuid references profiles(id)
);

create table task_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  task_id uuid not null references tasks(id) on delete cascade,
  version integer not null,
  reviewer_id uuid references profiles(id),
  decision text not null check (decision in ('aprobado', 'cambios_solicitados')),
  comment text,
  is_exception boolean not null default false,
  created_at timestamptz default now()
);

create table comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  task_id uuid not null references tasks(id) on delete cascade,
  author_id uuid references profiles(id),
  message text not null,
  created_at timestamptz default now()
);

create table task_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  task_id uuid not null references tasks(id) on delete cascade,
  type text not null check (type in ('canva', 'drive', 'capcut', 'github', 'web', 'documento', 'otro')),
  label text,
  url text not null,
  created_at timestamptz default now()
);

-- ---------- IDEAS, CALENDARIO, COBROS ----------

create table ideas (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  title text not null,
  content text,
  position_x integer default 100,
  position_y integer default 100,
  color text default '#cffafe',
  created_by uuid references profiles(id),
  converted_task_id uuid references tasks(id) on delete set null,
  created_at timestamptz default now()
);

create table events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  title text not null,
  type text not null check (type in ('reunion', 'grabacion', 'visita', 'otro')),
  client_id uuid references clients(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  notes text,
  created_at timestamptz default now()
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  project_id uuid references projects(id) on delete set null,
  description text not null,
  amount numeric not null,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  due_date date,
  paid_at date,
  created_at timestamptz default now()
);

-- ---------- ACTIVIDAD Y NOTIFICACIONES ----------

create table activity_log (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid references profiles(id),
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  metadata jsonb,
  created_at timestamptz default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  type text not null,
  entity_type text,
  entity_id uuid,
  message text not null,
  read_at timestamptz,
  created_at timestamptz default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  author_id uuid references profiles(id),
  body text not null,
  pinned boolean not null default false,
  task_id uuid references tasks(id) on delete set null,
  -- text | image | video | audio | sticker
  kind text not null default 'text',
  attachment jsonb,
  created_at timestamptz default now()
);

-- Piezas (imágenes y videos) subidas a cada tarea. El archivo vive en Storage → "piezas".
create table task_files (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  task_id uuid not null references tasks(id) on delete cascade,
  kind text not null check (kind in ('image', 'video')),
  path text not null,
  thumb_path text,
  name text,
  mime text,
  size bigint not null default 0,
  width int,
  height int,
  duration numeric,
  version int not null default 1,
  position int not null default 0,
  created_by uuid references profiles(id),
  created_at timestamptz default now()
);
create index task_files_task_idx on task_files(task_id);

-- ==========================================================
-- SEGURIDAD (Row Level Security)
-- ==========================================================

create or replace function is_workspace_member(ws_id uuid)
returns boolean
language sql security definer stable
set search_path = public
as $$
  select exists (
    select 1 from workspace_members
    where workspace_id = ws_id and user_id = auth.uid()
  );
$$;

alter table workspaces enable row level security;
alter table profiles enable row level security;
alter table workspace_members enable row level security;

create policy "profiles_select" on profiles for select using (auth.uid() is not null);
create policy "profiles_update_own" on profiles for update using (id = auth.uid());
create policy "profiles_insert_own" on profiles for insert with check (id = auth.uid());
create policy "workspaces_select" on workspaces for select using (is_workspace_member(id));
create policy "members_select" on workspace_members for select using (is_workspace_member(workspace_id));

do $$
declare
  t text;
  tbls text[] := array['clients','projects','deals','tasks','task_reviews','comments',
                       'task_links','ideas','events','payments','activity_log','notifications','messages','task_files'];
begin
  foreach t in array tbls loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "%s_all" on %I for all using (is_workspace_member(workspace_id)) with check (is_workspace_member(workspace_id))',
      t, t);
  end loop;
end $$;

-- ==========================================================
-- AUTOMÁTICOS
-- ==========================================================

create or replace function set_updated_at() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  new.updated_by = coalesce(auth.uid(), new.updated_by);
  return new;
end; $$;

create trigger tasks_updated_at before update on tasks
for each row execute function set_updated_at();

-- ==========================================================
-- TIEMPO REAL (sin esto, los cambios no se ven en vivo)
-- ==========================================================

alter publication supabase_realtime add table
  tasks, task_reviews, comments, task_links, notifications, ideas,
  clients, projects, deals, events, payments, activity_log, messages, profiles, task_files;

-- ==========================================================
-- FOTOS DE PERFIL (Storage)
-- ==========================================================

insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "avatars_select" on storage.objects for select to authenticated
  using (bucket_id = 'avatars');
create policy "avatars_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ==========================================================
-- PIEZAS (Storage privado, máx. 50 MB por archivo)
-- ==========================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('piezas', 'piezas', false, 52428800, array['image/*', 'video/*', 'audio/*'])
on conflict (id) do nothing;

create policy "piezas_select" on storage.objects for select to authenticated
  using (bucket_id = 'piezas' and (storage.foldername(name))[1] in
    (select workspace_id::text from workspace_members where user_id = auth.uid()));
create policy "piezas_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'piezas' and (storage.foldername(name))[1] in
    (select workspace_id::text from workspace_members where user_id = auth.uid()));
create policy "piezas_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'piezas' and (storage.foldername(name))[1] in
    (select workspace_id::text from workspace_members where user_id = auth.uid()));

-- ==========================================================
-- ASISTENTE CON IA (la función vive en supabase/functions/asistente)
-- ==========================================================

-- Registro de cada consulta a la IA (para el tope diario y para ver el consumo)
create table if not exists ai_usage (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null,                 -- 'resumen' | 'chat'
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  created_at timestamptz default now()
);
create index if not exists ai_usage_user_day_idx on ai_usage(user_id, created_at);

-- El resumen del día de cada uno (se genera una vez por día y queda guardado)
create table if not exists ai_briefings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  day date not null,
  body text not null,
  created_at timestamptz default now(),
  unique (user_id, day)
);

alter table ai_usage enable row level security;
alter table ai_briefings enable row level security;

drop policy if exists "ai_usage_select" on ai_usage;
create policy "ai_usage_select" on ai_usage for select using (is_workspace_member(workspace_id));
drop policy if exists "ai_usage_insert" on ai_usage;
create policy "ai_usage_insert" on ai_usage for insert with check (is_workspace_member(workspace_id) and user_id = auth.uid());

drop policy if exists "ai_briefings_own" on ai_briefings;
create policy "ai_briefings_own" on ai_briefings for all
  using (user_id = auth.uid() and is_workspace_member(workspace_id))
  with check (user_id = auth.uid() and is_workspace_member(workspace_id));


-- ==========================================================
-- v0.19: ABONOS, TIEMPO, APROBACIÓN DEL CLIENTE Y PUSH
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

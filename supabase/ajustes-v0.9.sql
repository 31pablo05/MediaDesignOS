-- ==========================================================
-- MEDIADESIGN OS — v0.9: asistente con IA
-- Correr UNA vez en Supabase → SQL Editor → Run. Se puede volver a correr.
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

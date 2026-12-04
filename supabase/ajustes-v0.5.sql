-- ==========================================================
-- MEDIADESIGN OS — v0.5: piezas (imágenes y videos) dentro de cada tarea
-- Correr UNA vez en Supabase → SQL Editor → Run
-- IMPORTANTE: correrlo ANTES de subir el código nuevo a GitHub.
-- Se puede volver a correr sin problema.
-- ==========================================================

-- 1) Registro de cada pieza subida
create table if not exists task_files (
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
create index if not exists task_files_task_idx on task_files(task_id);

alter table task_files enable row level security;
drop policy if exists "task_files_all" on task_files;
create policy "task_files_all" on task_files for all
  using (is_workspace_member(workspace_id))
  with check (is_workspace_member(workspace_id));

-- 2) Tiempo real: cuando uno sube una pieza, al otro le aparece sola
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'task_files') then
    alter publication supabase_realtime add table public.task_files;
  end if;
end $$;

-- 3) Carpeta PRIVADA "piezas": solo la ven los integrantes del workspace.
--    Máximo 50 MB por archivo (el límite del plan gratis), solo imágenes y videos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('piezas', 'piezas', false, 52428800, array['image/*', 'video/*', 'audio/*'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Las piezas se guardan como <workspace_id>/<task_id>/<archivo>
drop policy if exists "piezas_select" on storage.objects;
create policy "piezas_select" on storage.objects for select to authenticated
  using (bucket_id = 'piezas' and (storage.foldername(name))[1] in
    (select workspace_id::text from workspace_members where user_id = auth.uid()));

drop policy if exists "piezas_insert" on storage.objects;
create policy "piezas_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'piezas' and (storage.foldername(name))[1] in
    (select workspace_id::text from workspace_members where user_id = auth.uid()));

drop policy if exists "piezas_delete" on storage.objects;
create policy "piezas_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'piezas' and (storage.foldername(name))[1] in
    (select workspace_id::text from workspace_members where user_id = auth.uid()));

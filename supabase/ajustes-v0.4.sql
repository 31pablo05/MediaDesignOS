-- ==========================================================
-- MEDIADESIGN OS — v0.4: tablero del equipo, canal y fotos de perfil
-- Correr UNA vez en Supabase → SQL Editor → Run
-- IMPORTANTE: correrlo ANTES de subir el código nuevo a GitHub.
-- ==========================================================

-- 1) Pedir una tarea al otro: quién la está pidiendo
alter table tasks add column if not exists requested_by uuid references profiles(id);

-- 2) Canal del equipo
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  author_id uuid references profiles(id),
  body text not null,
  pinned boolean not null default false,
  task_id uuid references tasks(id) on delete set null,
  created_at timestamptz default now()
);
alter table messages enable row level security;
drop policy if exists "messages_all" on messages;
create policy "messages_all" on messages for all
  using (is_workspace_member(workspace_id))
  with check (is_workspace_member(workspace_id));

-- 3) Tiempo real para el canal y para los cambios de perfil (fotos)
do $$
declare t text;
begin
  foreach t in array array['messages', 'profiles'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- 4) Fotos de perfil: carpeta pública "avatars"; cada uno sube solo la suya
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatars_select" on storage.objects;
create policy "avatars_select" on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

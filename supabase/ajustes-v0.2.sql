-- ==========================================================
-- MEDIADESIGN OS — Ajuste de seguridad v0.2
-- Correr UNA vez en Supabase → SQL Editor → Run
-- (solo si ya corriste schema.sql antes del 2/12/2026)
-- ==========================================================

-- Fija el search_path de la función del trigger
-- (Supabase lo marca como advertencia en Advisors → Security)
create or replace function set_updated_at() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  new.updated_by = coalesce(auth.uid(), new.updated_by);
  return new;
end; $$;

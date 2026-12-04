-- ==========================================================
-- MEDIADESIGN OS — v0.7: fotos, audios y stickers en el Canal
-- Correr UNA vez en Supabase → SQL Editor → Run. Se puede volver a correr.
-- ==========================================================

-- Tipo de mensaje y datos del adjunto
alter table messages add column if not exists kind text not null default 'text';
alter table messages add column if not exists attachment jsonb;

-- Los audios del Canal se guardan en la misma carpeta privada que las piezas:
-- se agrega audio a los tipos de archivo permitidos
update storage.buckets
  set allowed_mime_types = array['image/*', 'video/*', 'audio/*']
  where id = 'piezas';

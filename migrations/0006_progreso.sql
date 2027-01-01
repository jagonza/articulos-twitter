-- Progreso de lectura para la portada Inicio: % leído en el lector y cuándo se movió por última vez.
-- progress_at va aparte de updated_at porque una importación también cambia updated_at.
-- Aplicar en remoto (con el OK de Javier):
--   npx wrangler d1 execute tweetshelf --remote --file migrations/0006_progreso.sql
ALTER TABLE items ADD COLUMN read_progress INTEGER NOT NULL DEFAULT 0;
ALTER TABLE items ADD COLUMN progress_at TEXT;

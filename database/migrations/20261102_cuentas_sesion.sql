-- Probar primero en una base independiente. Conserva identidades y relaciones.
ALTER TABLE usuarios ADD version_acceso INT UNSIGNED NOT NULL DEFAULT 1;

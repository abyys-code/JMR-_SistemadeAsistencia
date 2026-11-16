-- Ejecutar una sola vez después de respaldo y validación en una base independiente.
-- Antes de ejecutar: SHOW COLUMNS FROM apoderados LIKE 'direccion';
-- Si ya existe, verificar VARCHAR(255) NULL y no ejecutar esta sentencia otra vez.
-- No ejecutar en producción sin autorización explícita.
ALTER TABLE apoderados ADD COLUMN direccion VARCHAR(255) NULL DEFAULT NULL;

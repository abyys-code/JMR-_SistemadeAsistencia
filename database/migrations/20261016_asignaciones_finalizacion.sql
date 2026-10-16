-- Aditiva: conserva asignaciones, claves únicas y horarios históricos.
-- Ejecutar una sola vez; el comando PHP comprueba si ya está aplicada.
ALTER TABLE asignaciones_docentes ADD COLUMN finalizado_en DATETIME NULL DEFAULT NULL;

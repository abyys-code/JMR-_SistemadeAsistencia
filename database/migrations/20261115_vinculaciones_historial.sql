-- Aplicar una sola vez, tras verificar SHOW INDEX FROM matriculas.
-- El esquema anterior usa el índice estudiante_id para UNIQUE(estudiante_id,anio_escolar_id).
-- No reasigna asistencias ni reconstruye cambios históricos sin evidencia.
ALTER TABLE matriculas
 ADD fecha_fin DATE NULL DEFAULT NULL,
 ADD abierta TINYINT GENERATED ALWAYS AS (CASE WHEN fecha_fin IS NULL THEN 1 ELSE NULL END) STORED,
 ADD UNIQUE KEY vinculacion_abierta (estudiante_id,anio_escolar_id,abierta),
 ADD CONSTRAINT chk_vinculacion_fechas CHECK (fecha_fin IS NULL OR fecha_fin >= DATE(fecha_matricula)),
 DROP INDEX estudiante_id;

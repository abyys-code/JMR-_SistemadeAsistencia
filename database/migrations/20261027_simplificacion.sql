-- MIGRACIÓN CONTROLADA (MariaDB 10.4+/MySQL 8): ejecutar sobre una copia verificada antes de actualizar la base en uso.
-- 1. Respaldar la base y comprobar la restauración con las herramientas habituales; no se crea un respaldo automático.
-- 2. Confirmar las tablas/índices de la estructura inspeccionada y la columna asignaciones_docentes.finalizado_en.
-- 3. Seleccionar explícitamente la base de destino, detener escrituras y ejecutar una sola vez este archivo.
-- 4. Comprobar los conteos e IDs históricos; configurar secciones y tutorías en la interfaz antes de habilitar registros nuevos.
-- DDL realiza commit implícito: si una sentencia falla, revisar cuáles se ejecutaron antes de reintentar.
-- No se renombran ni eliminan cursos/asignaciones/horarios con información histórica.
-- Personas.genero conserva su nombre físico para compatibilidad; se presenta como Sexo.
-- No se migran teléfonos ni datos opcionales a NULL, ni se reasignan alumnos entre secciones.
-- El nuevo dato de discapacidad se conserva como desconocido (NULL) para todos los registros anteriores.
-- Aplicar primero en una copia independiente. No contiene DROP TABLE ni elimina filas.
-- Requiere la estructura de sigae_db inspeccionada; no ejecutar dos veces.
ALTER TABLE estudiantes ADD tiene_discapacidad TINYINT(1) NULL DEFAULT NULL,
 ADD tipo_discapacidad VARCHAR(100) NULL DEFAULT NULL,
 ADD CONSTRAINT chk_discapacidad CHECK (tiene_discapacidad IS NULL OR tiene_discapacidad IN (0,1));
CREATE TABLE secciones_periodos (
 seccion_id INT NOT NULL, anio_escolar_id INT NOT NULL, estado TINYINT(1) NOT NULL DEFAULT 1,
 PRIMARY KEY (seccion_id,anio_escolar_id),
 FOREIGN KEY (seccion_id) REFERENCES secciones(id),
 FOREIGN KEY (anio_escolar_id) REFERENCES anios_escolares(id),
 CONSTRAINT chk_seccion_estado CHECK (estado IN (0,1))
) ENGINE=InnoDB;
-- Solo relaciones comprobadas, sin presumir que toda sección existe en todos los años.
INSERT INTO secciones_periodos (seccion_id,anio_escolar_id)
 SELECT seccion_id,anio_escolar_id FROM matriculas
 UNION SELECT seccion_id,anio_escolar_id FROM tutorias
 UNION SELECT seccion_id,anio_escolar_id FROM asignaciones_docentes;
ALTER TABLE tutorias ADD finalizado_en DATETIME NULL DEFAULT NULL,
 ADD vigente TINYINT GENERATED ALWAYS AS (CASE WHEN finalizado_en IS NULL THEN 1 ELSE NULL END) STORED,
 ADD UNIQUE KEY tutor_seccion_vigente (seccion_id,anio_escolar_id,vigente),
 DROP INDEX seccion_id;
-- El índice anterior se reemplaza para admitir historial y un único tutor vigente por aula/año.
ALTER TABLE tutorias ADD CONSTRAINT fk_tutoria_periodo FOREIGN KEY (seccion_id,anio_escolar_id) REFERENCES secciones_periodos(seccion_id,anio_escolar_id);
ALTER TABLE matriculas ADD CONSTRAINT fk_matricula_periodo FOREIGN KEY (seccion_id,anio_escolar_id) REFERENCES secciones_periodos(seccion_id,anio_escolar_id);
-- Catálogos fijos. Los nombres existentes se conservan, sin cambiar IDs ni relaciones.
INSERT IGNORE INTO niveles(nombre) VALUES ('Primaria'),('Secundaria');
INSERT IGNORE INTO grados(nivel_id,nombre)
 SELECT n.id,x.nombre FROM niveles n JOIN (
 SELECT '1er Grado' AS nombre,1 AS ordinal UNION ALL SELECT '2do Grado',2
 UNION ALL SELECT '3er Grado',3 UNION ALL SELECT '4to Grado',4
 UNION ALL SELECT '5to Grado',5 UNION ALL SELECT '6to Grado',6
 ) x ON x.ordinal<=CASE n.nombre WHEN 'Primaria' THEN 6 WHEN 'Secundaria' THEN 5 ELSE 0 END;
-- cursos, asignaciones_docentes y horarios_clase conservan datos históricos y sus FKs.
-- Ya no conceden acceso a asistencia ni tienen gestión de escritura en la API.
-- No se convierten automáticamente en tutorías: debe asignarlas el administrador.

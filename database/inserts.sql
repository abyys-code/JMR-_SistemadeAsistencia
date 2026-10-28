-- ==========================================
-- INSERTS DE ROLES INICIALES
-- ==========================================
INSERT INTO roles (nombre, descripcion) VALUES 
('Administrador', 'Control total del sistema y configuraciones generales'),
('Docente', 'Gestion de notas, asistencia y asignaciones academicas'),
('Auxiliar', 'Control de asistencia, disciplina y puertas');

-- ==========================================
-- INSERTS DE PERSONAS Y USUARIOS DE PRUEBA
-- ==========================================

-- 1. ADMINISTRADOR
INSERT INTO personas (nombres, apellidos, genero, tipo_documento, numero_documento, correo, telefono) 
VALUES ('MarcoAntonio', 'Mamani', 'Masculino', 'DNI', '00000000', 'marcoantoniomm@juanmariarejas.edu.pe', '953526211');

INSERT INTO usuarios (persona_id, rol_id, username, password_hash, estado) 
VALUES (LAST_INSERT_ID(), (SELECT id FROM roles WHERE nombre = 'Administrador'), 'admin', '$2y$10$TKh8H1.PfQx37YgCzwiKb.KjNyWgaHb9cbcoQgdIVFlYg7B77UdFm', TRUE);


-- 3. DOCENTE
INSERT INTO personas (nombres, apellidos, genero, tipo_documento, numero_documento, correo, telefono) 
VALUES ('Juan Carlos', 'Carrillo', 'Masculino', 'DNI', '30000003', 'juancarlosc@juanmariarejas.edu.pe', '987654323');

INSERT INTO usuarios (persona_id, rol_id, username, password_hash, estado) 
VALUES (LAST_INSERT_ID(), (SELECT id FROM roles WHERE nombre = 'Docente'), 'juancarlos', '$2y$10$TKh8H1.PfQx37YgCzwiKb.KjNyWgaHb9cbcoQgdIVFlYg7B77UdFm', TRUE);


-- 4. AUXILIAR
INSERT INTO personas (nombres, apellidos, genero, tipo_documento, numero_documento, correo, telefono) 
VALUES ('Ana Lucia', 'Paredes Castro', 'Femenino', 'DNI', '40000004', 'auxiliar@juanmariarejas.edu.pe', '987654324');

INSERT INTO usuarios (persona_id, rol_id, username, password_hash, estado) 
VALUES (LAST_INSERT_ID(), (SELECT id FROM roles WHERE nombre = 'Auxiliar'), 'aparedes', '$2y$10$TKh8H1.PfQx37YgCzwiKb.KjNyWgaHb9cbcoQgdIVFlYg7B77UdFm', TRUE);

USE sigae_db;

-- ==========================================
-- 1. USUARIOS ADICIONALES (Docente Extra)
-- ==========================================
INSERT INTO personas (nombres, apellidos, genero, tipo_documento, numero_documento, correo, telefono) 
VALUES ('Luis Alberto', 'Quispe', 'Masculino', 'DNI', '30000033', 'lquispe@juanmariarejas.edu.pe', '987654333');

INSERT INTO usuarios (persona_id, rol_id, username, password_hash, estado) 
VALUES (LAST_INSERT_ID(), (SELECT id FROM roles WHERE nombre = 'Docente'), 'lquispe', '$2y$10$TKh8H1.PfQx37YgCzwiKb.KjNyWgaHb9cbcoQgdIVFlYg7B77UdFm', TRUE);


-- ==========================================
-- 2. ESTRUCTURA ESCOLAR (Niveles, Grados, Secciones, Años)
-- ==========================================

-- Niveles (2 registros principales)
INSERT IGNORE INTO niveles (nombre) VALUES 
('Primaria'), 
('Secundaria');

-- Grados (3 registros)
INSERT IGNORE INTO grados (nivel_id, nombre) VALUES 
(2, '1er Grado'),
(2, '2do Grado'),
(2, '3er Grado');

-- Secciones (3 registros: Solo secciones A y B distribuidas en los grados)
INSERT IGNORE INTO secciones (grado_id, nombre) VALUES 
(1, 'A'), 
(1, 'B'), 
(2, 'A');

-- Años escolares (3 registros)
INSERT IGNORE INTO anios_escolares (anio, fecha_inicio, fecha_fin, estado) VALUES 
(2024, '2024-03-01', '2024-12-20', FALSE),
(2025, '2025-03-01', '2025-12-19', FALSE),
(2026, '2026-03-02', '2026-12-18', TRUE);


-- ==========================================
-- 3. ESTUDIANTES Y FAMILIAS
-- ==========================================

-- Estudiantes (3 personas + 3 estudiantes)
INSERT INTO personas (nombres, apellidos, genero, tipo_documento, numero_documento, correo, telefono) 
VALUES ('Mateo', 'Mamani Quispe', 'Masculino', 'DNI', '70000001', 'mateo@estudiante.edu.pe', NULL);
INSERT INTO estudiantes (persona_id, codigo_estudiante, estado) VALUES (LAST_INSERT_ID(), 'EST-2026-001', 'ACTIVO');

INSERT INTO personas (nombres, apellidos, genero, tipo_documento, numero_documento, correo, telefono) 
VALUES ('Lucia', 'Torres Perez', 'Femenino', 'DNI', '70000002', 'lucia@estudiante.edu.pe', NULL);
INSERT INTO estudiantes (persona_id, codigo_estudiante, estado) VALUES (LAST_INSERT_ID(), 'EST-2026-002', 'ACTIVO');

INSERT INTO personas (nombres, apellidos, genero, tipo_documento, numero_documento, correo, telefono) 
VALUES ('Carlos', 'Gomez Ruiz', 'Masculino', 'DNI', '70000003', 'carlos@estudiante.edu.pe', NULL);
INSERT INTO estudiantes (persona_id, codigo_estudiante, estado) VALUES (LAST_INSERT_ID(), 'EST-2026-003', 'ACTIVO');

-- Apoderados (3 personas + 3 apoderados)
INSERT INTO personas (nombres, apellidos, genero, tipo_documento, numero_documento, correo, telefono) 
VALUES ('Rosa', 'Quispe Ramos', 'Femenino', 'DNI', '40001111', 'rosa.q@gmail.com', '911222333');
INSERT INTO apoderados (persona_id) VALUES (LAST_INSERT_ID());

INSERT INTO personas (nombres, apellidos, genero, tipo_documento, numero_documento, correo, telefono) 
VALUES ('Pedro', 'Torres Salas', 'Masculino', 'DNI', '40002222', 'pedro.t@gmail.com', '922333444');
INSERT INTO apoderados (persona_id) VALUES (LAST_INSERT_ID());

INSERT INTO personas (nombres, apellidos, genero, tipo_documento, numero_documento, correo, telefono) 
VALUES ('Carmen', 'Ruiz Vega', 'Femenino', 'DNI', '40003333', 'carmen.r@gmail.com', '933444555');
INSERT INTO apoderados (persona_id) VALUES (LAST_INSERT_ID());

-- Relación Estudiante - Apoderado (3 registros)
INSERT INTO estudiante_apoderado (estudiante_id, apoderado_id, parentesco, es_principal) VALUES 
(1, 1, 'Madre', TRUE),
(2, 2, 'Padre', TRUE),
(3, 3, 'Madre', TRUE);

-- Matrículas (3 registros para el año 2026)
INSERT INTO matriculas (estudiante_id, seccion_id, anio_escolar_id, estado) VALUES 
(1, 1, 3, 'MATRICULADO'),
(2, 1, 3, 'MATRICULADO'),
(3, 2, 3, 'MATRICULADO');


-- ==========================================
-- 4. DOCENTES Y HORARIOS
-- ==========================================

-- Cursos (3 registros específicos solicitados)
INSERT IGNORE INTO cursos (nombre, nivel_id) VALUES 
('Matemáticas', 2),
('Comunicación', 2),
('Ciencias Sociales', 2);

-- Asignaciones Docentes (3 registros)
INSERT INTO asignaciones_docentes (usuario_id, curso_id, seccion_id, anio_escolar_id) VALUES 
((SELECT id FROM usuarios WHERE username = 'juancarlos'), 1, 1, 3),
((SELECT id FROM usuarios WHERE username = 'juancarlos'), 2, 1, 3),
((SELECT id FROM usuarios WHERE username = 'lquispe'), 3, 1, 3);

-- Tutorías (3 registros)
INSERT INTO tutorias (usuario_id, seccion_id, anio_escolar_id) VALUES 
((SELECT id FROM usuarios WHERE username = 'juancarlos'), 1, 3),
((SELECT id FROM usuarios WHERE username = 'lquispe'), 2, 3),
((SELECT id FROM usuarios WHERE username = 'lquispe'), 3, 3);

-- Horarios de Clase (3 registros)
INSERT INTO horarios_clase (asignacion_docente_id, dia_semana, hora_inicio, hora_fin) VALUES 
(1, 1, '08:00:00', '09:30:00'),
(1, 3, '08:00:00', '09:30:00'),
(2, 2, '10:00:00', '11:30:00');


-- ==========================================
-- 5. ASISTENCIA ESCOLAR
-- ==========================================

-- Calendario Escolar (3 registros)
INSERT INTO calendario_escolar (anio_escolar_id, fecha, modalidad, descripcion) VALUES 
(3, '2026-03-02', 'PRESENCIAL', 'Inicio de clases'),
(3, '2026-03-03', 'PRESENCIAL', 'Clases regulares'),
(3, '2026-03-04', 'PRESENCIAL', 'Clases regulares');

-- Configuración de Horarios (2 registros para los niveles existentes)
INSERT INTO configuracion_horarios (nivel_id, anio_escolar_id, fecha_inicio, fecha_fin, hora_entrada, hora_limite_tolerancia, hora_cierre_asistencia) VALUES 
(1, 3, '2026-03-02', '2026-12-18', '08:00:00', '08:15:00', '08:45:00'),
(2, 3, '2026-03-02', '2026-12-18', '07:30:00', '07:45:00', '08:15:00');

-- Códigos QR (3 registros)
INSERT INTO codigos_qr (estudiante_id, codigo_hash, activo) VALUES 
(1, 'HASH_QR_ESTUDIANTE_001_ABC', TRUE),
(2, 'HASH_QR_ESTUDIANTE_002_DEF', TRUE),
(3, 'HASH_QR_ESTUDIANTE_003_GHI', TRUE);

-- Asistencias (3 registros)
INSERT INTO asistencias (matricula_id, calendario_escolar_id, estado, tipo_registro, registrado_por_usuario_id, hora_ingreso) VALUES 
(1, 1, 'PUNTUAL', 'QR', (SELECT id FROM usuarios WHERE username = 'aparedes'), '2026-03-02 07:40:00'),
(2, 1, 'TARDANZA', 'QR', (SELECT id FROM usuarios WHERE username = 'aparedes'), '2026-03-02 08:05:00'),
(3, 1, 'AUSENTE', 'MANUAL', (SELECT id FROM usuarios WHERE username = 'aparedes'), NULL);

-- Justificaciones (3 registros)
INSERT INTO justificaciones (asistencia_id, motivo, documento_referencia, registrado_por_usuario_id) VALUES 
(2, 'Tráfico vehicular pesado en la zona norte', 'CARTA_EXCUSA_01.pdf', (SELECT id FROM usuarios WHERE username = 'aparedes')),
(3, 'Cita médica pediátrica programada', 'CERTIFICADO_MEDICO_02.pdf', (SELECT id FROM usuarios WHERE username = 'admin')),
(1, 'Aviso previo por motivo familiar', 'SOLICITUD_03.pdf', (SELECT id FROM usuarios WHERE username = 'admin'));
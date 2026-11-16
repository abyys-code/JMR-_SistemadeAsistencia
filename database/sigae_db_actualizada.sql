
-- Ejecutar sobre una base NUEVA y vacía previamente seleccionada.
-- Este archivo no selecciona ni reemplaza sigae_db.

-- ==========================================
-- 1. MODULO DE USUARIOS Y ACCESO
-- ==========================================

CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    descripcion TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE personas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    genero VARCHAR(20),
    tipo_documento VARCHAR(20) NOT NULL,
    numero_documento VARCHAR(20) NOT NULL UNIQUE,
    correo VARCHAR(100),
    telefono VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    persona_id INT NOT NULL UNIQUE,
    rol_id INT NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    estado BOOLEAN DEFAULT TRUE,
    version_acceso INT UNSIGNED NOT NULL DEFAULT 1,
    ultimo_acceso_en DATETIME NULL DEFAULT NULL,

    FOREIGN KEY (persona_id) REFERENCES personas(id),
    FOREIGN KEY (rol_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 2. MODULO DE ESTRUCTURA ESCOLAR
-- ==========================================

CREATE TABLE niveles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE grados (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nivel_id INT NOT NULL,
    nombre VARCHAR(50) NOT NULL,

    FOREIGN KEY (nivel_id) REFERENCES niveles(id),
    UNIQUE (nivel_id, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE secciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grado_id INT NOT NULL,
    nombre VARCHAR(10) NOT NULL,

    FOREIGN KEY (grado_id) REFERENCES grados(id),
    UNIQUE (grado_id, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE anios_escolares (
    id INT AUTO_INCREMENT PRIMARY KEY,
    anio INT NOT NULL UNIQUE,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,
    estado BOOLEAN DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 3. MODULO DE ESTUDIANTES Y FAMILIAS
-- ==========================================

CREATE TABLE estudiantes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    persona_id INT NOT NULL UNIQUE,
    codigo_estudiante VARCHAR(20) NOT NULL UNIQUE,
    estado VARCHAR(20) DEFAULT 'ACTIVO',

    FOREIGN KEY (persona_id) REFERENCES personas(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE apoderados (
    id INT AUTO_INCREMENT PRIMARY KEY,
    direccion VARCHAR(255) NULL DEFAULT NULL,
    persona_id INT NOT NULL UNIQUE,

    FOREIGN KEY (persona_id) REFERENCES personas(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE estudiante_apoderado (
    id INT AUTO_INCREMENT PRIMARY KEY,
    estudiante_id INT NOT NULL,
    apoderado_id INT NOT NULL,
    parentesco VARCHAR(50) NOT NULL,
    es_principal BOOLEAN DEFAULT FALSE,

    FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
    FOREIGN KEY (apoderado_id) REFERENCES apoderados(id),

    UNIQUE (estudiante_id, apoderado_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE matriculas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    estudiante_id INT NOT NULL,
    seccion_id INT NOT NULL,
    anio_escolar_id INT NOT NULL,
    fecha_matricula TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(20) DEFAULT 'MATRICULADO',

    FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
    FOREIGN KEY (seccion_id) REFERENCES secciones(id),
    FOREIGN KEY (anio_escolar_id) REFERENCES anios_escolares(id),

    fecha_fin DATE NULL DEFAULT NULL,
    abierta TINYINT GENERATED ALWAYS AS (CASE WHEN fecha_fin IS NULL THEN 1 ELSE NULL END) STORED,
    UNIQUE KEY vinculacion_abierta (estudiante_id,anio_escolar_id,abierta),
    CONSTRAINT chk_vinculacion_fechas CHECK (fecha_fin IS NULL OR fecha_fin >= DATE(fecha_matricula))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 4. MODULO DE DOCENTES Y HORARIOS
-- ==========================================

CREATE TABLE cursos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    nivel_id INT NOT NULL,

    FOREIGN KEY (nivel_id) REFERENCES niveles(id),
    UNIQUE (nivel_id, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE asignaciones_docentes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    curso_id INT NOT NULL,
    finalizado_en DATETIME DEFAULT NULL,
    seccion_id INT NOT NULL,
    anio_escolar_id INT NOT NULL,

    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (curso_id) REFERENCES cursos(id),
    FOREIGN KEY (seccion_id) REFERENCES secciones(id),
    FOREIGN KEY (anio_escolar_id) REFERENCES anios_escolares(id),

    UNIQUE (
        usuario_id,
        curso_id,
        seccion_id,
        anio_escolar_id
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE tutorias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    seccion_id INT NOT NULL,
    anio_escolar_id INT NOT NULL,

    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (seccion_id) REFERENCES secciones(id),
    FOREIGN KEY (anio_escolar_id) REFERENCES anios_escolares(id),

    UNIQUE (seccion_id, anio_escolar_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE horarios_clase (
    id INT AUTO_INCREMENT PRIMARY KEY,
    asignacion_docente_id INT NOT NULL,
    dia_semana TINYINT NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,

    FOREIGN KEY (asignacion_docente_id)
        REFERENCES asignaciones_docentes(id),

    UNIQUE (
        asignacion_docente_id,
        dia_semana,
        hora_inicio
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 5. MODULO DE ASISTENCIA ESCOLAR
-- ==========================================

CREATE TABLE calendario_escolar (
    id INT AUTO_INCREMENT PRIMARY KEY,
    anio_escolar_id INT NOT NULL,
    fecha DATE NOT NULL UNIQUE,
    modalidad VARCHAR(20) NOT NULL DEFAULT 'PRESENCIAL',
    descripcion VARCHAR(100),

    FOREIGN KEY (anio_escolar_id)
        REFERENCES anios_escolares(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE configuracion_horarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nivel_id INT NOT NULL,
    anio_escolar_id INT NOT NULL,

    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,

    hora_entrada TIME NOT NULL,
    hora_limite_tolerancia TIME NOT NULL,
    hora_cierre_asistencia TIME NOT NULL,

    FOREIGN KEY (nivel_id) REFERENCES niveles(id),
    FOREIGN KEY (anio_escolar_id)
        REFERENCES anios_escolares(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE codigos_qr (
    id INT AUTO_INCREMENT PRIMARY KEY,
    estudiante_id INT NOT NULL,
    codigo_hash VARCHAR(255) NOT NULL UNIQUE,
    activo BOOLEAN DEFAULT TRUE,
    generado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    desactivado_en DATETIME DEFAULT NULL,

    FOREIGN KEY (estudiante_id)
        REFERENCES estudiantes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE asistencias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    matricula_id INT NOT NULL,
    calendario_escolar_id INT NOT NULL,

    estado VARCHAR(20) NOT NULL,
    estado_anterior VARCHAR(20) DEFAULT NULL,

    tipo_registro VARCHAR(30) NOT NULL,
    registrado_por_usuario_id INT DEFAULT NULL,

    hora_ingreso DATETIME DEFAULT NULL,
    fecha_hora_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_hora_actualizacion DATETIME DEFAULT NULL,

    FOREIGN KEY (matricula_id)
        REFERENCES matriculas(id),

    FOREIGN KEY (calendario_escolar_id)
        REFERENCES calendario_escolar(id),

    FOREIGN KEY (registrado_por_usuario_id)
        REFERENCES usuarios(id),

    UNIQUE (matricula_id, calendario_escolar_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE justificaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    asistencia_id INT NOT NULL UNIQUE,

    motivo TEXT,
    documento_referencia VARCHAR(100),

    registrado_por_usuario_id INT NOT NULL,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (asistencia_id)
        REFERENCES asistencias(id),

    FOREIGN KEY (registrado_por_usuario_id)
        REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Solo relaciones comprobadas, sin presumir que toda sección existe en todos los años.
-- Base nueva: todavía no hay periodos académicos ni matrículas.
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

INSERT INTO roles(nombre,descripcion) VALUES ('ADMINISTRADOR','Administración institucional'),('AUXILIAR','Registro general de asistencia'),('DOCENTE','Registro de sus secciones asignadas');

-- Aplicar una sola vez, primero en una base independiente.
-- Solo añade trazabilidad e idempotencia. No modifica asistencias históricas.
CREATE TABLE operaciones_qr (
    operacion_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    usuario_id INT NOT NULL,
    codigo_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    capturado_en DATETIME(3) NOT NULL,
    recibido_en DATETIME(3) NOT NULL,
    asistencia_id INT NOT NULL,
    resultado_json TEXT NOT NULL,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (asistencia_id) REFERENCES asistencias(id),
    INDEX operaciones_qr_recepcion (recibido_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ESQUEMA LEGADO: referencia histórica de instalaciones previas.
-- Para una instalación nueva de la versión actual usar sigae_db_actualizada.sql sobre una base vacía.
-- Para actualizar datos existentes seguir migrations/20261027_simplificacion.sql.

CREATE DATABASE IF NOT EXISTS sigae_db
CHARACTER SET utf8mb4;

USE sigae_db;

-- ==========================================
-- 1. MODULO DE USUARIOS Y ACCESO
-- ==========================================

CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    descripcion TEXT
);

CREATE TABLE personas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    genero VARCHAR(20),
    tipo_documento VARCHAR(20) NOT NULL,
    numero_documento VARCHAR(20) NOT NULL UNIQUE,
    correo VARCHAR(100),
    telefono VARCHAR(20)
);

CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    persona_id INT NOT NULL UNIQUE,
    rol_id INT NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    estado BOOLEAN DEFAULT TRUE,

    FOREIGN KEY (persona_id) REFERENCES personas(id),
    FOREIGN KEY (rol_id) REFERENCES roles(id)
);

-- ==========================================
-- 2. MODULO DE ESTRUCTURA ESCOLAR
-- ==========================================

CREATE TABLE niveles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE grados (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nivel_id INT NOT NULL,
    nombre VARCHAR(50) NOT NULL,

    FOREIGN KEY (nivel_id) REFERENCES niveles(id),
    UNIQUE (nivel_id, nombre)
);

CREATE TABLE secciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grado_id INT NOT NULL,
    nombre VARCHAR(10) NOT NULL,

    FOREIGN KEY (grado_id) REFERENCES grados(id),
    UNIQUE (grado_id, nombre)
);

CREATE TABLE anios_escolares (
    id INT AUTO_INCREMENT PRIMARY KEY,
    anio INT NOT NULL UNIQUE,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,
    estado BOOLEAN DEFAULT TRUE
);

-- ==========================================
-- 3. MODULO DE ESTUDIANTES Y FAMILIAS
-- ==========================================

CREATE TABLE estudiantes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    persona_id INT NOT NULL UNIQUE,
    codigo_estudiante VARCHAR(20) NOT NULL UNIQUE,
    estado VARCHAR(20) DEFAULT 'ACTIVO',

    FOREIGN KEY (persona_id) REFERENCES personas(id)
);

CREATE TABLE apoderados (
    id INT AUTO_INCREMENT PRIMARY KEY,
    persona_id INT NOT NULL UNIQUE,

    FOREIGN KEY (persona_id) REFERENCES personas(id)
);

CREATE TABLE estudiante_apoderado (
    id INT AUTO_INCREMENT PRIMARY KEY,
    estudiante_id INT NOT NULL,
    apoderado_id INT NOT NULL,
    parentesco VARCHAR(50) NOT NULL,
    es_principal BOOLEAN DEFAULT FALSE,

    FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
    FOREIGN KEY (apoderado_id) REFERENCES apoderados(id),

    UNIQUE (estudiante_id, apoderado_id)
);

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

    UNIQUE (estudiante_id, anio_escolar_id)
);

-- ==========================================
-- 4. MODULO DE DOCENTES Y HORARIOS
-- ==========================================

CREATE TABLE cursos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    nivel_id INT NOT NULL,

    FOREIGN KEY (nivel_id) REFERENCES niveles(id),
    UNIQUE (nivel_id, nombre)
);

CREATE TABLE asignaciones_docentes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    curso_id INT NOT NULL,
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
);

CREATE TABLE tutorias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    seccion_id INT NOT NULL,
    anio_escolar_id INT NOT NULL,

    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (seccion_id) REFERENCES secciones(id),
    FOREIGN KEY (anio_escolar_id) REFERENCES anios_escolares(id),

    UNIQUE (seccion_id, anio_escolar_id)
);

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
);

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
);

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
);

CREATE TABLE codigos_qr (
    id INT AUTO_INCREMENT PRIMARY KEY,
    estudiante_id INT NOT NULL,
    codigo_hash VARCHAR(255) NOT NULL UNIQUE,
    activo BOOLEAN DEFAULT TRUE,
    generado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    desactivado_en DATETIME DEFAULT NULL,

    FOREIGN KEY (estudiante_id)
        REFERENCES estudiantes(id)
);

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
);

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
);

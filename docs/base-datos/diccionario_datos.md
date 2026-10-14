# Diccionario de Datos del Sistema SIGAE

**Base de Datos:** `sigae_db`  
**Juego de Caracteres:** `utf8mb4`  
**Referencia DDL:** `database/bd.sql`  

---

## 1. Módulo de Usuarios y Acceso
- **`roles`**: Almacena los perfiles de usuario (`ADMINISTRADOR`, `AUXILIAR`, `DOCENTE`).
- **`personas`**: Centraliza los datos personales (nombres, apellidos, documento de identidad, correo, teléfono).
- **`usuarios`**: Cuentas de acceso al sistema vinculadas a una persona y rol (almacena `password_hash` y estado).

## 2. Módulo de Estructura Escolar
- **`niveles`**: Niveles formativos (`Primaria`, `Secundaria`).
- **`grados`**: Grados pertenecientes a un nivel (ej. 1°, 2°, 3°, etc.).
- **`secciones`**: Secciones dentro de un grado (ej. 'A', 'B').
- **`anios_escolares`**: Periodos lectivos anuales con fecha de inicio, fin y estado activo.

## 3. Módulo de Estudiantes y Familias
- **`estudiantes`**: Información académica del alumno, código de estudiante y estado.
- **`apoderados`**: Registro de padres o tutores legales.
- **`estudiante_apoderado`**: Relación estudiante-apoderado con parentesco e indicador de contacto principal.
- **`matriculas`**: Asignación de un estudiante a una sección específica durante un año escolar determinado.

## 4. Módulo de Docentes y Horarios
- **`cursos`**: Áreas curriculares asociadas a un nivel.
- **`asignaciones_docentes`**: Vinculación de un docente (usuario) con un curso, sección y año escolar.
- **`tutorias`**: Docente responsable de la tutoría de una sección.
- **`horarios_clase`**: Días de la semana y horas de clase para cada asignación docente.

## 5. Módulo de Asistencia Escolar
- **`calendario_escolar`**: Registro diario que define la modalidad (`PRESENCIAL`, `VIRTUAL`, `SIN_CLASES`) y descripción de feriados o eventos.
- **`configuracion_horarios`**: Horarios institucionales por nivel y año (hora de entrada, tolerancia/tardanza y cierre de asistencia para faltas automáticas).
- **`codigos_qr`**: Hash único generado para el código QR de cada estudiante de secundaria.
- **`asistencias`**: Registro diario por matrícula y fecha de calendario (`PRESENTE`, `TARDANZA`, `FALTA`, `JUSTIFICADO`) junto con el método de captura (`QR`, `MANUAL`, `DOCENTE`).
- **`justificaciones`**: Sustento formal de faltas o tardanzas con motivo, documento y usuario responsable del registro.

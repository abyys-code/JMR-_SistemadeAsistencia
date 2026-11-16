# Análisis de la estructura escolar de SIGAE

**Alcance de la revisión:** código de la rama `mejoras-noviembre` y consultas **de solo lectura** (`SHOW CREATE TABLE` y agregados) a la base local `sigae_db_actualizada`, el 16/11/2026. No se ejecutaron escrituras, migraciones ni pruebas que alteren datos. Los nombres `matriculas`, `fecha_matricula` y `MATRICULADO` se conservan aquí porque son identificadores físicos del sistema; funcionalmente describen la vinculación de un estudiante con una sección y un año, no un proceso administrativo de matrícula.

## Respuesta a la duda principal

Una sección tiene **un registro base único por combinación de grado y nombre** en `secciones`. No se crea una copia de ese registro por cada año escolar. El mismo `secciones.id` se vincula a cada año en `secciones_periodos`, cuya clave primaria es `(seccion_id, anio_escolar_id)`. Por tanto, puede existir una sección llamada `A` en varios grados, pero MySQL impide dos filas `A` para **el mismo grado**. Una sección `A` de un mismo grado puede participar en 2026 y 2027 con el **mismo ID de sección** y dos vínculos de periodo distintos.

La unicidad no es global por nombre ni específica del año. El nivel queda determinado indirectamente por `secciones.grado_id → grados.nivel_id`.

## Tablas y relaciones verificadas

| Tabla | Campos relevantes y clave | Unicidad y relaciones efectivas |
| --- | --- | --- |
| `niveles` | `id` PK, `nombre` `VARCHAR(50)` | `UNIQUE(nombre)`. La interfaz trabaja con Primaria y Secundaria. |
| `grados` | `id` PK, `nivel_id` FK, `nombre` `VARCHAR(50)` | `UNIQUE(nivel_id, nombre)`; un nombre de grado puede repetirse en niveles distintos. |
| `secciones` | `id` PK, `grado_id` FK, `nombre` `VARCHAR(10)` | `UNIQUE(grado_id, nombre)`. No tiene `anio_escolar_id` ni estado propio. |
| `anios_escolares` | `id` PK, `anio` entero, `fecha_inicio`, `fecha_fin`, `estado` | `UNIQUE(anio)`; `estado` indica si el año está abierto, sujeto también a sus fechas. |
| `secciones_periodos` | `seccion_id` FK, `anio_escolar_id` FK, `estado` | PK compuesta `(seccion_id, anio_escolar_id)`. `estado=1` indica sección habilitada para ese año; `0`, retirada en ese año. Una sección puede tener cero o un vínculo con cada año. |
| `matriculas` | `id` PK, `estudiante_id`, `seccion_id`, `anio_escolar_id`, `fecha_matricula`, `fecha_fin`, `estado` | FK compuesta `(seccion_id, anio_escolar_id)` a `secciones_periodos`; `vinculacion_abierta` limita a una vinculación sin `fecha_fin` por estudiante y año. |
| `tutorias` | `id` PK, `usuario_id`, `seccion_id`, `anio_escolar_id`, `finalizado_en`, `vigente` | FK compuesta al periodo de la sección; índice único `tutor_seccion_vigente`. La particularidad del índice local se explica en Observaciones. |
| `asistencias` | `id` PK, `matricula_id`, `calendario_escolar_id`, estado y tiempos | FK a la vinculación concreta; `UNIQUE(matricula_id, calendario_escolar_id)`. La sección de un registro se obtiene mediante esa vinculación. |

Cadena principal: `niveles (1) → grados (N) → secciones (N) → secciones_periodos (N por años)`. `anios_escolares` aporta el otro lado de `secciones_periodos`. Las tablas `matriculas` y `tutorias` guardan tanto la sección como el año; `calendario_escolar` asocia cada fecha lectiva a un año. Fuentes: `database/sigae_db_actualizada.sql:44-75,110-170,190-239,283-298` y los `SHOW CREATE TABLE` de la base local.

La colación de estas tablas es `utf8mb4_unicode_ci`; la comparación de nombres en el índice único sigue esa colación. No hay una clave única independiente sobre `secciones.nombre`.

## Cómo se crean y habilitan secciones

La ruta del administrador es `#/estructura` (`frontend/src/router/routes.js:16`). `EstructuraPage.js:7-23` carga `GET /api/academico/catalogos`, presenta los 11 grados fijos y casillas `A`, `B` y `Única` por año. Al marcar `Única`, desmarca `A`/`B`, y viceversa. El botón de copia del año anterior **solo prepara un borrador**; no escribe hasta pulsar Guardar. La página impide editar un año cerrado, terminado o con esquema sin actualizar. Los niveles y grados no se editan desde esta pantalla; un año nuevo habilita los grados institucionales faltantes mediante `Academic::ensureGrades()`, pero no crea automáticamente vínculos de secciones (`backend/app/Models/Academic.php:143-176,226-235`).

El guardado ordinario llama `POST /api/academico/secciones/configurar` (`frontend/src/services/academicService.js:3-6`, `backend/routes/api.php:33-40`). `AcademicController` exige rol **ADMINISTRADOR**; la API de escritura conserva su manejo general de sesión/CSRF. `Academic::configureSections()` exige el esquema actualizado y un año abierto no vencido, comprueba la revisión de la configuración para evitar guardar sobre cambios concurrentes, recibe exactamente 11 grados no repetidos, valida su pertenencia a Primaria/Secundaria y que `Única` no coexista con `A` o `B` en un mismo grado/año. Para cada nombre busca primero `(grado_id, nombre)` bajo bloqueo; **reutiliza el ID si existe** y, de no existir, inserta en `secciones`. Luego crea o actualiza `(seccion_id, anio_escolar_id, estado)` con `ON DUPLICATE KEY UPDATE`. La transacción revierte el conjunto si falla; un conflicto de índice/FK se traduce a 409 (`Academic.php:45-69,242-275`). No existe un control de duplicación basado solo en la interfaz: los índices de MySQL y el backend son la protección definitiva.

Si se intenta retirar mediante este guardado masivo una sección/año que ya aparece en `matriculas`, `tutorias` o `asignaciones_docentes`, el backend rechaza la operación (409), incluso si esas relaciones son históricas (`Academic.php:265-270`). No elimina el registro base ni sus relaciones. En el repositorio también permanecen las rutas genéricas `POST/PUT /api/academico/secciones`; `Academic::saveSectionPeriod()` reutiliza la misma sección base, pero solo acepta nombres `A` o `B` y tiene una comprobación de retiro distinta, indicada en Observaciones (`Academic.php:201-225`). La pantalla principal no usa esas rutas para las casillas.

## Ejemplos de identidad y años

Ejemplo **real de la base local**: `secciones.id=5` es `Primaria · 5to Grado · A`. Hay un vínculo de esa misma fila con 2026 y otro con 2027. `secciones.id=10` es `Secundaria · 1er Grado · A`, distinto ID porque pertenece a otro grado. No existen dos filas con el mismo `(grado_id, nombre)`.

```sql
-- Consulta de lectura: muestra la identidad estable y sus periodos.
SELECT s.id AS seccion_id, n.nombre AS nivel, g.nombre AS grado,
       s.nombre AS seccion, y.anio, sp.estado
FROM secciones s
JOIN grados g ON g.id = s.grado_id
JOIN niveles n ON n.id = g.nivel_id
LEFT JOIN secciones_periodos sp ON sp.seccion_id = s.id
LEFT JOIN anios_escolares y ON y.id = sp.anio_escolar_id
WHERE s.id IN (5, 10)
ORDER BY s.id, y.anio;

-- Verificación de duplicados del registro base; en la base local devuelve cero filas.
SELECT grado_id, nombre, COUNT(*) AS cantidad
FROM secciones
GROUP BY grado_id, nombre
HAVING COUNT(*) > 1;
```

Registrar `A` otra vez en **el mismo grado y el mismo año** no debe insertar una segunda fila: el backend encuentra la existente y la PK de `secciones_periodos` mantiene un solo vínculo. Habilitarla en **otro año** tampoco duplica `secciones`: añade o actualiza el vínculo de ese año. Registrar `A` en **otro grado**, incluso del mismo nivel, utiliza otro `secciones.id`. Registrar `A` y `B` en un grado genera dos IDs distintos; `Única` es un nombre de sección distinto, pero su coexistencia activa con `A`/`B` en el mismo grado/año está prohibida por la validación de configuración.

## Dependencias en otros módulos

- **Registro y ubicación de estudiantes:** el formulario selecciona año → nivel → grado → sección y solo ofrece secciones habilitadas para ese año (`frontend/src/pages/estudiantes/StudentForm.js:36,56-58`). `Student::academic()` valida que los IDs formen la cadena correcta y, con el esquema actual, que exista el vínculo activo de periodo (`backend/app/Models/Student.php:133-140`). La importación también exige una sección inequívoca habilitada (`backend/app/Services/StudentImport.php:82-88`). La tabla física `matriculas` conserva esa ubicación. Un cambio de sección dentro del año cierra la vinculación anterior en `fecha_fin` e inserta otra con nuevo `seccion_id`; no reasigna asistencias previas (`Student.php:84-99`).
- **Tutorías docentes:** el formulario de usuarios puede asociar una tutoría, pero `User::syncTutoria()` verifica año abierto, docente, nivel y vínculo de sección habilitado. Consulta si existe otro tutor no finalizado, finaliza la tutoría anterior del docente en ese nivel e inserta la nueva (`backend/app/Models/User.php:201-223`). Las consultas del docente usan `tutorias` por `(seccion_id, anio_escolar_id)` y, en el esquema actualizado, `finalizado_en IS NULL` (`Attendance.php:30-32`; `Student.php:72-80`).
- **Asistencia:** el catálogo une secciones con periodos y años; para registrar exige año/jornada válidos, sección habilitada y permisos del rol (`Attendance.php:34-76`). La lista combina `matriculas` con `asistencias` por `matricula_id` y fecha de calendario (`Attendance.php:79-97`). Una asistencia de antes de un cambio de sección sigue apuntando al ID de vinculación anterior; la unicidad de asistencia es por esa vinculación y jornada, no por nombre de sección.
- **Reportes e historia:** `AttendanceReport::listing()` une `asistencias → matriculas → secciones → grados → niveles`, exige que la fecha de jornada caiga entre `DATE(m.fecha_matricula)` y `m.fecha_fin` si esta existe, y agrupa por `seccion_id` (`backend/app/Models/AttendanceReport.php:60-91`). Así conserva la sección correspondiente al día de la asistencia. La ficha del estudiante lista sus vinculaciones por año y sección (`Student.php:62-70`). El alcance docente de reportes usa tutorías **actualmente no finalizadas**, no una fotografía de quién era tutor en cada fecha (`AttendanceReport.php:64,88`).
- **Cambio de año:** un año es una fila distinta en `anios_escolares`; el sistema no recrea niveles, grados ni secciones base. La configuración de secciones se guarda por año y puede copiarse manualmente como borrador desde la UI. El calendario y los horarios también se asocian al año. `CurrentSchoolYear::find()` requiere exactamente un año activo cuyo intervalo contenga hoy y cuyo número `anio` sea el año calendario actual (`backend/app/Services/CurrentSchoolYear.php:9-18`). Los reportes actuales de administrador/auxiliar/docente se filtran a ese año vigente (`AttendanceReport.php:16-26`), aunque los registros de años anteriores permanezcan en la base.

## Observaciones separadas de la regla de unicidad

1. **Base local verificada:** 2 niveles, 11 grados, 23 filas de `secciones`, 2 años y 37 vínculos de `secciones_periodos` (23 para 2026 y 14 para 2027). Las consultas agregadas encontraron **0** duplicados de `(grado_id, nombre)`, **0** duplicados de `(seccion_id, anio_escolar_id)`, **0** casos con `Única` y `A`/`B` activos simultáneamente en el mismo grado/año y **0** vínculos retirados con estudiantes o tutorías asociados. Esto describe el estado observado, no garantiza que futuras escrituras externas respeten todas las reglas de aplicación.
2. **Nombres heredados:** cinco filas de `secciones` se llaman `-`, una por grado de Primaria. Están habilitadas en 2026; cuatro tienen estudiantes vinculados y dos tienen tutoría (una de estas sin estudiantes). La interfaz nueva solo permite configurar `A`, `B` y `Única`, por lo que esas secciones históricas no aparecen como casillas editables. Siguen existiendo y los módulos que consultan el catálogo pueden mostrarlas. No se cambió ni interpretó su significado académico.
3. **Año 2027:** la fila local tiene `anio=2027`, `estado=0` y fechas `2026-10-21` a `2026-10-29`. El valor de año y sus fechas no coinciden. `Academic::input()` valida el orden de fechas y la unicidad del número, pero no exige que ambas fechas pertenezcan al año numérico (`Academic.php:112-117`); `CurrentSchoolYear::find()` sí exige que `anio` coincida con el año calendario actual. Conviene revisar ese dato institucionalmente antes de intentar usarlo. No se modificó.
4. **Esquema local frente al SQL del repositorio:** `database/sigae_db_actualizada.sql:283-288` declara `CHECK (estado IN (0,1))` para `secciones_periodos`, pero el `SHOW CREATE TABLE` local no muestra ese CHECK. Las escrituras por la API sí validan 0/1 (`Academic.php:255-259,207-209`); una escritura SQL directa a esa base no tendría esa barrera declarativa. Además, el SQL del repositorio define `tutorias.vigente` como columna generada a partir de `finalizado_en` (`database/sigae_db_actualizada.sql:290-297`), mientras que la base local tiene `vigente TINYINT DEFAULT 1` ordinaria, sin trigger. Se observó una tutoría finalizada con `vigente=1`. Como el índice único local es `(seccion_id, anio_escolar_id, vigente)` y `User::syncTutoria()` solo cambia `finalizado_en`, una futura reasignación de esa misma sección/año podría fallar por clave duplicada pese a que la tutoría anterior esté finalizada. Es una discrepancia real a evaluar por separado; no afecta la unicidad base de `secciones` y aquí no se corrige.
5. **Dos caminos de actualización:** el guardado masivo bloquea retirar una sección/año si tiene *cualquier* vínculo académico. La ruta genérica `saveSectionPeriod()` solo comprueba `matriculas` con estado `MATRICULADO` para ese retiro (`Academic.php:221`), aunque puede haber tutorías u otros vínculos. La UI actual usa el camino masivo, pero la API genérica sigue expuesta al administrador. Es una posible inconsistencia de validación, no evidencia de secciones base duplicadas.
6. **Compatibilidad de esquema anterior:** `SchemaVersion::periods()` deriva periodos de las secciones presentes en `matriculas`, `tutorias` o `asignaciones_docentes` cuando falta `secciones_periodos`; en ese caso no representa una configuración independiente y la escritura de la estructura nueva se rechaza (`backend/app/Services/SchemaVersion.php:9-27`). La base local revisada sí tiene el esquema actualizado. En cualquier instalación distinta debe comprobarse su versión antes de extrapolar los conteos anteriores.

Este documento registra el comportamiento observado y las discrepancias verificables. No propone ni aplica cambios de esquema, datos o código.

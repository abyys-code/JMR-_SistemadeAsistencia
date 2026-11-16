# Reportes docentes, ficha e historial de sección

## 1. Estado y alcance

Implementado sobre `mejoras-noviembre`, reutilizando frontend ES Modules, API PHP MVC/PDO, tutorías y exportadores existentes. No se añadieron dependencias ni un módulo administrativo de traslados. El alcance es registro y gestión de estudiantes y asistencias. Los nombres técnicos `matriculas`, `matricula_id`, `fecha_matricula` y `MATRICULADO` se conservan: representan vinculaciones académicas, sin ampliar el alcance funcional a procesos de matrícula.

**La migración no se aplicó a la base operativa.** Las pruebas se realizaron en bases independientes `sigae_test_updates_...`. El código permite lecturas compatibles sin `fecha_fin`; cambiar sección antes de activar la migración produce un error controlado. Este documento sustituye las propuestas anteriores: ficha completa autorizada y filtros diario/mensual/rango son ahora decisiones definitivas.

## 2. Tutorías y alcance por rol

La fuente docente continúa siendo `tutorias` vigentes del usuario autenticado, por sección/año, como ya utilizan `Attendance::scope()` y `Dashboard::summary()`. `User::syncTutoria()` conserva asignación/finalización administrativa y las reglas existentes para secciones habilitadas y un único tutor vigente por aula/año. `asignaciones_docentes` conserva relaciones por curso e historial, pero no amplía acceso.

| Rol | Reportes implementados |
| --- | --- |
| Docente | Detallado obligatorio, solo controles temporales. Incluye automáticamente sus tutorías vigentes del año autorizado. Varias aulas se mantienen separadas. Sin nivel/grado/sección/estado/búsqueda/formato editables. |
| Auxiliar | Alcance institucional y filtros existentes, detallado obligatorio. |
| Administrador | Alcance institucional y filtros existentes, general o detallado. |

`ReportController` permite al docente y pasa el actor autenticado al modelo. `AttendanceReport` aplica `EXISTS` de tutorías en items y padrón. Los catálogos docentes no devuelven filtros institucionales. Parámetros docentes no vacíos de aula, nivel, grado, estado o búsqueda son rechazados; el formato general también. PDF/Excel pasan nuevamente por la misma autorización y cálculo. La revisión de descarga no es una credencial.

La finalización de tutoría bloquea las siguientes consultas, fichas y descargas. La política conserva tutorías vigentes como acceso a las asistencias del año de su propia sección; no añade acceso por cursos ni para tutorías finalizadas.

## 3. Fechas comunes

`AttendanceReport::filters()` normaliza y valida para los tres roles:

| Modalidad | Regla |
| --- | --- |
| Diario | Fecha única, inicio y fin coincidentes. |
| Mensual | Fechas de un mismo mes; servidor normaliza a primer/último día recortados al año autorizado. El frontend conserva su normalización visual existente. |
| Rango | Inicio y fin inclusivos, válidos y ordenados dentro del año autorizado. |

Se conserva `CurrentSchoolYear`, máximo 366 días y límites de volumen. Bimestral se eliminó del selector y se rechaza en API; no se encontró ni se creó configuración institucional de bimestres. Se utiliza rango manual para periodos particulares. No se añadió consulta de años históricos.

## 4. Ficha docente completa y de solo lectura

Desde **Mi aula y Mi asistencia**, cada estudiante tiene “Ver ficha”. Se reutiliza el modal de `StudentDetail.js`, extraído de la presentación existente. La consulta no altera borradores, marcas ni sincronización.

`StudentController::read()` permite al docente exclusivamente detalle y llama a `Student::teacherDetail()`. Verifica que el estudiante tenga una vinculación vigente hoy en una sección de una tutoría vigente del actor. Un ID de un reporte histórico no es suficiente para abrir la ficha actual.

Se entregan datos personales existentes del estudiante y apoderados: identidad, documentos, código, género, teléfono, correo, discapacidad, parentesco y condición de apoderado principal. No hay un campo de dirección en la ficha/esquema revisados y no se inventa uno. El historial de vinculaciones docente se limita a las relaciones vigentes autorizadas.

No se usa `sheet()` ni se entregan códigos, tokens o metadatos QR; se excluye `revision` administrativa de la respuesta docente. El docente no recibe controles QR ni PDF administrativo, ni permisos de editar, eliminar o importar. La oficina continúa añadiendo sus controles autorizados por separado al modal. El teléfono del estudiante es visible al docente; la presentación previa de oficina se conserva.

`AuthMiddleware` y `RoleMiddleware` conservan sesión, cuenta habilitada, credenciales, bloqueo QR y CSRF. Las escrituras, importación y PDF administrativo mantienen sus roles previos. Ocultar botones no sustituye la comprobación individual del servidor.

## 5. Cambios de sección con historial

### Estructura final y migración

`database/migrations/20261115_vinculaciones_historial.sql` añade:

- `fecha_fin DATE NULL`: fin inclusivo; NULL identifica vinculación abierta.
- `abierta`: columna generada, con unicidad `(estudiante_id, anio_escolar_id, abierta)` para impedir dos abiertas y admitir varias cerradas.
- CHECK de fin no anterior a `DATE(fecha_matricula)`.

Sustituye el índice único anterior `estudiante_id`. Antes de aplicar, verificar `SHOW INDEX FROM matriculas`: si su nombre/estructura difieren, adaptar mediante revisión responsable. El esquema completo `database/sigae_db_actualizada.sql` ya incluye la estructura final. No se cambian FKs ni IDs de registros existentes.

`fecha_matricula` se conserva como inicio porque la captura ya lo usaba para excluir días anteriores. En una nueva vinculación creada por cambio se guarda fecha efectiva a las 00:00:00. La anterior mantiene sección/inicio y termina el día anterior. Se conserva su `estado` sin inventar TRASLADADO: las consultas consideran estado y vigencia, no solo `MATRICULADO`.

### Edición habitual

`StudentForm.js` permite sección y fecha efectiva en edición del estudiante con vinculación abierta del año vigente; propone hoy y admite fecha pasada compatible. La confirmación identifica nueva sección y fecha. Los vínculos finalizados se muestran con su fin.

`StudentInput` acepta `cambio_seccion`; `Student::update()` ejecuta cierre y alta dentro de la misma transacción de edición, con revisión y bloqueo del estudiante/vinculación. Exige sección habilitada, fecha posterior al inicio y no futura, y ausencia de solapamientos. No se permiten tramos vacíos ni vinculación abierta ambigua.

Si hay asistencias en la vinculación anterior desde la fecha elegida, devuelve 409 y revierte toda la edición; no mueve, duplica ni reasigna asistencias. Las validaciones de solapamiento se hacen bajo bloqueo; el índice impide dos abiertas y el CHECK intervalos invertidos. SQL externo no debe saltarse las validaciones entre intervalos cerrados.

La importación busca la vinculación abierta: reimportar la misma sección continúa siendo idempotente; otra sección no produce un traslado por importación. No crea otro estudiante ni modifica apoderados/QR como efecto secundario.

### Lecturas y reportes

`Attendance::listing()` respeta inicio/fin para cada jornada; guardar valida sección/año y fechas, rechazando marcas posteriores al cierre. Búsqueda e ingreso QR seleccionan la vinculación vigente, conservando sus reglas de puntualidad. Padrón actual y dashboard consideran vigencia para evitar duplicados actuales.

`AttendanceReport` conserva `asistencias.matricula_id → matriculas.seccion_id`. Items consideran fechas de pertenencia; padrón considera intersección con el intervalo. `ReportMatrix` usa vinculación/fecha y celdas vacías fuera de vigencia, evitando sobrescribir registros entre secciones.

Ejemplo: A termina el 9 de junio y B comienza el 10. Abril/mayo permanecen en A; desde el 10 las nuevas marcas van a B. Cada tutor recibe registros de su sección. La ficha actual completa deja de estar disponible al tutor anterior, aunque pueda consultar las asistencias históricas de A.

No se reconstruyen secciones sobrescritas antes de la implementación. Los nombres de alumno/aula siguen leyéndose desde entidades actuales; no se añadieron snapshots históricos de etiquetas.

## 6. Estados y fórmulas preservados

| Situación | Significado |
| --- | --- |
| Falta registrada | Fila confirmada FALTA (incluido AUSENTE normalizado), suma un registro y una falta. |
| Sin registro | No hay fila; no suma faltas ni registros. Puede quedar celda vacía en el padrón del periodo. |
| Borrador | Local y no confirmado; no entra en reportes. |
| Pendiente de sincronización | El servidor puede tener ausencia de fila o estado anterior; la cola local no acredita por sí misma el estado actual. |
| SIN_CLASES | SC dentro de vigencia y sin estado; no genera falta. |

Offline de Primaria no se modificó. Reportes usan datos persistidos; no incorporan borradores. Sin items se mantiene “Sin resultados” y bloqueo de exportación aun si existe padrón.

Se conserva `round(100 * (P + T) / R, 2)` por grupo, con R como registros filtrados existentes, incluidos justificados y estados desconocidos. En cero la expresión devuelve NULL; no se fabrican aulas con 0 %. Excel adapta el mismo valor a formato porcentual. Los gráficos muestran composiciones de registros; filtrar estado en oficina afecta el denominador.

No se implementa porcentaje sobre asistencias esperadas. Esa otra métrica necesitaría una decisión específica sobre calendario, elegibilidad por fecha, retirados, días futuros, tardanzas, justificados y faltantes. Se mantienen normalización de estados históricos y avisos de inconsistencias. Justificación asociada no suma otra asistencia.

## 7. Archivos de implementación

| Archivos | Cambio |
| --- | --- |
| `frontend/src/router/routes.js` | Reportes visible al Docente. |
| `frontend/src/pages/reportes/ReportesPage.js` | Solo fechas para docente, formato fijo y eliminación de bimestral. |
| `frontend/src/pages/asistencias/TeacherAttendancePage.js` | Ficha contextual sin alterar marcas/cola. |
| `frontend/src/components/ui/StudentDetail.js`, `pages/estudiantes/EstudiantesPage.js` | Presentación compartida; controles administrativos separados. |
| `frontend/src/pages/estudiantes/StudentForm.js` | Sección/fecha desde edición, confirmación y visualización de vínculos cerrados. |
| `backend/app/Controllers/ReportController.php`, `StudentController.php` | Actor en reportes y autorización del detalle docente. |
| `backend/app/Models/AttendanceReport.php` | Alcance docente, fechas y padrón por vigencia. |
| `backend/app/Models/Student.php` | Cambio transaccional, ficha actual autorizada, padrón/importación compatibles. |
| `backend/app/Models/Attendance.php`, `Dashboard.php` | Vigencia en captura/listas/QR y contadores; ID de estudiante en lista. |
| `backend/app/Services/StudentInput.php`, `SchemaVersion.php`, `ReportMatrix.php` | Entrada de cambio, compatibilidad de esquema y matriz por vínculo/fecha. |
| `database/sigae_db_actualizada.sql`, `database/migrations/20261115_vinculaciones_historial.sql` | Esquema final y migración puntual. |
| `backend/tests/teacher-reports-history.php`, `teacher-reports-http.mjs`, `history-migration.php` | Nuevas pruebas de historial/reportes/migración. |
| `frontend/tests/teacher-views.html`, `teacher-views-browser.mjs` | Datos simulados y Chrome headless sin dependencias/capturas: controles por rol, payload de cambio y layout a 1440/768/390 px. |
| `backend/tests/system-updates-http.mjs`, `reports-mysql.php` | Expectativas de acceso docente y rechazo bimestral actualizadas. El test legado reports-mysql no se ejecutó, pues utiliza otra fixture. |

Se reutilizan rutas API actuales, servicios JS, `ReportWorkbook`, `ReportPdf`, middleware, formato y escape. Se conservaron cambios de filtros que ya estaban en el espacio de trabajo.

## 8. Criterios de aceptación y evidencias

| Criterio | Verificación |
| --- | --- |
| Una/varias/sin tutorías, sin ampliar acceso a institución. | Modelo y HTTP, incluido docente sin tutoría y múltiples secciones sin duplicados. |
| Revocación, aula ajena, filtros manipulados y formato general docente. | Modelo/HTTP con rechazo y nueva comprobación en descargas. |
| Ficha completa autorizada y ajena/histórica denegadas, sin QR ni escritura. | Modelo/HTTP: contactos, documentos, lectura, PDF administrativo, importación y QR. |
| Cambio A→B atómico con asistencias históricas intactas. | Conflicto por marcas existentes, fechas futura/solapada, vínculo e identidad conservados, QR sin duplicar. |
| Una sola lista diaria actual y máximo un vínculo abierto. | Consulta de ambas aulas y comprobación del índice único. |
| Matrices y totales por sección y fecha. | Items y celdas antes/después del cambio, reporte institucional con ambos historiales. |
| Diario/mensual/rango; bimestral rechazado. | Regresión y normalización mensual; rechazo HTTP para los tres roles. |
| Excel/PDF con mismo ámbito, fechas y revisión. | Generación y descargas HTTP reales, incluida revisión obsoleta. No se realizó comparación visual página por página. |
| Regresión administrador/auxiliar, QR, justificación, importaciones, offline. | Suite existente de sistema y HTTP; pruebas Node de sonido y cola QR. |
| Migración desde estructura instalada y conservación de registros. | Definiciones copiadas a otra base, datos sintéticos preexistentes, comparación de asistencias, columnas e índices con instalación nueva. |
| Sintaxis PHP y compilación frontend. | Lint de backend/app y Vite build. Chrome headless/CDP: controles por rol, confirmación y payload de cambio, ficha y ausencia de desbordamiento a 1440, 768 y 390 px. Sin capturas ni comparación estética manual. |

Comandos satisfactorios sobre bases independientes:

```text
npm test
php backend/tests/teacher-reports-history.php
php backend/tests/history-migration.php
node backend/tests/teacher-reports-http.mjs
node backend/tests/system-updates-http.mjs
npm run build
node frontend/tests/teacher-views-browser.mjs
php -l (archivos de backend/app)
```

El servidor HTTP temporal apuntó a una base de prueba. La suite de sistema verifica conteos institucionales intactos. La validación de migración leyó definiciones instaladas, pero escribió solo en otra base. Se conservan bases de prueba para revisión; no se eliminaron bases.

## 9. Activación y límites

1. Revisar/resguardar el entorno de destino y confirmar índices/FKs; no asumir equivalencia con el entorno comprobado.
2. Aplicar la migración puntual por el responsable del despliegue. El esquema completo es para instalaciones nuevas, no para ejecutar sobre la base existente.
3. Publicar código y comprobar con usuarios de prueba ficha, sección/fecha y reportes; completar revisión estética manual si se requiere; el layout automático fue verificado a tres anchos.

No se programan cambios de sección futuros ni se permiten cambios el mismo día de inicio que generarían un tramo vacío. Ante conflicto de asistencias se solicita revisar fecha, sin corrección automática.

Persisten límites de 30 000 items, 3 000 filas de padrón y 120 000 celdas. Un estudiante con dos vinculaciones del periodo puede aparecer en dos aulas históricas; estudiantes únicos siguen contándose por ID y los registros no se duplican. Las lecturas múltiples del reporte conservan el mecanismo de revisión existente, sin nueva instantánea transaccional global.

Los reportes siguen en el año autorizado actual. El acceso a otros años, nuevas métricas o reconstrucción de cambios antiguos requeriría otro alcance aprobado. Esta entrega no ejecuta cambios en la base operativa.

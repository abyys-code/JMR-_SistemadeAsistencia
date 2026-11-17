# Asistencia mediante listas — SIGACE

Fecha de entrega: 20 de octubre de 2026. Aplicación operativa: `frontend/` y API en `backend/`.

## Auditoría y decisiones

Se revisaron README, arquitectura, diccionario, esquema SQL, código operativo, middleware, módulos académicos/estudiantes/usuarios/docentes, pruebas y `Figma_GuiaVistas`. Se contrastaron las tablas reales mediante `SHOW CREATE TABLE` y consultas de conteo. MySQL de XAMPP estaba detenido: se inició con su configuración existente, sin cambiar credenciales ni archivos de configuración.

La aplicación mantiene PHP MVC, PDO con consultas preparadas, sesiones PHP, cookies y CSRF; frontend JavaScript Vanilla, Hash Routing, Vite y Tailwind v4. Se reutilizaron el router, cliente API, autenticación, validadores, Card, Modal, estilos y layout. No se añadieron dependencias ni frameworks.

Antes de esta fase existían autenticación, dashboards, estudiantes/apoderados/matrículas, usuarios/docentes, estructura, asignaciones, calendario y horarios. `#/asistencias` era una ruta pendiente. Los prototipos React de raíz y Figma son referencias separadas y no se modificaron. El README denomina el sistema SIGACE; componentes y documentación anteriores todavía usan SIGAE. Esta fase no cambia la identidad visual del resto de la aplicación.

Relaciones utilizadas:

- `estudiantes → personas`, con identidad y estado del estudiante.
- `matriculas → estudiantes, secciones, anios_escolares`; sección → grado → nivel.
- `usuarios → personas, roles`; acceso docente por `asignaciones_docentes` no finalizadas o `tutorias`, del mismo año y sección, siguiendo el alcance existente del dashboard.
- `asistencias → matriculas, calendario_escolar, usuarios`.
- `justificaciones → asistencias, usuarios`.
- Calendario como fuente única de modalidad; configuración horaria por nivel/año/vigencia para contingencia presencial de Secundaria.

La unicidad real `(matricula_id, calendario_escolar_id)` respalda el rechazo de duplicados; `justificaciones.asistencia_id` también es único. Las tablas son InnoDB. No hacen falta nuevas tablas, columnas, índices ni migraciones.

Se identificaron valores históricos `PUNTUAL` y `AUSENTE`; el módulo los muestra respectivamente como Presente y Falta, conservando también el valor original en el detalle. Las escrituras nuevas usan `PRESENTE`, `TARDANZA`, `FALTA`, `JUSTIFICADO`. No se reescribieron registros antiguos. Además, las tres justificaciones institucionales existentes están asociadas a asistencias cuyo estado no es JUSTIFICADO: se conservan como están y requieren revisión de datos a
| Rol | Consulta | Escritura implementada |
| --- | --- | --- |
| Administrador | General, ambos niveles, con filtros | Sin escritura de asistencia; conserva sus funciones administrativas existentes |
| Auxiliar | Ambos niveles; incluye estudiantes sin registro | Contingencia nueva de Secundaria presencial y conversión de una falta existente a Justificado |
| Docente | Solo secciones asignadas del año seleccionado | Primaria presencial y ambos niveles en virtual; corrección de sus propios registros DOCENTE |

El registro presencial de Secundaria por docente se rechaza tanto en API como en interfaz. QR sigue siendo el mecanismo principal previsto; no se implementó ni simuló el lector. El registro manual no crea una fuente alternativa de modalidad.

Se exige una fecha configurada del calendario, dentro del periodo escolar, año activo y fecha no futura para escribir. Un año cerrado conserva la consulta. SIN_CLASES y fechas sin jornada válida bloquean escrituras. No se presuponen presenciales los días sin configurar.

El estudiante debe estar ACTIVO y su matrícula MATRICULADO, del año y sección seleccionados y con fecha de matrícula anterior o igual al día consultado. Los registros históricos ya existentes siguen consultables aunque el estudiante esté inactivo; no recibe nuevos registros.

En contingencia presencial de Secundaria, la auxiliar introduce la hora real de ingreso. El servidor exige un único horario válido, hora no futura, dentro del ingreso y anterior al cierre. La hora determina Presente o Tardanza según el límite configurado; no se acepta una clasificación contradictoria. Una falta manual nueva requiere que la fecha haya pasado o que el cierre del día ya se haya alcanzado. No se generan faltas en lote por el simple hecho de que haya estudiantes pendientes.

El docente puede marcar Justificado con motivo obligatorio; la auxiliar puede justificar una falta existente, también con motivo. El estado y el registro de justificación se guardan en la misma transacción. No se borra ni se sobrescribe una justificación desde esta lista.

## Integridad y seguridad

- Middleware existente de sesión/roles y CSRF en todas las escrituras. Identidad y rol se obtienen del servidor; no del JSON enviado.
- El modelo vuelve a consultar la cuenta y su rol. En escrituras la cuenta se bloquea y revalida dentro de la transacción.
- Catálogos y listados docentes filtrados por asignación/tutoría, además de comprobación explícita de sección e identificadores en cada escritura.
- Revisión opaca obtenida del mismo SELECT que los valores mostrados. Una inserción requiere revisión nula; una corrección requiere la revisión actual.
- La transacción bloquea roles, año, jornada, sección y matrículas/estudiantes antes de guardar. Se sigue el orden compartido de bloqueo de los módulos existentes. Las operaciones académicas existentes se serializan con las de asistencia mediante los bloqueos de roles.
- Lotes de 1 a 200 matrículas distintas, procesadas en orden. Un error revierte todo el lote, incluidas justificaciones e inserciones anteriores.
- Duplicados, revisión obsoleta y conflictos simultáneos devuelven 409; entrada inválida 422, sesión 401, permiso 403 y CSRF 419. No se exponen SQL, hashes ni credenciales.
- Sin eliminación de asistencias. Las correcciones conservan estado anterior y fecha de modificación; se mantiene el responsable original. La justificación añade motivo y responsable en su tabla.

La consulta de pendientes no crea filas. La lista distingue estados guardados, marcas sin guardar y falta confirmada. Los filtros solo afectan la consulta; el guardado utiliza la sección y fecha cargadas y exige que los filtros no hayan cambiado. Los errores conservan las marcas; las consultas con marcas pendientes requieren confirmar su descarte. El botón de guardado se bloquea mientras se procesa.

## Archivos y rutas

Archivos creados:

| Ruta | Propósito |
| --- | --- |
| `backend/app/Models/Attendance.php` | Catálogos/listado con alcance, validación, transacciones, corrección y justificación |
| `backend/app/Controllers/AttendanceController.php` | JSON HTTP y middleware existente |
| `frontend/src/services/attendanceService.js` | Peticiones centralizadas mediante `api.js` |
| `frontend/src/pages/asistencias/AsistenciasPage.js` | Filtros, lista, marcación, detalle y contingencia/justificación |
| `backend/tests/attendance-mysql.php` | Reglas e integridad en MySQL aislado |
| `backend/tests/attendance-concurrency.php` | Procesos simultáneos y fallo forzado de justificación |
| `backend/tests/attendance-http.mjs` | Integración HTTP, seguridad y persistencia |
| `docs/capturas/asistencia-lista-pruebas.png` | Captura de la aplicación con datos exclusivos de pruebas |
| `docs/capturas/asistencia-lista-movil.png` | Evidencia visual móvil |
| Este documento | Instalación, reglas, pruebas y limitaciones |

Archivos anteriores modificados:

- `backend/routes/api.php`: tres endpoints nuevos; conserva contratos anteriores.
- `frontend/src/router/routes.js`: conecta la ruta existente de asistencia para los tres roles.

No se eliminaron archivos de aplicación. No se modificaron README, SQL oficial, esquema institucional, prototipos, estilos globales, dependencias ni módulos anteriores. El respaldo previo está en `.temp/architecture-backups/before-attendance-20261020-203631.zip` y su manifiesto SHA-256, fuera de los directorios públicos. Incluye 141 archivos y rutas relativas; se verificó el contenido del ZIP contra los 141 hashes originales. La comparación final solo detectó cambios en los dos archivos de rutas indicados. No existe repositorio Git en esta carpeta.

Endpoints:

```text
GET  /api/asistencias/catalogos
GET  /api/asistencias?anio_escolar_id=...&fecha=AAAA-MM-DD
POST /api/asistencias
```

Filtros opcionales: `nivel_id`, `grado_id`, `seccion_id`, `estado`, `q` (nombre, documento o código). Estado acepta los cuatro estados y `PENDIENTE`. El catálogo docente contiene únicamente secciones/años autorizados. Para escribir se exige una sección concreta.

Ejemplo de estructura del JSON de guardado, sin valores ficticios de base de datos:

```text
anio_escolar_id: identificador del año consultado
seccion_id: identificador de la sección consultada
fecha: fecha del calendario
registros: lista de objetos con
  matricula_id, estado, revision
  motivo: obligatorio si se selecciona JUSTIFICADO
  hora_ingreso: obligatoria para contingencia de ingreso
```

La respuesta de guardado devuelve la cantidad de registros modificados. Seleccionar el mismo estado en una fila existente con revisión válida no cambia sus metadatos. No se hace un upsert silencioso ni se sobrescribe un registro consultado con revisión vieja.

## Ejecución

Utiliza el `backend/.env` y la conexión PDO existentes, sin nuevas credenciales. Esta fase no requiere ejecutar migraciones. La instalación debe tener aplicada la migración académica previa `finalizado_en`, que ya existe en MySQL local.

Desde la raíz, en una terminal:

```powershell
C:/xampp/php/php.exe -S 127.0.0.1:8000 -t backend/public
```

En otra terminal:

```powershell
cd frontend
npm run dev
```

El proxy de Vite existente envía `/api` a PHP. Entra con cuentas reales y abre Asistencias. Si un docente no tiene secciones, el administrador debe configurarlas en la estructura académica existente; no se crean asignaciones ni usuarios de demostración en la base institucional.

## Pruebas ejecutadas

Se creó exclusivamente la base `sigae_test_20261020_204128_82ef2b` con el esquema oficial y la migración académica anterior para las pruebas. Los scripts comprueban el prefijo del fixture antes de escribir. Las credenciales son aleatorias y temporales, no se incluyen en el código.

| Comando desde la raíz | Resultado real |
| --- | --- |
| `php backend/tests/students-mysql.php` | 20 comprobaciones correctas; crea base aislada |
| `php backend/tests/academic-mysql.php` | 19 correctas; migración solo en fixture |
| `php backend/tests/calendar-mysql.php` | 21 correctas |
| `php backend/tests/users-mysql.php` | 28 correctas |
| `php backend/tests/attendance-mysql.php` | 26 correctas |
| `php backend/tests/attendance-concurrency.php` | 3 correctas: alta simultánea, edición simultánea y rollback ante fallo de justificación |
| `php backend/tests/students-edge.php` | 2 correctas |
| `php backend/tests/users-concurrency.php` | 3 correctas |
| `php backend/tests/academic-concurrency.php` | 3 correctas |
| `php backend/tests/academic-history.php` | 4 correctas |
| `node backend/tests/attendance-http.mjs` | Correcto: roles, CSRF, Primaria, corrección, justificación, sección ajena, calendario, Secundaria virtual y persistencia tras logout/login |
| `node backend/tests/students-http.mjs` | Regresión correcta de registro integral, permisos y desactivación |
| `node backend/tests/users-http.mjs` | Regresión correcta de CRUD y sesiones de usuarios/docentes |
| `node backend/tests/academic-http.mjs` | Regresión correcta de recursos académicos, calendario, horarios y permisos |
| `node backend/tests/http-security.mjs` con `SIGAE_TEST_URL=http://127.0.0.1:8001/api` | Correcto: cookie, 401, CSRF, 422, 404 y ausencia de CORS abierto |
| `npm run build` en frontend | Vite compiló correctamente 29 módulos |
| `php -l` sobre todos los PHP propios de backend | 42 archivos sin errores de sintaxis |

Son 129 comprobaciones PHP etiquetadas PASS y cinco suites HTTP, sin contar como pruebas ejecutadas los casos no recorridos. Para reproducirlas usar `C:/xampp/php/php.exe` donde se indica php, crear un fixture nuevo y seguir el orden de los primeros seis scripts; los scripts de alta no están diseñados para repetirse sobre el mismo fixture. La concurrencia debe ejecutarse antes de attendance-http porque esta última utiliza una matrícula que la prueba anterior deja disponible.

El servidor aislado se ejecutó con:

```powershell
C:/xampp/php/php.exe -S 127.0.0.1:8001 -t backend/public backend/tests/serve-fixture.php
```

El navegador utilizó otro Vite en el puerto 3002 con `VITE_API_PROXY_TARGET=http://127.0.0.1:8001`, sin operar la pestaña existente del usuario.

Verificaciones de navegador realizadas: inicio de sesión docente, navegación, selección de sección, filtros, marcación de Presente, guardado real de una corrección y actualización de lista/contadores. No se capturaron errores o avisos de consola en ese flujo. La recarga conservó la sesión. Se verificó el diseño móvil con viewport solicitado de 390×844; el área útil de 375 píxeles no mostró desbordamiento horizontal general. Las tablas tienen desplazamiento horizontal interno. Las capturas contienen únicamente datos ficticios de la base aislada.

Los flujos de auxiliar, administrador, justificación y Secundaria virtual se ejecutaron por HTTP y modelos, no mediante todos sus formularios de navegador. No se probó EC2/Docker ni carga de producción. El despliegue definitivo seguirá la [guía EC2 + Docker](guia_ec2_docker.md), conservando PHP y MySQL en la misma instancia con volúmenes persistentes. No se hicieron registros de asistencia de prueba sobre datos institucionales.

Al revisar la base institucional, sus conteos continuaban iguales a los iniciales: 3 asistencias, 3 justificaciones, 4 matrículas y 9 fechas de calendario. No se ejecutó una corrección de sus valores históricos.

Limpieza completada: se cerraron únicamente la pestaña y los servidores temporales de esta ejecución; se deshabilitaron las cuentas de prueba, se retiraron sus contraseñas y se eliminaron la base aislada de esta ejecución y su fixture. No quedan esos datos de prueba en MySQL ni esas credenciales en el archivo temporal. Se conservaron los respaldos y las capturas para revisión. MySQL de XAMPP queda iniciado para el trabajo local; no se modificó ni cerró la pestaña preexistente del usuario.

## Limitaciones y siguientes pasos

- `estado_anterior` representa solo el último cambio. El esquema no ofrece una bitácora completa de todas las versiones. La corrección docente se limita al creador y la justificación registra su propio responsable. No se inventó una tabla de auditoría paralela.
- No se permite corregir desde la lista una asistencia ya justificada ni cambiar el ingreso QR/Manual mediante una corrección docente. Una rectificación posterior requiere un procedimiento institucional que preserve la justificación y su historial.
- Los años cerrados son de consulta. No se inventó un plazo de justificación; en esta fase puede justificarse una fecha pasada de un año activo, dentro de su calendario. Los plazos y reaperturas excepcionales requieren reglas institucionales explícitas.
- No se implementó contingencia posterior al cierre ni corrección de horas de un ingreso ya registrado. Requieren definir cómo se rectifica una falta sin perder la trazabilidad.
- La autorización usa las asignaciones actualmente vigentes y las tutorías existentes, igual que el dashboard. No reconstruye periodos de responsabilidad desconocidos ni reabre asignaciones finalizadas.
- No existe historial de cambios de sección dentro del mismo año en el esquema; la gestión previa de estudiantes bloquea ese cambio. La asistencia respeta la matrícula que existe y su fecha efectiva, sin crear otra matrícula.
- La consulta general devuelve la lista del día filtrado; no es un reporte exportable. QR, generación automática efectiva de faltas, cargas de justificantes y reportes/exportaciones quedan pendientes.
- Antes de ampliar el cierre/QR, reutilizar calendario, horario, estado del estudiante, unicidad y bloqueos transaccionales; no introducir un proceso alternativo de permisos.

Estado: primera versión de asistencia por listas integrada y verificada con PHP/MySQL real, compatible con los módulos existentes. La inconsistencia histórica detectada se conserva pendiente de una revisión autorizada.

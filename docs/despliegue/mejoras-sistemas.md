> Informe de la intervención anterior. La actualización posterior retiró los prototipos y añadió el SQL completo; consultar README.md para ejecutar la versión vigente.

# Calendario escolar, mensajes y limpieza — 27/10/2026

## 1. Rama y estado de Git

Estado inicial limpio, HEAD `3926dc9` (Implementar mejoras del sistema), en `mejoras-sistema`.
La rama solicitada `mejoras-sistemas` no existía localmente. Se creó desde ese HEAD y
todos los cambios de archivos se realizaron en ella. Se revisaron también los commits
`ec9ec23` y `0c575e5`. No se hicieron commits, resets, restauraciones ni operaciones destructivas de Git.

Git LFS falló en el entorno restringido al consultar el estado. Las consultas posteriores
usaron `-c filter.lfs.process= -c filter.lfs.required=false` sin modificar configuración.
Estado final: cambios de esta intervención sin confirmar, tres archivos eliminados,
una prueba nueva y este informe nuevo. La rama sigue siendo `mejoras-sistemas`.

## 2. Diagnóstico previo a la edición

Se revisaron estructura, documentación, entradas de aplicación, rutas, servicios,
controladores, modelos, esquema, sesión, roles, validación y pruebas existentes.
El frontend operativo es JavaScript ES Modules, HashRouter, Vite y Tailwind en `frontend/`.
El backend es PHP MVC con PDO/MySQL, sesión y CSRF, organizado en `backend/`.
El prototipo React de la raíz tiene compilación propia mediante `.figma/make/`.

La edición de jornadas y horarios ya estaba implementada. Las jornadas almacenan año,
fecha, modalidad y descripción; los eventos especiales se gestionan con modalidad y motivo.
Se conserva el control de revisión y la restricción que protege jornadas con asistencias.
Faltaba generar fechas por periodo. Riesgo principal: `fecha` tiene unicidad global,
incluso entre años escolares; por eso los conflictos entre años deben cancelar la operación.

## 3. Calendario implementado

- Botón **Generar calendario**, usando el año seleccionado y su intervalo por defecto.
- El modal permite acotar el rango con los controles de fecha existentes.
- Lunes a viernes: `PRESENCIAL`; sábados y domingos: `SIN_CLASES`.
- Se insertan únicamente fechas ausentes. No se actualizan registros previos, sus IDs,
  observaciones, modalidades ni revisiones. No se generan jornadas al abrir la página.
- Repetir un rango completo devuelve cero altas y un aviso comprensible.
- Validación de fechas, orden, pertenencia al año, año abierto y rol administrador.
- Protección operativa para intervalos superiores a 3660 días entre sus extremos.
- Se reutilizan transacción y bloqueos de Academic: llamadas simultáneas no duplican fechas.
- Un conflicto con otro año escolar devuelve 409 sin crear registros parciales.
- Se conservan edición individual, feriados, suspensiones, horarios y protección histórica.

## 4. Mensajes y notificaciones

Se revisaron las vistas operativas de login, dashboard, estudiantes, usuarios/docentes,
estructura, calendario, asistencia, control QR y reportes, además del cliente API.
Se retiraron las menciones a MySQL de guardados, consultas y textos de interfaz.
Los errores de conexión, respuesta inválida y descarga se mantienen con instrucciones sencillas.
Estudiantes, usuarios y estructura distinguen avisos de éxito de errores con `role=alert`
y presentación de error. Calendario y asistencia limpian éxitos anteriores al volver a guardar.

Se conserva el mecanismo existente de avisos por página y errores en los modales.
El cliente API ya devuelve solo `data` en respuestas exitosas: no se añadió una segunda
notificación para el mensaje de éxito del backend. Sus logs técnicos siguen intactos.
Se conservan las confirmaciones de eliminación, finalización de asignaciones y descarte de cambios.
No se encontró un flujo operativo de promoción de estudiantes; no se implementó uno nuevo.

## 5. Limpieza y elementos conservados

Se comprobaron imports, rutas, nombres exportados, scripts y referencias documentales.
Se eliminaron únicamente:

| Archivo | Evidencia |
| --- | --- |
| `frontend/src/pages/calendario/CalendarioPage.js` | Vista informativa sin consumidores; el router usa `pages/academico/CalendarioPage.js` |
| `frontend/src/components/ui/Badge.js` | `createBadge` no tiene llamadas ni imports |
| `frontend/src/data/mockData.js` | Sus cuatro exportaciones no tienen consumidores; las vistas usan servicios reales |

Se retiró además un import sin uso de `formatearFechaHora` en el calendario activo.
`Figma_GuiaVista` no existe; existe `Figma_GuiaVistas/src/App.tsx`, diferente del App raíz
y documentado como referencia visual. Se conserva por esa finalidad vigente.
También se conservan prototipo raíz, configuraciones, dependencias, lockfiles, recursos,
scripts, documentación histórica y respaldos de `.temp/`. No se eliminaron paquetes.
No hubo migraciones ni cambios de esquema, credenciales, configuración o datos institucionales.

## 6. Archivos principales afectados

- `backend/app/Models/Academic.php`: generación transaccional.
- `backend/app/Controllers/AcademicController.php` y `backend/routes/api.php`: endpoint
  `POST /api/academico/calendario_escolar/generar` con sesión, CSRF y permisos existentes.
- `frontend/src/services/academicService.js` y `pages/academico/CalendarioPage.js`: servicio y modal.
- `backend/app/Controllers/AttendanceController.php`: texto de confirmación.
- `frontend/src/services/api.js`: errores comprensibles.
- Páginas Estructura, Estudiantes, Usuarios, Asistencias y Reportes: mensajes.
- `backend/tests/calendar-generation-mysql.php` y `backend/tests/academic-http.mjs`: cobertura.

## 7. Verificación ejecutada

| Comprobación | Resultado |
| --- | --- |
| `npm.cmd run build --prefix frontend` después de los cambios finales | PASS |
| `php -l` sobre 54 archivos PHP | PASS |
| `node --check` sobre 48 archivos JS/MJS de fuentes y pruebas | PASS |
| Comprobación de 98 imports relativos del frontend | PASS |
| `git diff --check` | PASS |
| `node frontend/tests/format-qr.mjs` | PASS |
| `students-mysql.php`, `academic-mysql.php`, `calendar-mysql.php` | PASS |
| `calendar-generation-mysql.php` | PASS: 366 días, bisiesto, rangos, defaults, ediciones conservadas, duplicados, permisos, conflictos y concurrencia |
| `attendance-mysql.php`, `qr-mysql.php`, `reports-mysql.php` | PASS |
| `academic-http.mjs` ampliado | PASS: sesión, permisos, CSRF, generación, validaciones, persistencia, dashboards, estudiantes, usuarios y logout |
| `http-security.mjs` | PASS |
| Navegador con cuenta ficticia | PASS: login, rango invertido, siete altas, edición virtual con motivo, repetición sin cambios y confirmación de eliminación de cuenta |
| Conexión original: `php backend/bin/check-database.php` en solo lectura | PASS: PDO y tablas disponibles |

Las suites MySQL usaron una instancia temporal de MariaDB en 127.0.0.1:3308,
con almacenamiento en `.temp/calendar-mysql-data/`, y una base `sigae_test_...` nueva.
La API de prueba usó el puerto 8002 y el frontend el 3002. Las variables se establecieron
solo en los procesos de prueba. El fixture previo se respaldó y se restauró al terminar.
La prueba visual incluyó el archivado de una cuenta ficticia de esa base aislada.
No se escribieron registros institucionales para las pruebas.

Los primeros intentos de conexión desde el sandbox fallaron; ejecutar la instancia
y las pruebas con acceso local resolvió el problema. Un intento adicional de iniciar
MySQL con su configuración habitual encontró `ibdata1` ocupado/no escribible; no se
cambiaron permisos ni archivos. La conexión original se verificó después en solo lectura.

Evidencia visual local: `.temp/calendar-generation-review.png`.

## 8. Límites y pendientes

No se compiló el prototipo React raíz: no se modificó y sus dependencias no están
instaladas en la raíz. No se ejecutaron todas las suites históricas ni recorridos visuales
completos de todos los roles, tamaños de pantalla y módulos. La confirmación de eliminación
de estudiantes y de finalización se conservó por revisión del código; la de usuarios se
comprobó en navegador. No existe promoción operativa que verificar.
No se ejecutaron escrituras ni un recorrido autenticado completo sobre la base institucional.
El límite de intervalos extensos y el año finalizado reutilizan validaciones/protecciones;
no se presenta una prueba específica de navegador de esos dos casos.

## 9. Estado local comprobado

El frontend compila; las suites ejecutadas y el flujo de calendario en navegador funcionan
con una base local aislada. La conexión original PDO y sus tablas están disponibles.
Esto respalda los flujos probados; no equivale a verificar exhaustivamente cada operación
con los datos institucionales. Los servicios temporales se cerraron al finalizar.

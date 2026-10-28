# Eliminación de registros y conservación del historial

Auditoría y verificación del 21 de octubre de 2026. Se retomó el código existente tras la interrupción; los resultados anteriores no se dieron por completados.

## 1. Estado encontrado antes de continuar

Ya estaban implementados los endpoints POST `/estudiantes/eliminar`, `/usuarios/eliminar` y `/docentes/eliminar`, sus controladores, los servicios del frontend y las confirmaciones «Eliminar». Los modelos filtraban los registros archivados en los directorios, detalles, búsquedas y consultas QR, así como en los catálogos académicos. Las eliminaciones conservaban las filas y sus claves foráneas. Había dos pruebas de archivo, pero no un informe final ni resultados persistidos que acreditaran toda la ejecución interrumpida.

Se mantuvieron los estados de desactivación antiguos para no convertir automáticamente registros existentes en eliminaciones. Los endpoints antiguos de estado siguen siendo compatibles, pero no pueden reactivar registros eliminados. La interfaz de estudiantes y usuarios/docentes utiliza la acción Eliminar.

## 2. Problemas encontrados

- La eliminación de estudiantes comprobaba el permiso en el middleware, pero no lo revalidaba dentro de la transacción. Se añadió esa comprobación con bloqueos en el mismo orden que usuarios y estructura académica.
- Las asignaciones de docentes eliminados estaban ocultas en lectura, pero el método de bloqueo de escritura todavía admitía sus identificadores. Una petición directa podía intentar cambiar sus relaciones. Ahora se rechaza antes de escribir o finalizar.
- La disponibilidad de una persona archivada se consultaba sin bloqueo durante la reutilización de datos personales. Se usan lecturas con bloqueo dentro de las transacciones para comprobar el estado vigente.
- `close-fixture.php` convertía todos los estados a 0, incluidos los eliminados con estado 2. La limpieza ahora conserva el archivo y solo deshabilita las demás cuentas temporales.
- La prueba HTTP de acceso tras eliminar solo esperaba 419 por CSRF caducado: no demostraba el rechazo de credenciales con un token nuevo. Se corrigió y comprobó 401 con CSRF válido.
- Dos fixtures de regresión usaban teléfonos de tres dígitos, incompatibles con la validación ya implementada. Se actualizaron únicamente esos datos ficticios.
- La prueba de reportes no creaba su carpeta de salida ni comprobaba que los archivos se guardaran. Se corrigió el test y se repitió.
- En la ampliación de pruebas se detectó un identificador de inserción consultado demasiado tarde. Se corrigió el test para capturarlo de inmediato y para crear sus propios registros, sin depender de que el fixture original siga sin archivar.

## 3. Solución conservada y completada

No se crearon tablas de archivo ni se alteró el esquema institucional. En MySQL, `usuarios.estado` es `tinyint(1)` (BOOLEAN): 0 conserva la desactivación previa, 1 permite acceso y 2 representa eliminación lógica. En estudiantes, `estado='ELIMINADO'` distingue el archivo de ACTIVO/INACTIVO. Los controles de acceso comprueban exactamente estado 1; un estado 2 no permite autenticarse.

Se mantienen personas, matrículas, asistencias, justificaciones, asignaciones, tutorías, horarios y códigos QR. Los datos necesarios siguen disponibles en reportes históricos autorizados, sin publicar correo o teléfono mediante esos reportes. No hay borrados físicos en la implementación de eliminación.

Si una identidad de estudiante también tiene una cuenta, se exige eliminarla desde Usuarios y docentes, donde existen las protecciones de propia cuenta y último administrador. Esa operación archiva la cuenta y su registro de estudiante en una única transacción. Los vínculos de apoderado se conservan, pero no muestran datos de la persona archivada en el detalle operativo de otro estudiante. Los documentos archivados no se reutilizan mediante búsquedas de personas/apoderados.

La sesión de una cuenta eliminada se rechaza en su siguiente petición al servidor. Los estudiantes eliminados no aparecen en la lista operativa de hoy y sus QR o nuevas asistencias se rechazan. El acceso al historial anterior se conserva bajo los permisos de consulta existentes.

Archivos modificados en esta continuación:

| Archivo | Cambio |
| --- | --- |
| `backend/app/Controllers/StudentController.php` | Entrega al modelo la identidad del administrador autorizado |
| `backend/app/Models/Student.php` | Revalidación transaccional de administrador y disponibilidad de identidad con bloqueo |
| `backend/app/Models/User.php` | Disponibilidad de identidad archivada con bloqueo en transacciones |
| `backend/app/Models/Academic.php` | Impide modificar/finalizar asignaciones de docentes eliminados por identificador directo |
| `backend/tests/archive-http.mjs` | CSRF válido, sesiones, privacidad, QR emitido y asistencia autorizada rechazados tras eliminar |
| `backend/tests/archive-mysql.php` | Claves foráneas, historial completo, reporte anterior, identidad compartida y rollback |
| `backend/tests/archive-concurrency.php` | Dos procesos independientes eliminan simultáneamente estudiante y cuenta |
| `backend/tests/close-fixture.php` | Limpieza conserva el estado de archivo |
| `backend/tests/attendance-mysql.php`, `backend/tests/qr-mysql.php` | Teléfonos ficticios válidos para ejecutar la regresión |
| `backend/tests/reports-mysql.php` | Crea la carpeta y verifica la escritura de artefactos de prueba |

No se modificaron las interfaces durante esta continuación. Se recompilaron para verificar la integración del trabajo anterior. Los cambios y eliminaciones de archivos ajenos que ya existían en el árbol de trabajo se conservaron.

## 4. Resultados ejecutados y comprobados

Se utilizó exclusivamente la base nueva `sigae_test_20261021_104810_f25a7e` para las escrituras. Los tests de archivo comprueban también `SELECT DATABASE()` antes de operar. Las comprobaciones sobre la base institucional fueron consultas de solo lectura.

La auditoría de la base configurada encontró **29 claves foráneas, ninguna con DELETE CASCADE y todas las tablas InnoDB**. Las columnas de estado admiten la representación utilizada. En la base aislada se probaron también intentos de DELETE físico de un estudiante con matrícula y de una cuenta con asignaciones: MySQL los rechazó con error de integridad 1451 y las transacciones se revirtieron.

| Comprobación | Resultado real |
| --- | --- |
| `students-mysql.php` | Correcto, 21 líneas PASS |
| `academic-mysql.php` | Correcto, 19 líneas PASS |
| `calendar-mysql.php` | Correcto, 21 líneas PASS |
| `users-mysql.php` | Correcto, 28 líneas PASS |
| `attendance-mysql.php` | Correcto, 26 líneas PASS |
| `qr-mysql.php` | Correcto, 26 líneas PASS |
| `reports-mysql.php` | Correcto, 26 líneas PASS; XLSX y JSON escritos |
| `users-http.mjs`, `students-http.mjs`, `academic-http.mjs` | Correctos: regresión de cuentas, estudiantes, recursos académicos, roles y sesiones |
| `attendance-http.mjs`, `qr-http.mjs`, `reports-http.mjs` | Correctos: operaciones relacionadas, permisos y exportación XLSX |
| `archive-http.mjs` | Correcto: 403 para roles no autorizados, 419 sin CSRF, 409 con revisión antigua, ocultación en detalle/búsqueda/QR, rechazo de reactivación, de sesión activa y de nuevo login con CSRF válido |
| `archive-http.mjs`: ingreso y asistencia | Correcto: token QR realmente emitido rechazado con 409 y guardado docente de asistencia rechazado con 409 tras eliminar al estudiante |
| `archive-mysql.php` | Correcto, 34 líneas PASS: conservación de filas históricas y referencias, reporte de fechas anteriores idéntico antes/después de eliminar estudiante y docente, apoderado compartido oculto, asignaciones protegidas y rollback ante fallo forzado |
| `archive-concurrency.php` | Correcto: en estudiante y cuenta, dos procesos producen 200/404; la segunda eliminación no altera datos |
| `http-security.mjs` | Correcto: cookies, CSRF, rutas protegidas y validación |
| Limpieza verificada | Estados de eliminación preservados, cero cuentas de prueba habilitadas y contraseñas del fixture retiradas |
| Sintaxis PHP y JavaScript | Correcta |
| Build de `frontend/` y build React de raíz | Correctos |
| `git diff --check` | Correcto |

Las líneas PASS incluyen mensajes de cierre de suites; no representan un conteo agregado de casos independientes. Los logs finales están en `.temp/archive-review/`, excluido de Git. La auditoría de esquema se conserva allí en `schema-audit.json`.

Se encontró un límite HTTP 429 al repetir muchas suites contra el mismo servidor temporal. Se reinició solo la API aislada con su propio directorio temporal y la suite ampliada pasó completa; no se modificó ni desactivó el limitador de la aplicación real. Los fallos intermedios del test y de la escritura de artefactos se corrigieron antes de declarar el resultado final.

## 5. Limpieza y alcance de lo verificado

Se deshabilitaron todas las cuentas del esquema aislado, se retiraron sus contraseñas del fixture y se comprobó que las cuentas eliminadas conservaran estado 2. La base de pruebas y sus artefactos se conservan para inspección; no se borraron bases ni registros institucionales. La API temporal se detuvo al finalizar.

La eliminación y conservación del historial quedan verificadas mediante API PHP real, MySQL, fallo forzado, comparación de reportes y procesos concurrentes. Esta continuación no incluyó un recorrido manual de los botones en navegador, dispositivos físicos ni una prueba de carga prolongada. No hay un módulo independiente de eliminación de personas/apoderados: se respetaron los módulos existentes y se verificó la privacidad de sus referencias compartidas. El despliegue en producción queda fuera de este trabajo.

## 6. Reproducción

En un entorno local autorizado con MySQL disponible, crear un fixture nuevo con `students-mysql.php` y ejecutar, en orden, `academic-mysql.php`, `calendar-mysql.php`, `users-mysql.php`, `attendance-mysql.php`, `qr-mysql.php` y `reports-mysql.php`. No repetir las suites de preparación sobre el mismo fixture.

Iniciar PHP con `backend/tests/serve-fixture.php` como router, usando un directorio TMPDIR propio de esa ejecución y el puerto 8018. Definir `SIGAE_TEST_URL=http://127.0.0.1:8018/api` para las suites HTTP. Ejecutar primero las regresiones HTTP y después `archive-http.mjs`, `archive-mysql.php` y `archive-concurrency.php`. Estas últimas requieren los fixtures académicos, de asistencia y QR anteriores. Finalmente ejecutar `close-fixture.php` y detener ese servidor temporal. Nunca apuntar las pruebas de escritura a la API institucional.

# 2. Asistencia sin conexión

Estado: En pruebas. Implementación autorizada y realizada; pruebas locales correctas. Pendiente validación en Android/iPhone físicos y HTTPS de destino en EC2 + Docker.

## Resultado de la implementación
La sección de propuesta que sigue conserva el análisis y sus decisiones. La autorización posterior fue «LISTO ENTONCES implementemos el plan».

Se implementaron `attendanceOffline.js` (IndexedDB y sincronizador compartido), `attendanceSync.js` (eventos de recuperación y registro del worker) y `attendanceWorker.js` (Background Sync opcional). Vite genera el worker en assets; no se añadió un archivo público duplicado ni dependencias.

`TeacherAttendancePage.js` conserva sus botones y confirmación. Guarda borradores de Primaria por cuenta y fecha, encola cada matrícula confirmada antes de enviarla y recupera datos de aulas ya consultadas ante fallos de conexión. Las aulas de Secundaria continúan usando el envío normal. La caché local de listas omite motivos de justificación y otros datos no usados por la vista. El indicador distingue guardado local, pendientes, error y sincronización. Un fallo de escritura no se presenta como guardado correcto.

El envío individual por matrícula evita que un conflicto detenga a los demás estudiantes. Las reservas IndexedDB duran 60 segundos y cada petición tiene timeout de 15 segundos. Los intentos transitorios esperan progresivamente hasta cinco minutos; la app revisa pendientes cada 30 segundos cuando está visible y al recuperar conexión/autenticación/visibilidad. No se añadió polling al servidor sin pendientes. El worker comparte la cola y solicita reintento al navegador si quedan registros transitorios. Un rechazo definitivo queda con su error, sin bucle de reenvíos.

`Attendance.php` reconoce coincidencias sin escribir únicamente para envíos identificados como offline docente de Primaria. Comprueba propietario contra sesión y conserva las validaciones existentes; un estado diferente con revisión obsoleta se rechaza. No se modificaron permisos, reglas de Secundaria, justificaciones ni cierres. No hay migración MySQL.

La recuperación tras autenticación se conecta en `main.js` y `authService.js`. Cerrar sesión no borra pendientes de otra cuenta ni permite enviarlos con ella. No se almacena una sesión offline ni se extiende la autenticación. Los módulos y API deben publicarse en el mismo origen; el envío rechaza destinos externos. El worker se registra en el alcance de su directorio sin interceptar fetch ni cachear páginas privadas.

## Verificación efectivamente ejecutada
- `npm test`: correcto en base MySQL independiente. Los nuevos casos prueban guardado offline, reintento sin duplicado/UPDATE, conservación exacta de autor y fechas, rechazo de otra cuenta y protección de correcciones y justificaciones posteriores de auxiliar. La suite comprobó los conteos institucionales intactos.
- `npm run build`, sintaxis PHP/JavaScript y `git diff --check`: correctos. Worker compilado de aproximadamente 2,8 kB sin dependencias nuevas.
- `frontend/tests/offline-browser.html`, ejecutado en navegador con IndexedDB real y servidor simulado: conserva fallo de red, reenvía al recuperarse, elimina solo confirmados, separa cuentas, conserva conflicto 409 y verifica una versión nueva durante un envío y dos sincronizadores concurrentes. Registro real del Service Worker correcto en localhost.
- Vista docente contra PHP y MySQL aislados: acceso, cambio de una marca a falta, confirmación habitual, guardado y resultado «Sincronizado» correctos; se conservaron justificaciones y la sección de Secundaria.
- Se detectó una URL base inválida al registrar el worker en desarrollo; se corrigió resolviendo la URL contra location antes de usar su directorio. Se comprobó luego la carga del login y del registro docente.

No se verificaron dispositivos Android/iPhone físicos, suspensión/terminación real del navegador, entrega nativa de Background Sync con página cerrada, almacenamiento lleno, ni el destino final EC2 + Docker. La prueba de fallo de red de la cola usa respuestas simuladas; no se afirma haber probado el corte de red completo del teléfono. No se garantiza apertura desde cero sin conexión ni sincronización con sesión expirada. Estas limitaciones impiden dar por completada la validación de despliegue.

## Aclaración de responsabilidades y alcance aprobado para análisis
El docente realiza el registro ordinario diario de Primaria. La AUXILIAR conserva íntegramente sus permisos actuales para consultar, supervisar, corregir y justificar, incluidas jornadas virtuales y justificaciones como FUT. Se conservan PRESENTE, TARDANZA, FALTA y JUSTIFICADO con sus validaciones e historial actuales. Se retira expresamente la propuesta anterior de restringir a la auxiliar. No se modificarán permisos ni reglas de Primaria, Secundaria, cierres o justificaciones como parte de esta mejora.

La distribución aproximada indicada es 80 % Android y 20 % iPhone: es información de uso, no prueba de compatibilidad del navegador concreto. El usuario acepta IndexedDB, sincronización al recuperar conexión/reactivar/reabrir y Service Worker mínimo con Background Sync opcional. La instrucción actual es actualizar solo documentación y presentar decisiones pendientes antes de comenzar a programar.

## Análisis inicial
La pantalla docente real es `TeacherAttendancePage.js`, a la que deriva `AsistenciasPage.js`. Consulta el catálogo y las aulas autorizadas del año vigente. Mantiene las marcas en un Map y propone presentes para los alumnos sin registro de hoy. El docente modifica las excepciones y utiliza Guardar asistencia y Confirmar y guardar. Envía lotes por aula de hasta 200 matrículas; cada lote es transaccional, pero varias aulas pueden quedar parcialmente guardadas si falla un envío posterior.

## Causa
El borrador no persiste al cerrar o recargar la vista. Una respuesta perdida puede dejar datos ya guardados en MySQL y todavía pendientes en el cliente; el reintento con una revisión antigua se rechaza actualmente.

## Archivos involucrados
Revisados: `TeacherAttendancePage.js`, `AsistenciasPage.js`, `attendanceService.js`, `api.js`, `qrQueue.js`, `Attendance.php`, `Academic.php`, `CurrentSchoolYear.php`, scripts y SQL versionados.

## Alternativas evaluadas
| Alternativa | Decisión propuesta |
|---|---|
| IndexedDB y sincronización con app abierta | Recomendada: almacenamiento nativo, asíncrono y transaccional, sin paquetes ni costes de infraestructura. |
| localStorage | Descartado como almacén principal: síncrono y sin transacciones entre registros. No mezclar la cola QR existente con la asistencia docente. |
| Service Worker mínimo | Recomendado como mejora progresiva si se aprueba: ejecuta intentos breves de envío de la misma cola sin página abierta. Sin caché de páginas privadas, sin interceptar todas las peticiones y sin obligación de instalar una PWA. Requiere HTTPS, registro y actualización controlados. |
| Background Sync de una sola ejecución | Opcional y detectado por capacidad: puede activar el worker después de cerrar la página en navegadores compatibles. No garantiza cuándo se ejecuta ni que lo haga con navegador terminado, restricciones de batería o sesión expirada. Siempre conserva el mecanismo de reapertura. |
| Periodic Background Sync | Descartado: no se necesita consultar permanentemente el servidor ni programar tareas periódicas; aumenta restricciones y consumo sin beneficio para esta cola. |
| Servicios externos o procesos permanentes | Descartados: los eventos del navegador y PHP/PDO existentes cubren el alcance. |
| Pantalla de conflictos o autorización de auxiliar | Descartada: no corresponde al flujo de Primaria. |

## Propuesta mínima
1. Conservar los controles y confirmación actuales. Persistir automáticamente las marcas en IndexedDB antes de indicar «Guardado en este dispositivo». Distinguir borrador de lote confirmado: los presentes iniciales sin confirmar no deben sincronizarse solos.
2. Al confirmar como siempre, guardar primero un lote pendiente local y después intentar enviarlo. No exigir que el docente repita el registro si falla la red.
3. Conservar una copia mínima de las aulas de Primaria ya consultadas para continuar en la vista sin conexión y restaurar borradores. Un aula nunca descargada necesita una conexión inicial. Abrir toda la aplicación desde cero sin red requeriría caché de aplicación; no se promete en esta primera versión.
4. Sincronizar secuencialmente al recuperar conexión, volver a la vista o activar la app, con sesión válida de la misma cuenta. Reintentos limitados con espera creciente. El evento online dispara un intento; solo el servidor confirma conectividad y guardado. Al reabrir SIGAE autenticado, intentar los pendientes automáticamente aunque se abra inicialmente el dashboard. Si existe Background Sync y se aprueba el worker mínimo, registrar además un evento de envío de los lotes confirmados; usar la misma cola, sin duplicar almacenamiento o lógica de negocio.
5. Retirar el lote únicamente tras confirmación y actualizar la copia local. Mostrar un indicador único de borrador local, pendiente, sincronizado o error. Los errores definitivos no se reintentan continuamente.

## Duplicados y conflictos reales
Escenarios necesarios: respuesta perdida tras guardar, dos pestañas, cambio desde otro dispositivo y una corrección o justificación posterior de la auxiliar. No hace falta construir un módulo de conciliación. La página y el worker deben coordinar el procesamiento mediante una reserva breve y recuperable en una transacción IndexedDB para reducir envíos simultáneos; la validación definitiva sigue siendo del servidor.

Propuesta sin cambio de esquema: identificar localmente cuenta/año/aula/fecha/matrícula y conservar el estado deseado y la revisión inicial. En el backend, dentro de la transacción y después de validar permisos, reconocer como aplicado un estado ya coincidente sin cambiar autor, fechas ni historial. Si difiere el estado y la revisión está obsoleta, conservar el servidor y dejar el pendiente local con un error claro. Las justificaciones se protegen con sus reglas actuales. Una coincidencia confirma el resultado deseado, no demuestra qué dispositivo lo originó.

La restricción única y el control transaccional existentes siguen protegiendo MySQL. Un conflicto 409, cambio de permisos o calendario no se resuelve sobrescribiendo ni se reintenta sin límite. Conservar el pendiente evita pérdida silenciosa. Una tabla nueva de recibos solo sería necesaria si se exigiera identificar exactamente cada operación; no se propone para este alcance.

## Cierre de Primaria y permisos
En el código revisado, Primaria no tiene cierre diario por hora: `Attendance::permissions()` admite fechas anteriores dentro del año vigente activo y calendario válido; rechaza fechas futuras, días sin clases, matrícula no habilitada o tutoría no autorizada. `CurrentSchoolYear` también exige el año vigente del año actual al guardar.

`Academic::dayRules()` señala cierre configurado únicamente para Secundaria presencial y avisa que la generación automática aún no está implementada. No se encontró generación automática de faltas de Primaria en scripts, servicios ni SQL versionados. El usuario confirma expresamente que SIGAE no tiene cierre diario horario de Primaria. Esta duda queda resuelta: no se asumirá un cierre externo ni se agregará uno. La ventana de captura QR y los horarios de Secundaria no se trasladarán a Primaria.

Recomendación para registros recibidos después: aplicar las mismas validaciones actuales al sincronizar. Una fecha anterior válida puede guardarse. Si cerró el año o cambió la matrícula, tutoría o jornada, conservar el pendiente y mostrar el motivo; no reabrir periodos, cambiar fechas ni crear autorizaciones de auxiliar. No establecer ventanas nuevas de horas o días.

Esta regla queda confirmada por el usuario: un envío offline posterior se procesa con las validaciones reales del backend, sin restricciones horarias ni autorizaciones nuevas. El cierre del año escolar y la validez de matrícula, calendario y tutoría son comprobaciones existentes, no un cierre diario añadido.

Permisos revisados nuevamente: `AttendanceController` admite guardado para AUXILIAR y DOCENTE. `Attendance::save()` limita al docente a su tutoría y rechaza que marque JUSTIFICADO; conserva las justificaciones existentes. La auxiliar mantiene sus operaciones actuales en Primaria y Secundaria. Una asistencia corregida o justificada en servidor no puede ser sustituida por una copia offline obsoleta. No se ha cambiado ningún permiso.

## Compatibilidad real y límites
Consulta documental realizada el 7 de noviembre de 2026. No sustituye pruebas en teléfonos reales.

| Plataforma o capacidad | Comportamiento previsto |
|---|---|
| Android con Chrome compatible | IndexedDB y sincronización con página activa; Background Sync puede activar el worker sin la página abierta. Comprobar capacidad en ejecución, no deducirla solo del sistema Android. |
| Android con Firefox o WebView sin SyncManager | IndexedDB y sincronización al abrir/reactivar. La tabla de MDN consultada no ofrece Background Sync en estos motores. |
| Safari/iPhone | IndexedDB para pendientes; sincronización al abrir/reactivar con conexión y sesión válida. La tabla MDN consultada no ofrece SyncManager en Safari/iOS. Tener Service Worker no equivale a disponer de Background Sync. |
| Navegación privada, almacenamiento lleno o datos borrados | Puede fallar la escritura o perderse la copia local. Mostrar error real y no indicar guardado local hasta terminar la transacción. |
| Página cerrada o teléfono suspendido | No garantizar envío: depende de API, decisiones del navegador, conectividad, batería y sesión. Un worker no es un proceso permanente. |

IndexedDB es almacenamiento local sujeto a cuotas y posible eliminación por el navegador o el usuario. WebKit documenta límites por inactividad para almacenamiento escrito por scripts. Se puede solicitar persistencia si el navegador la ofrece, sin asumir su concesión ni obligar a instalar SIGAE. Una copia local pendiente no equivale a un respaldo confirmado en servidor.

Fuentes técnicas primarias/documentación de plataforma:
- [IndexedDB, MDN](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API).
- [Compatibilidad de SyncManager, datos MDN](https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/SyncManager.json): Chrome Android compatible; Safari/iOS, Firefox y WebView Android sin soporte en la tabla consultada.
- [Background Synchronization, MDN](https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API): disponibilidad limitada y contexto seguro.
- [Reintentos después de recuperar conexión, Chrome](https://developer.chrome.com/docs/workbox/retrying-requests-when-back-online/): descripción del evento sync. Se consulta el mecanismo, no se propone instalar Workbox.
- [Persistencia y límites de Safari, WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/).

## Seguridad del envío desde el worker
La cola guarda datos mínimos, cuenta propietaria, año, aula, fecha, estado y revisión; nunca contraseñas, cookies ni tokens CSRF persistidos. PHP conserva la autenticación y las validaciones actuales. El worker solicita `/auth/me` sin caché para comprobar identidad y obtener el CSRF vigente en memoria antes de enviar; usa las cookies de sesión del mismo origen con credentials y la cabecera CSRF existente.

El backend deberá verificar también la coincidencia entre la cuenta propietaria declarada del lote y el actor autenticado, para evitar enviar bajo otra cuenta si la sesión cambia entre la comprobación y el POST. Este dato no concede permisos: debe contrastarse con la sesión. No ampliar la vida de sesión, quitar CSRF ni sustituirlos por una credencial offline. Si hay 401/419 o cambio de cuenta, detener el intento, conservar el lote y reanudar únicamente con la sesión correcta; no repetir una autenticación automáticamente.

Sesión PHP actual: cookie HttpOnly de sesión y CSRF gestionado por `Session.php`; el token vive en memoria del frontend. Por ello incluso en Android el envío sin página abierta solo puede funcionar mientras la sesión siga siendo válida. Al cerrar el navegador completo puede perderse la cookie de sesión.

## Archivos que se modificarían tras aprobación
- `frontend/src/pages/asistencias/TeacherAttendancePage.js`: persistir y recuperar las marcas de Primaria e integrar el indicador sin cambiar botones ni confirmación.
- Nuevos módulos pequeños propuestos `frontend/src/services/attendanceOfflineStore.js` y `attendanceSync.js`: IndexedDB, cola única y reintentos compartidos por página y worker.
- `frontend/src/services/attendanceService.js`: envío con identidad propietaria y confirmación de resultados; reutilizar el endpoint actual.
- `frontend/src/main.js` y, solo si resulta necesario, `authService.js`: activar recuperación/sincronización tras autenticación y coordinar cierre de sesión sin perder pendientes.
- `frontend/public/attendance-sw.js`: worker mínimo propuesto para eventos sync, sin interceptación general de fetch ni caché de respuestas autenticadas. Verificar publicación, alcance y MIME del worker generado dentro de la imagen `app` servida en EC2.
- `backend/app/Models/Attendance.php` y, si hace falta transportar campos, `AttendanceController.php`: reconocimiento idempotente y comprobación de cuenta, conservando permisos, revisiones y transacciones existentes.
- Pruebas específicas de almacenamiento, respuesta perdida, concurrencia y permisos; este documento y el índice de progreso.

La funcionalidad offline no requiere cambios de esquema ni nuevos servicios de servidor. PHP procesa peticiones normales; IndexedDB y el worker consumen recursos del dispositivo. En la arquitectura definitiva, `app` sirve HTTPS, PHP y el worker como JavaScript del mismo origen, mientras `db` ejecuta MySQL en la misma EC2. Seguir la [guía EC2 + Docker](../despliegue/guia_ec2_docker.md). Registrar el worker no exige manifiesto, instalación PWA ni aplicación móvil.

## Implementación y pruebas
En la etapa inicial se hizo análisis documental. Tras la autorización se implementó y probó lo indicado en «Resultado de la implementación» y «Verificación efectivamente ejecutada».

Pruebas previstas en base aislada: pérdida de red, recarga con pendientes, respuesta perdida, guardado parcial entre aulas, doble pestaña/dispositivo, revisión distinta, sesión expirada, cambio de cuenta, almacenamiento lleno, periodo cerrado y matrícula/tutoría modificada.

## Impacto
Sin dependencias, servicios externos ni migraciones propuestas. Almacenamiento acotado a las aulas consultadas y pendientes del docente, sin descargar toda la institución.

Separar por cuenta y contexto del sistema. No persistir contraseñas, cookies ni CSRF. El servidor revalida cada envío; la copia local no otorga permisos. IndexedDB no cifra por sí sola ni garantiza borrado físico; no prometer protección frente a quien accede al mismo perfil del navegador. Borrar lotes confirmados y renovar la copia mínima; preservar pendientes al expirar la sesión y no mostrarlos ni enviarlos desde otra cuenta. Un cierre voluntario con pendientes necesita un aviso para evitar pérdida silenciosa, sin introducir una pantalla adicional.

## Pendientes
Actualización tras implementación: las decisiones técnicas siguientes se concretaron como se indica en Resultado y Verificación. Quedan pendientes las pruebas de dispositivo y despliegue descritas arriba. No es necesaria otra aprobación para continuar verificaciones dentro del alcance autorizado.
La inexistencia de cierre horario de Primaria está confirmada y no requiere otra consulta. Se conservan íntegramente permisos de docentes y auxiliar. No se detectó una contradicción que obligue a modificar reglas de negocio.

Decisiones técnicas para concretar al implementar, dentro del alcance aceptado:
- Compartir la cola y el sincronizador entre página y worker, evitando dos implementaciones diferentes. Verificar que Vite publique los módulos compartidos y las rutas del worker correctamente, incluso si SIGAE se aloja en una subcarpeta; el nombre de archivo propuesto no obliga a duplicar código.
- Acotar el reconocimiento idempotente al envío offline docente de Primaria para no modificar accidentalmente el comportamiento del registro general, la auxiliar ni Secundaria. Una coincidencia no debe ejecutar UPDATE ni cambiar autoría o historial; una revisión distinta con estado diferente conserva el servidor.
- Definir y probar recuperación de reservas de envío, transacciones IndexedDB y límites de reintento. Son mecanismos internos; no agregan pantallas, permisos ni servicios.
- Verificar HTTPS, alcance del worker y rutas de API en despliegue. Detectar Background Sync por capacidad y conservar siempre la sincronización al reabrir. No se necesita elegir un proveedor nuevo ni instalar PWA.
- Conservar pendientes si se cierra sesión, aislados por cuenta y sin mostrarlos a otra persona. La expiración o cierre de sesión detiene envíos; la misma cuenta los retoma después de autenticarse. No prometer envío sin una sesión válida ni eliminar pendientes automáticamente por antigüedad.
- Tratar cambios de la misma marca mientras hay un envío en curso sin borrar la versión local más reciente al confirmar la anterior. Probar también que una incidencia de un lote no se anuncie como sincronización completa de todas las aulas.

Si aparece una necesidad real de cambiar esquema, autenticación, permisos o reglas se consultará antes de aplicarla. La implementación actual no requirió migraciones ni nuevas dependencias. Mantener la tarea 3 pendiente hasta cerrar las verificaciones restantes de esta tarea.

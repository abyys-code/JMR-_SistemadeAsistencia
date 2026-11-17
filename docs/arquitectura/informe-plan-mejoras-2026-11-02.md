# SIGAE: diagnóstico y plan de mejoras por etapas

Fecha: 2 de noviembre de 2026.

Estado: implementación de las seis etapas realizada tras la autorización posterior del usuario y validada en un entorno local aislado. Pendiente de aplicar las migraciones nuevas en la base de destino y de validar cámara/sonidos con el equipo físico de portería. Este documento conserva el diagnóstico inicial e incorpora al final el registro de implementación y pruebas.

## 1. Alcance y método

Se revisaron la estructura del proyecto, rutas frontend y API, páginas, componentes compartidos, servicios JavaScript, controladores y modelos PHP, servicios de validación y exportación, esquema SQL, migración y pruebas relacionadas.

El diagnóstico es estático. No se ejecutaron escrituras en la base de datos, compilaciones, pruebas que creen archivos, migraciones ni cambios en código operativo. La creación de este informe es la única escritura autorizada en esta fase.

La estructura real de la base desplegada y el funcionamiento en dispositivos deben verificarse durante la implementación. La presencia de una restricción en los archivos SQL no demuestra que esté aplicada en producción.

Hay cambios locales previos en estudiantes, estructura escolar, importación, lector QR y pruebas, además de otros archivos. Se consideran parte del estado inspeccionado y deberán preservarse. Este informe no atribuye esos cambios a la revisión.

Se conservarán JavaScript ES Modules, HashRouter, Vite, Tailwind, PHP MVC y PDO/MySQL. Se utilizarán las bibliotecas QR y el generador PDF existentes. No se propone reconstruir módulos ni introducir React o prototipos de Figma.

Los enlaces a archivos existentes son relativos al repositorio. Los archivos nuevos mencionados son propuestas, no archivos creados.

## 2. Reglas obligatorias y decisiones transversales

### 2.1. Continuidad operativa en portería

La estación QR debe operar durante toda la jornada de ingreso sin invalidación por inactividad del navegador, recolección de sesiones o el límite absoluto actual de ocho horas.

Hallazgos:

- [Session.php](../../backend/app/Core/Session.php) utiliza almacenamiento privado y `session.gc_maxlifetime=28800`.
- [AuthMiddleware.php](../../backend/app/Middleware/AuthMiddleware.php) destruye la sesión al superar 28800 segundos desde `authenticated_at`. Es un límite absoluto, aunque haya actividad; no es un temporizador de inactividad.
- El lector consulta estado cada 30 segundos, pero eso no elimina el límite absoluto. Los temporizadores pueden pausarse cuando el navegador queda en segundo plano.
- La cookie actual dura hasta el cierre del navegador. La suspensión del dispositivo y el cierre del navegador son situaciones diferentes de la inactividad de una pestaña.

Plan obligatorio:

1. Establecer en servidor un contexto de estación QR restringida y una política de sesión que cubra la jornada completa sin el vencimiento absoluto actual durante esa operación.
2. Alinear la vigencia lógica con la retención efectiva del almacenamiento de sesiones y la configuración del alojamiento. Cambiar solo una variable PHP o agregar un temporizador frontend es insuficiente.
3. Evitar que el mantenimiento de sesión dependa exclusivamente de actividad de teclado, cámara, sondeos de JavaScript o visibilidad de la pestaña.
4. Al recuperar visibilidad o conectividad, reconciliar sesión y operaciones pendientes sin perder lecturas ni exigir login por mera inactividad.
5. Conservar el cierre explícito, la revocación administrativa, los cambios de credenciales, la validación de cuenta habilitada y CSRF. La continuidad no anula estas causas legítimas de bloqueo.
6. Solicitar contraseña para abandonar el contexto restringido y recuperar el panel del auxiliar, cubriendo enlace, Atrás, hash directo y recarga.

No se almacenarán contraseñas en el cliente para reautenticar automáticamente. La persistencia tras cerrar completamente el navegador no se presupone como parte del requisito de continuidad por inactividad.

### 2.2. Independencia de personas, cuentas y registros académicos

`personas` es la identidad base. Una misma persona puede mantener relaciones con `usuarios`, `estudiantes` y `apoderados` a lo largo del tiempo. No debe duplicarse para representar un cambio de función.

Reglas obligatorias:

- `usuarios.estado` solo controla el ciclo de vida de la cuenta y sus accesos.
- Activar, desactivar o archivar una cuenta jamás modificará `estudiantes.estado`, matrículas, apoderados ni relaciones de `estudiante_apoderado`.
- La visibilidad de una relación familiar no dependerá del estado de una cuenta de autenticación de esa persona.
- La búsqueda de una identidad no bloqueará su reutilización como cuenta porque exista un registro académico inactivo o archivado. La habilitación de cada entidad se valida por separado.
- Reactivar una cuenta conservará `persona_id` y `usuario_id`, y se limitará a credenciales, estado y accesos autorizados. No actualizará automáticamente identidad, matrículas, vínculos familiares ni tutorías.
- La edición de identidad compartida y los cambios de tutoría serán operaciones explícitas con sus propias validaciones; no efectos secundarios de reactivación.

Conflictos confirmados con el código actual:

- `User::archive()` marca al estudiante de la misma persona como `ELIMINADO` al archivar la cuenta.
- `User::person()` bloquea documentos si encuentra usuarios archivados o estudiantes eliminados.
- `Student::guardian()` bloquea la búsqueda de personas por estados de otras entidades.
- `Student::detail()` oculta apoderados mediante condiciones sobre usuarios archivados y estudiantes eliminados de la misma persona.
- `Student::archive()` condiciona el archivo académico a la existencia de una cuenta y remite a eliminarla desde Usuarios. Ese flujo debe revisarse para que una operación académica no obligue a archivar autenticación.

Estas dependencias requieren revisión conjunta de consultas, mensajes, operaciones y pruebas. La mera eliminación de una sentencia de actualización no completa el desacoplamiento.

No se restaurarán automáticamente estudiantes que pudieron resultar afectados por la lógica anterior: el estado actual por sí solo no permite distinguir una eliminación académica legítima de un efecto colateral. Cualquier regularización histórica necesitará evidencia y una revisión separada.

### 2.3. Captura QR, tiempo y buffer de red

El cliente registrará cada lectura física junto con un timestamp de captura y la encolará inmediatamente, antes de esperar una respuesta de red. No sustituirá esa marca por la del reintento.

Contrato propuesto:

- Enviar token, identificador estable de operación y `capturado_en` en un formato inequívoco, por ejemplo ISO 8601 en UTC con milisegundos.
- El identificador y el timestamp se mantienen en todos los reintentos de la misma lectura.
- Registrar separadamente captura, recepción en servidor y persistencia. La puntualidad se determina por captura validada; la fecha de registro conserva el momento real de escritura.
- Usar la hora del servidor como referencia para sincronizar el reloj del cliente, reduciendo errores de reloj local. La captura del navegador corresponde al momento en que el decodificador entrega la lectura; no se puede prometer precisión física superior a la disponible en cámara y navegador.
- Validar en backend formato, desfase, timestamp no futuro, jornada, matrícula, horario y autorización de estación.
- Aceptar una antigüedad de captura de hasta 300 segundos respecto de la recepción de la solicitud en servidor. La espera interna de procesamiento no consumirá injustamente ese buffer.
- Una captura válida dentro del horario puede procesarse después del límite de puntualidad o del cierre si llega dentro del buffer. Los métodos actuales que exigen que el servidor esté aún dentro del ingreso deben adaptarse para esa recuperación.
- El buffer no amplía cinco minutos el límite de llegada puntual. Solo permite transportar una lectura que ya ocurrió; una captura posterior al límite seguirá siendo tardanza.
- Una operación sin confirmar que exceda cinco minutos se conservará como incidencia visible y no se registrará silenciosamente con una hora inventada. Requerirá resolución manual autorizada.
- Reintentar una operación ya confirmada devolverá el resultado existente sin reinsertar ni reclasificar la asistencia, aunque el reintento llegue fuera del buffer. Una solicitud nueva y antigua no se convierte por ello en válida.
- La unicidad diaria en base de datos se conserva como garantía final. El identificador de operación complementa esa garantía para recuperar respuestas perdidas; no la reemplaza.

Ejemplo: con límite puntual a las 08:00:00, una captura a las 07:59:58 recibida a las 08:03:00 corresponde a Presente. Una captura a las 08:00:10 recibida a las 08:00:12 corresponde a Tardanza.

El timestamp del cliente no constituye por sí mismo una prueba de tiempo confiable. El servidor aceptará la ventana acotada de cinco minutos y las comprobaciones anteriores; no aceptará horas arbitrarias. Si la cola cruza medianoche, la fecha se deriva de la captura validada y su jornada, nunca se reasigna automáticamente al nuevo día.

Para trazabilidad e idempotencia, en la tercera etapa se definirá una migración aditiva mínima que permita conservar captura y recepción, y asociar la operación con su resultado. Se decidirá entre columnas e índices sobre las estructuras existentes o una tabla técnica de operaciones según el contrato final. No se renombrarán tablas ni se reemplazará `asistencias`.

### 2.4. Integridad, compatibilidad y datos

- Mantener permisos en backend, CSRF, consultas preparadas y escape de texto en frontend.
- No eliminar físicamente históricos ni generar personas o asistencias duplicadas.
- Resolver el año vigente desde el servidor; no codificar 2026 como constante permanente.
- No completar datos ausentes con valores inventados.
- Las funcionalidades operativas y exportaciones usarán datos existentes. Las pruebas que escriban se ejecutarán únicamente en una base independiente, nunca mediante operaciones destructivas sobre `sigae_db`.
- Las decisiones de este apartado prevalecen sobre las alternativas inicialmente planteadas en el diagnóstico presentado en el chat.

## 3. Situación actual resumida

| Funcionalidad | Evidencia en el código | Trabajo pendiente |
| --- | --- | --- |
| Menú docente | Dos rutas renderizan la misma pantalla | Unificar acceso y entrada directa |
| Asistencia rápida | Existe marcado masivo de visibles | Borradores presentes iniciales y confirmación |
| Secundaria manual | Exige hora y deriva el estado del horario | Selección simple con validación servidor |
| Sesión de portería | Almacenamiento privado, pero límite absoluto de ocho horas | Continuidad durante jornada y retorno protegido |
| Duplicados QR | Transacciones, bloqueos e índice único | Recuperación de red y concurrencia con cola fiable |
| Hora QR | Clasificación exclusivamente con hora actual del servidor | Captura validada y buffer de cinco minutos |
| QR permanente | Recuperación del token y descarga sin regeneración | Verificación individual y masiva |
| Sonidos | Tonos distintos después de respuesta exitosa | Verificación en flujo y reintentos |
| Filtro de estudiante en reportes | Búsqueda que carga opciones | Retirada solicitada conservando búsqueda textual |
| Sexo | Etiqueta ya presente en estudiantes, texto libre | Uniformar opciones y validación |
| Reactivación | Activación para estado 0; archivo 2 excluido | Flujo de recuperación y desacoplamiento |
| Responsive | Grillas y menú móvil; tablas con scroll horizontal | Adaptación de listas, controles y modales |

## 4. Primera etapa: rol docente

Corresponde a los puntos 1.1, 1.2, 1.3 y 1.4 de la solicitud.

### Archivos, componentes y servicios

- [AsistenciasPage.js](../../frontend/src/pages/asistencias/AsistenciasPage.js): filtros, listado, navegación por aula, borradores, estados y guardado.
- [routes.js](../../frontend/src/router/routes.js) y [router/index.js](../../frontend/src/router/index.js): accesos y entrada por rol.
- [DashboardPage.js](../../frontend/src/pages/dashboard/DashboardPage.js): accesos a aulas y resúmenes.
- [attendanceService.js](../../frontend/src/services/attendanceService.js).
- [AttendanceController.php](../../backend/app/Controllers/AttendanceController.php), [Attendance.php](../../backend/app/Models/Attendance.php) y [Dashboard.php](../../backend/app/Models/Dashboard.php).
- Componentes compartidos y estilos detallados en la sexta etapa.

Tablas: `usuarios`, `roles`, `personas`, `tutorias`, `secciones_periodos`, `secciones`, `grados`, `niveles`, `anios_escolares`, `estudiantes`, `matriculas`, `calendario_escolar`, `asistencias` y `justificaciones`.

### Hallazgos

Las rutas `#/mis-secciones` y `#/asistencias` llaman al mismo componente y admiten al docente. Se muestran todos los filtros señalados por el usuario. El backend restringe estudiantes mediante tutorías vigentes, pero necesita una sección concreta para guardar. Si existen varias aulas, retirar el selector sin adaptar el flujo impediría registrar.

Los estudiantes sin registro aparecen pendientes. Existe “Marcar visibles presentes”, pero falta selección automática inicial y confirmación de guardado. El estado `JUSTIFICADO` está implementado y protegido contra modificaciones desde la lista.

### Implementación

1. Mantener “Mi aula y Mi asistencia” para el docente y abrir directamente su lista al iniciar sesión.
2. Retirar el acceso duplicado para ese rol y mantener la asistencia de auxiliar y administrador.
3. Resolver año y aulas autorizadas en servidor. Nivel, grado y sección serán contexto automático.
4. Conservar fecha, estado y búsqueda de estudiante como filtros.
5. Mostrar aulas automáticamente y agruparlas si hay varias. Mantener el alcance de cada guardado por sección y controlar resultados si se necesitan varias solicitudes.
6. Preparar como presentes, únicamente como borrador, estudiantes sin registro y habilitados de la jornada actual.
7. Conservar estados previamente guardados y justificaciones. No generar marcas al consultar fechas anteriores.
8. Mostrar Presente, Tardanza y Falta para marcar. Mantener justificaciones existentes como información protegida.
9. Añadir confirmación con fecha y cantidades por estado antes de persistir.
10. Adaptar el listado a celular con nombres y controles táctiles compactos.

### Impacto, riesgos y capas

Afecta navegación, consulta, borradores, guardado por lotes y resúmenes docentes. Los filtros no deben descartar marcas ni reducir accidentalmente el conjunto que el docente cree guardar. Se conservarán controles de revisión, restricciones de calendario y el límite de 200 registros por solicitud.

El año calendario y el periodo escolar pueden no coincidir. Si no existe una configuración vigente inequívoca, el sistema debe avisar y no elegir silenciosamente otro año.

Capas: frontend y backend. Sin modificación estructural prevista para esta etapa.

### Criterios de aceptación

Registro inicial, corrección, confirmación y cancelación; conservación de registros existentes; filtros con borradores; varias aulas; rechazo de secciones ajenas; preservación de justificaciones; uso móvil sin desplazamiento horizontal de la lista de marcación.

## 5. Segunda etapa: auxiliar y continuidad de portería

Corresponde a los puntos 2.1 y 2.2 y a la precisión obligatoria de sesiones.

### Archivos, controladores y servicios

- Archivos de asistencia de la primera etapa, especialmente `choose()`, `manualState()`, `permissions()` y `save()`.
- [ControlQrPage.js](../../frontend/src/pages/control-qr/ControlQrPage.js).
- [authService.js](../../frontend/src/services/authService.js), [api.js](../../frontend/src/services/api.js) y router.
- [AuthController.php](../../backend/app/Controllers/AuthController.php), `AuthMiddleware.php`, [RoleMiddleware.php](../../backend/app/Middleware/RoleMiddleware.php), `Session.php` y [LoginLimiter.php](../../backend/app/Core/LoginLimiter.php).
- [api.php](../../backend/routes/api.php).

Tablas: asistencia y estructura ya descritas, `configuracion_horarios`, `usuarios` y `roles`. El contexto restringido puede mantenerse en sesión; la retención efectiva debe comprobarse en el almacenamiento utilizado.

### Hallazgos e implementación

En secundaria presencial, la marcación manual exige hora para presente o tardanza y deriva el estado de ella. También se impiden faltas antes del cierre. “Volver al panel” es un enlace sin revalidación.

1. Eliminar la solicitud de hora en el registro manual y aceptar el estado seleccionado con validación de servidor.
2. Mantener clasificación automática para QR. Hora de escritura y hora de llegada no son intercambiables, particularmente al corregir una fecha anterior.
3. Adaptar la restricción actual de faltas antes del cierre al flujo manual simple solicitado, sin alterar automáticamente el procedimiento QR.
4. Implementar contexto de estación restringida y revalidación de contraseña para volver al panel.
5. Aplicar la política de continuidad de la sección 2.1 tanto a la expiración absoluta como al almacenamiento de sesiones.
6. Preservar sesión al suspender actividad de la pestaña y permitir recuperación después de una desconexión temporal.

### Impacto, riesgos y capas

Un modal frontend aislado sería evadible: el servidor debe impedir operaciones del panel mientras la estación está restringida. El contexto afectará otras pestañas de la misma sesión y debe mostrarse coherentemente.

La política de continuidad debe convivir con revocación de acceso, logout y cambio de credenciales. No se puede considerar suficiente el sondeo de 30 segundos actual.

Capas: frontend, backend y verificación de configuración de sesión del alojamiento. Sin nueva tabla obligatoria por esta función.

### Criterios de aceptación

Secundaria manual sin hora; retorno con contraseña correcta e incorrecta; acceso directo, Atrás y recarga; pestaña oculta e inactiva; continuidad al superar el límite de ocho horas simulado; conservación de sesión ante recolección conforme a la política; revocación y logout efectivos.

## 6. Tercera etapa: lector QR y recuperación de red

Corresponde a los puntos 3.1 a 3.4 y al timestamp obligatorio con buffer de cinco minutos.

### Archivos, componentes y servicios

- `ControlQrPage.js`, [qrService.js](../../frontend/src/services/qrService.js) y `api.js`.
- [QrController.php](../../backend/app/Controllers/QrController.php), `Attendance.php` y [StudentQr.php](../../backend/app/Models/StudentQr.php).
- [StudentQrSection.js](../../frontend/src/components/ui/StudentQrSection.js) y [BulkQr.js](../../frontend/src/components/ui/BulkQr.js).
- [qrImage.js](../../frontend/src/utils/qrImage.js), [qrDocument.js](../../frontend/src/utils/qrDocument.js), [attendanceSound.js](../../frontend/src/utils/attendanceSound.js).
- Posible utilidad local de cola persistente mediante APIs del navegador existentes, sin dependencia nueva.
- Migración aditiva nueva y actualización del esquema para instalación nueva, según el contrato de trazabilidad e idempotencia aprobado.

Tablas: `codigos_qr`, `asistencias`, `matriculas`, `estudiantes`, `personas`, calendario, horarios, estructura y cuentas. Posible tabla técnica de operaciones, si la evaluación de persistencia lo requiere.

### Concurrencia y cola: hallazgos

- Existe cola de hasta 20 lecturas, pero las de cámara se descartan mientras se procesa otra o hay pendientes.
- Una solicitud fallida sale de la cola y no se reintenta automáticamente.
- Abandonar la página elimina la cola en memoria.
- Cuando falla la consulta de estado se deshabilita la lectura; esto debe adaptarse para poder capturar y encolar durante una desconexión temporal de una estación ya autorizada.
- El backend devuelve asistencia existente en duplicados y utiliza transacciones y bloqueos.
- Bloquear filas de `roles` serializa también registros de estudiantes diferentes y puede ocasionar espera.
- Hay unicidad de matrícula por estudiante/año, fecha en calendario y asistencia por matrícula/jornada.

### Implementación de resiliencia

1. Capturar token, identificador de operación y timestamp desde el callback de lectura. Persistir antes de enviar.
2. Gestionar pendientes, en proceso, confirmadas y fallidas; permitir códigos distintos mientras otra solicitud está en curso.
3. Agrupar lecturas repetidas en espera sin perder la primera captura válida y sin confundir una nueva lectura con un reintento.
4. Reintentar errores recuperables con espera progresiva y límites, conservando token, operación y captura originales.
5. Mantener cola ante cortes y recarga, asociada a la estación/cuenta y jornada; impedir envío automático desde otra identidad.
6. Aplicar las validaciones de tiempo y el buffer de 300 segundos descritos en 2.3.
7. Adaptar `qrDay()`, `arrival()`, `scanQr()` y `registerEntry()` para recuperar capturas válidas después del límite o cierre sin usar la hora de reintento como llegada.
8. Diferenciar hora de captura aceptada y hora de recepción/persistencia; conservarlas para diagnóstico.
9. Resolver respuestas perdidas mediante operación y unicidad diaria. Un reintento no cambia el estado de una asistencia ya confirmada.
10. Evaluar bloqueo de sesión PHP y de filas MySQL antes de reducir la serialización. Probar concurrencia con sesiones diferentes.
11. Mostrar incidencias fuera de ventana, errores de autorización y operaciones que necesitan revisión; no reintentar indiscriminadamente errores permanentes.

El registro diario existente debe conservarse frente a solicitudes simultáneas de QR y marcación manual. No se sobrescribirá una falta, justificación u otra corrección existente mediante un reintento automático.

### Permanencia y descarga de QR

`StudentQr::detail()` reconstruye el token existente a partir del identificador emitido y la clave privada. Descargar o actualizar PNG no genera una identidad nueva. El proceso masivo emite códigos solo para estudiantes sin historial QR y conserva los vigentes.

Se comprobará contenido decodificado idéntico en descargas repetidas, individual y masiva, y después de una nueva matrícula. Conservar `QR_TOKEN_KEY` es necesario para recuperar los códigos emitidos. Un código revocado no se reactivará por descargar.

### Búsqueda e interfaz

Ya existe búsqueda por nombres, apellidos, documento y código. Se unificará su presentación con barra y botón Buscar, manteniendo selección y registro.

El manejador global del lector USB y la recuperación de foco no deben interceptar la escritura de nombres. La cámara, el lector físico y los resultados deben poder usarse sin cambiar entre dos pantallas equivalentes.

### Sonidos

Ya existen tonos distintos y se invocan después de respuesta exitosa, omitiendo duplicados. Se conservará esa base y se verificará que no suenen en fallo, antes de confirmación ni repetidamente al recuperar una operación. La disponibilidad de audio requiere interacción inicial y compatibilidad del navegador.

### Impacto, riesgos y capas

Afecta captura, reloj, permisos de estación, cola, horario, duplicados, búsqueda, cámara, USB y feedback. El cliente no confirmará asistencias mientras esté desconectado; mostrará pendientes.

Capas: frontend y backend; base de datos para trazabilidad e idempotencia si requiere nuevas columnas o una tabla técnica. Las filas históricas no recibirán timestamps de captura inventados. Las migraciones se prueban en base aislada y el esquema nuevo se mantiene consistente con ellas.

### Criterios de aceptación

- Mismo QR simultáneo: una asistencia y resultados consistentes.
- Dos estudiantes distintos: ambas lecturas conservadas.
- Captura puntual y recepción tardía dentro de cinco minutos: Presente.
- Captura después del límite: Tardanza aunque el envío sea inmediato.
- Captura válida antes del cierre y recuperación posterior dentro de ventana: registro aceptado.
- Límites de 300 segundos, timestamp futuro, reloj desfasado, fecha y jornada incorrectas: tratamiento explícito.
- Respuesta perdida después de commit y reintento fuera de ventana: recuperar resultado existente sin nueva fila.
- Pendientes fuera de ventana: incidencia visible, sin clasificación automática inventada.
- Recarga, desconexión, cierre explícito y cambio de usuario: sin pérdida silenciosa ni envío desde otra identidad.
- Sonidos solo tras confirmación y contenido QR estable en descargas.

## 7. Cuarta etapa: reportes y padrón

Corresponde a los puntos 4.1, 4.2 y 5.

### Archivos y servicios

- [ReportesPage.js](../../frontend/src/pages/reportes/ReportesPage.js), [reportService.js](../../frontend/src/services/reportService.js).
- [ReportController.php](../../backend/app/Controllers/ReportController.php), [AttendanceReport.php](../../backend/app/Models/AttendanceReport.php).
- [ReportMatrix.php](../../backend/app/Services/ReportMatrix.php), [ReportWorkbook.php](../../backend/app/Services/ReportWorkbook.php), [ReportPdf.php](../../backend/app/Services/ReportPdf.php).
- [EstudiantesPage.js](../../frontend/src/pages/estudiantes/EstudiantesPage.js), [studentService.js](../../frontend/src/services/studentService.js), [StudentController.php](../../backend/app/Controllers/StudentController.php), [Student.php](../../backend/app/Models/Student.php).

Tablas: asistencia, justificaciones, calendario, matrículas, estructura académica, estudiantes y personas.

### Implementación y hallazgos

1. Retirar selector de año en reportes y resolver periodo en backend para pantalla, PDF y Excel. La API no permitirá consultar otro año manipulando la solicitud.
2. Retirar el selector de estudiante y su lógica asociada cuando no tenga otros consumidores.
3. Conservar búsqueda textual útil. El selector actual sí tiene una función: Buscar consulta un endpoint y carga hasta 50 opciones; su eliminación es una simplificación solicitada, no la reparación de una ausencia total de lógica.
4. Cambiar únicamente la columna Discapacidad del padrón por Sexo.
5. Añadir `personas.genero` al listado; actualmente llega al detalle, pero no a esa consulta.
6. Mantener otras columnas, filtro y datos de discapacidad, y estructura general del padrón.

### Impacto, riesgos y capas

La retirada elimina selección por identificador individual, aunque siga funcionando la búsqueda textual. Los totales y exportaciones deben conservar coherencia y controles de revisión. Sin registro no equivale a Falta. Los valores vacíos de sexo se presentan como desconocidos, sin inferirlos.

Capas: frontend y backend. Sin cambio estructural previsto.

### Criterios de aceptación

Totales iguales entre pantalla, PDF y Excel; año vigente automático y rechazo de otros periodos; búsqueda textual; columna Sexo equivalente para administrador y auxiliar; conservación del resto del padrón.

## 8. Quinta etapa: administración y desacoplamiento de entidades

Corresponde a los puntos 6.1 a 6.5 y a las reglas de independencia de personas y cuentas.

### Archivos, controladores y servicios

- [UserForm.js](../../frontend/src/pages/usuarios/UserForm.js), [UsuariosPage.js](../../frontend/src/pages/usuarios/UsuariosPage.js), [userService.js](../../frontend/src/services/userService.js).
- [UserController.php](../../backend/app/Controllers/UserController.php), [User.php](../../backend/app/Models/User.php).
- [AcademicController.php](../../backend/app/Controllers/AcademicController.php), [Academic.php](../../backend/app/Models/Academic.php), [academicService.js](../../frontend/src/services/academicService.js), [SchemaVersion.php](../../backend/app/Services/SchemaVersion.php).
- [StudentForm.js](../../frontend/src/pages/estudiantes/StudentForm.js), [StudentInput.php](../../backend/app/Services/StudentInput.php), [StudentImport.php](../../backend/app/Services/StudentImport.php).
- Páginas, servicio, controlador y modelo de estudiantes; `ReportPdf.php`; rutas API.
- Sesiones y autenticación para invalidar accesos previos cuando corresponda a cambios de credenciales o reactivación.

Tablas: `personas`, `usuarios`, `roles`, `tutorias`, estructura académica, `asignaciones_docentes`, `estudiantes`, `apoderados`, `estudiante_apoderado`, `matriculas`, y referencias históricas de asistencia y justificaciones.

### 8.1. Tutorías de primaria y secundaria

El formulario y `User::syncTutoria()` restringen expresamente a primaria. El esquema ya admite ambos niveles.

Ampliar selección y validación a ambos niveles, incluyendo aulas habilitadas sin alumnos o asistencias. Mantener carácter opcional, historial y un tutor vigente por aula/año. Revisar la finalización de tutorías anteriores para no retirar asignaciones de otro nivel accidentalmente.

Una tutoría otorga acceso a asistencia de esa sección: el alcance debe verificarse junto con `Attendance::scope()` y el resumen docente. La reactivación de una cuenta no reasignará ni finalizará tutorías por efecto secundario.

### 8.2. Sexo

Estudiantes ya utiliza la etiqueta Sexo, pero como texto libre; usuarios conserva Género. Sustituir por opciones Masculino/Femenino y validar en servidor conservando la columna física `personas.genero`.

La validación es compartida con apoderados e importación. Debe conservar datos históricos opcionales o no normalizados sin asignaciones arbitrarias. La normalización de un valor se hará con correspondencia explícita; no se inferirá de nombres.

### 8.3. Ficha individual en PDF

Añadir “Descargar ficha de estudiante” para administrador y endpoint protegido de lectura. El documento incluirá datos personales, académicos, discapacidad, apoderados, historial mostrado y la información de la sección QR que corresponda, con formato formal para impresión.

Conservar botones QR. La exportación no generará códigos ni modificará identidad o relaciones. Reutilizar el generador PHP mediante una adaptación o servicio dedicado, evitando afectar la salida de reportes existente.

### 8.4. Usuarios y docentes en PDF

Exportación completa, independiente de la paginación de 20 registros, con nombres y apellidos, documento, teléfono, correo y sección de tutoría. Obtener teléfonos y tutorías con nivel, grado, sección y periodo desde la base.

Usuarios sin tutoría mostrarán Sin tutoría; asignaciones finalizadas no se presentarán como vigentes. Evitar duplicar personas al unir varias tutorías. Verificar saltos de página, textos largos y encabezados. No incluir contraseñas, hashes ni revisiones internas.

### 8.5. Recuperación y reactivación

El código usa 1 para cuenta habilitada, 0 para desactivada y 2 para archivada. El archivo queda excluido de `detail()` y bloqueado en `person()`, impidiendo el flujo solicitado.

1. Desacoplar primero estados y visibilidad conforme a la sección 2.2.
2. Buscar identidad por documento en toda la base y devolver cuenta asociada y estado, sin exponer credenciales.
3. Para cuenta activa, evitar duplicación y permitir dirigirse a su gestión existente.
4. Para cuenta desactivada o archivada, ofrecer reactivación explícita transaccional con control de revisión.
5. Reutilizar IDs; validar documento, username y cuenta única por persona ante concurrencia.
6. Limitar la reactivación a estado, credenciales y accesos autorizados. La identidad compartida y las relaciones académicas o familiares permanecen intactas.
7. Permitir configuración explícita posterior de rol y tutoría con sus validaciones históricas. Las relaciones docentes previas pueden impedir cambios de rol incompatibles.
8. Retirar Introducir otra persona y centralizar la determinación de persona existente o nueva en Buscar persona por documento.
9. Invalidar sesiones anteriores según la política definida para reactivación y cambios de credenciales; no permitir que una sesión previa recupere acceso inadvertidamente.

### Impacto, riesgos y capas

La independencia afecta más que usuarios: detalle del estudiante, búsqueda y reutilización de apoderados, mensajes de archivo, importación y pruebas deben revisarse. Un exalumno podrá obtener cuenta de auxiliar sin alterar su registro académico; un apoderado con cuenta administrativa seguirá visible como apoderado al archivar dicha cuenta.

Capas: frontend y backend. El esquema actual permite la mayor parte de estas funciones. Si se requiere persistir auditoría o versión adicional de acceso, se justificará una migración aditiva separada. No se renombrará `genero` ni se duplicarán personas.

### Criterios de aceptación

Tutorías de ambos niveles y aulas sin matrícula; historial de reasignación; sexo validado; PDFs con datos existentes, multipágina y lectura sin escrituras; reactivaciones concurrentes sin duplicación.

Verificar antes/después que activar, desactivar, archivar y reactivar cuentas no cambian estados académicos, matrículas, filas de apoderados ni vínculos familiares. Probar una misma persona como exalumno y auxiliar, y como apoderado y administrador. La cuenta archivada no debe ocultar su parentesco.

## 9. Sexta etapa: coherencia visual y responsive general

Corresponde a los puntos 7 y 8.

### Archivos y componentes

- [icons/index.js](../../frontend/src/assets/icons/index.js).
- [Sidebar.js](../../frontend/src/components/layout/Sidebar.js), [Header.js](../../frontend/src/components/layout/Header.js), [Layout.js](../../frontend/src/components/layout/Layout.js).
- [Modal.js](../../frontend/src/components/ui/Modal.js), [Card.js](../../frontend/src/components/ui/Card.js), [main.css](../../frontend/src/styles/main.css).
- Todas las páginas anteriores, [EstructuraPage.js](../../frontend/src/pages/academico/EstructuraPage.js), [CalendarioPage.js](../../frontend/src/pages/academico/CalendarioPage.js), [LoginPage.js](../../frontend/src/pages/auth/LoginPage.js) y router.

### Hallazgos e implementación

El icono school tiene `w-7 h-7 text-blue-600`; los restantes usan generalmente `w-5 h-5` y color heredado. Normalizar tamaño, alineación y blanco en la barra lateral. Como también aparece sobre tarjetas claras, no se impondrá blanco global al SVG.

La asistencia suma anchos mínimos y diversas tablas dependen de `overflow-x-auto`. Revisar listas móviles, botones táctiles, filtros, formularios verticales, cabeceras, paginación, textos largos, teclado móvil y foco. En matrices extensas de reportes, mantener el desplazamiento necesario dentro del componente sin desbordar toda la página.

El router conecta `dispose()` para la vista independiente QR, pero no igual para páginas normales. Revisar la limpieza al incorporar manejadores o trabajo pendiente para evitar respuestas tardías sobre vistas abandonadas.

### Impacto y capas

Los componentes compartidos pueden afectar todos los roles; se limitarán reglas globales y se comprobarán sus consumidores. Frontend exclusivamente, sin cambio de tablas.

### Criterios de aceptación

Revisar 320, 360, 390, 768, 1024 y 1440 píxeles, orientación horizontal, navegación táctil y teclado; modales con teclado visible y ausencia de scroll horizontal innecesario de la página. No generar capturas adicionales sin petición.

## 10. Base de datos y estrategia de migraciones

Referencias: [sigae_db_actualizada.sql](../../database/sigae_db_actualizada.sql), [20261027_simplificacion.sql](../../database/migrations/20261027_simplificacion.sql) y `SchemaVersion.php`.

Antes de implementar, inspeccionar en lectura la estructura de destino para confirmar InnoDB, claves foráneas e índices únicos. `SchemaVersion` comprueba algunas columnas, no todas las restricciones.

| Cambio | Necesidad prevista de esquema |
| --- | --- |
| Menú, responsive y filtros docentes | No |
| Registro manual simple y confirmación | No |
| Sesión continua y retorno con contraseña | No necesariamente; revisar almacenamiento efectivo |
| Cola QR con captura, recepción e idempotencia persistente | Evaluar migración aditiva mínima en etapa 3 |
| QR permanente | Conservar esquema e identidad existentes |
| Reportes y columna Sexo | No |
| Tutorías de secundaria | No, si la migración vigente está aplicada |
| Etiqueta Sexo y opciones | Conservar `personas.genero` |
| PDFs nuevos | No |
| Desacoplar cuentas y relaciones | No para retirar dependencias de aplicación; verificar triggers reales |
| Reactivación y versión/auditoría de accesos | Solo si el diseño final exige campos adicionales |

No se ejecutará el SQL completo sobre una base existente. Las migraciones serán separadas, con compatibilidad de datos históricos y prueba de restauración cuando corresponda. Una migración nueva no debe volver a ejecutar la simplificación ya aplicada.

## 11. Validación por etapa y regresiones

El cierre de cada etapa incluirá compilación frontend, validación PHP y pruebas pertinentes de modelo/HTTP, más revisión de los roles afectados. No se presume que una prueba antigua siga representando la regla de negocio vigente.

Referencias principales:

- [package.json](../../package.json): `npm run build` y `npm test`.
- [system-updates.php](../../backend/tests/system-updates.php) y [system-updates-http.mjs](../../backend/tests/system-updates-http.mjs).
- [attendance-concurrency.php](../../backend/tests/attendance-concurrency.php), [attendance-http.mjs](../../backend/tests/attendance-http.mjs).
- [qr-concurrency.php](../../backend/tests/qr-concurrency.php), [qr-http.mjs](../../backend/tests/qr-http.mjs), [qr-mysql.php](../../backend/tests/qr-mysql.php).
- [users-mysql.php](../../backend/tests/users-mysql.php), [users-http.mjs](../../backend/tests/users-http.mjs), [users-concurrency.php](../../backend/tests/users-concurrency.php).
- [archive-mysql.php](../../backend/tests/archive-mysql.php), [archive-http.mjs](../../backend/tests/archive-http.mjs), [archive-concurrency.php](../../backend/tests/archive-concurrency.php).
- [reports-http.mjs](../../backend/tests/reports-http.mjs), [reports-mysql.php](../../backend/tests/reports-mysql.php).
- [attendance-sound.mjs](../../frontend/tests/attendance-sound.mjs).

Conflictos conocidos en pruebas:

- `system-updates.php` espera que la tutoría de secundaria sea rechazada y utiliza hora manual en secundaria. Debe adaptarse al nuevo comportamiento.
- Pruebas QR antiguas todavía esperan regeneración, operación retirada. No deben recuperarse esas operaciones para hacer pasar pruebas desactualizadas.
- Las pruebas de archivo deben dejar de esperar propagación de estado hacia estudiantes o ocultación de apoderados por cuenta archivada.
- El test de sonido comprueba frecuencias, pero no demuestra por sí solo que la interfaz omita éxito ante un fallo de red. Hace falta validar el flujo completo.
- Añadir casos significativos de continuidad de sesión, captura/recepción en límites de horario y cinco minutos, commit con respuesta perdida, y estados independientes de entidades compartidas.

Toda prueba con escrituras requiere la base aislada y los permisos correspondientes. No se usarán operaciones destructivas en `sigae_db`. No se cargarán personas ficticias en funcionalidades operativas para demostrar las mejoras.

## 12. Orden de ejecución y entregables

| Etapa | Entregable comprobable | Dependencias relevantes |
| --- | --- | --- |
| 1 | Docente con entrada directa, lista móvil, filtros mínimos y guardado confirmado | Tutorías y periodo vigentes existentes |
| 2 | Secundaria manual simple, portería continua y retorno protegido | Reutilizar seguridad y sesiones; preparar contexto para etapa 3 |
| 3 | QR con captura validada, cola recuperable, buffer de cinco minutos, duplicados y sonidos consistentes | Contexto continuo de etapa 2 y migración aditiva si corresponde |
| 4 | Reportes del periodo vigente y padrón con Sexo | Conservar contratos de exportación y registros históricos |
| 5 | Tutorías de ambos niveles, Sexo, PDFs y cuentas recuperables con entidades independientes | Desacoplar estados antes de habilitar recuperación |
| 6 | Componentes y pantallas revisados en móvil, tablet y escritorio | Verificar todas las etapas anteriores |

La adaptación móvil del docente y del lector se realiza en sus propias etapas; la sexta consolida y comprueba el conjunto. Cada etapa debe comprobar que las anteriores siguen funcionando antes de pasar a la siguiente.

El usuario autorizó posteriormente continuar con la implementación por etapas. El apartado siguiente registra los cambios realizados y sus verificaciones.

## 13. Registro de implementación y validación

### 13.1. Cambios realizados

| Etapa | Resultado implementado | Archivos nuevos principales |
| --- | --- | --- |
| 1 | Entrada docente directa, acceso único a asistencia, aulas automáticas, tres filtros, lista móvil, borradores presentes del día y confirmación con conteos. Se conservan estados existentes y marcas al filtrar. El año vigente se comprueba en backend. | `TeacherAttendancePage.js`, `CurrentSchoolYear.php` |
| 2 | Selección manual de estado en secundaria sin solicitar hora. Estación QR restringida en servidor, continuidad por encima del límite absoluto del panel y contraseña para volver. Retención privada de sesiones de siete días, con controles de revocación conservados. | `UnlockPage.js` |
| 3 | Cola persistida antes del envío, captura UTC con milisegundos, reintentos con espera progresiva, incidencias explícitas e idempotencia persistente. El servidor acepta hasta 300 segundos desde captura a recepción y calcula puntualidad con la captura validada. | `QrCapture.php`, `qrQueue.js`, migración `20261102_operaciones_qr.sql` |
| 4 | Reportes del año vigente sin selector anual ni selector redundante de estudiante; búsqueda textual conservada. Padrón con Sexo, manteniendo sus demás columnas y datos de discapacidad. | Sin módulo adicional |
| 5 | Tutorías de ambos niveles, selección y validación de Sexo, ficha individual y directorio PDF, recuperación por documento y reactivación sin efectos sobre estudiantes o parentescos. Se versionan accesos al cambiar estado para invalidar sesiones anteriores. | `DirectoryPdf.php`, `sexField.js`, migración `20261102_cuentas_sesion.sql` |
| 6 | Icono escolar alineado y blanco en menú lateral, tablas simples con presentación móvil, controles táctiles y campos que evitan zoom automático en móvil. Limpieza de vistas conectada en el router. Las matrices conservan desplazamiento dentro de su contenedor. | `responsiveTables.js` |

No se añadieron dependencias de producción. Las utilidades de pruebas usan PHP, Node y Chrome disponibles en el entorno. Se preservaron los cambios locales anteriores.

### 13.2. Decisiones concretas

- Las aulas docentes se consultan automáticamente. El guardado se divide por aula y, si hace falta, en lotes de hasta 200 registros. Cada lote es transaccional. Si uno falla, se informa cuántos registros anteriores quedaron confirmados y se conservan las marcas pendientes; no se presenta todo el conjunto como una única transacción global.
- La selección inicial de presentes es un borrador del día actual. Abrir una consulta histórica no crea presentes y volver a abrir una jornada no reemplaza faltas, tardanzas o justificaciones existentes.
- En una corrección manual sin evidencia de llegada, no se inventa `hora_ingreso`. La hora real de escritura queda registrada automáticamente. El QR sí conserva la llegada validada.
- La continuidad de portería aplica mientras la sesión está restringida al escáner. El panel mantiene su política de autenticación y requiere contraseña para recuperar acceso. Cerrar el navegador por completo no equivale a dejar una pestaña inactiva.
- Las operaciones QR conservan captura y recepción en `operaciones_qr`, junto al identificador de asistencia y el resultado confirmado. Los reintentos conservan UUID y timestamp; una repetición ya confirmada puede recuperar su resultado después de cinco minutos.
- Una nueva lectura fuera del buffer queda como incidencia; no se transforma silenciosamente en una llegada de la fecha u hora actual. Los índices diarios y las transacciones impiden que lecturas repetidas creen asistencias adicionales.
- La clasificación QR compara la captura con precisión de milisegundos. El buffer no amplía el límite de puntualidad.
- La cola se limita a 100 pendientes/incidencias por cuenta y navegador. Si no se puede persistir una lectura se informa y no se envía como si estuviera asegurada. Las incidencias requieren revisión explícita antes de retirarlas.
- En navegadores con Web Locks, una sola pestaña del mismo usuario opera el escáner y su cola. Otros dispositivos mantienen sus propias colas; el servidor controla sus solicitudes simultáneas.
- Descargar o actualizar la imagen QR sigue recuperando el identificador existente. Los sonidos se emiten después de la confirmación y se omiten para duplicados.
- El cambio de cuenta no elimina, reactiva ni oculta estudiantes o vínculos familiares. La reactivación conserva identidad y relaciones, exige nueva contraseña e invalida sesiones anteriores. Los cambios de tutoría se realizan por separado.
- La tutoría se gestiona por nivel y año. Cambiar la de secundaria conserva la de primaria y viceversa. Si existen varias tutorías históricas simultáneamente vigentes dentro de un nivel, el backend exige revisión individual antes de reemplazarlas en bloque.
- Los valores de sexo anteriores no normalizados pueden conservarse sin cambio al editar. Nuevos valores deben ser Masculino, Femenino o ausencia de información opcional; no se infieren valores.
- Los PDFs nuevos son endpoints de lectura exclusivos de administrador. El directorio considera todos los resultados de sus filtros, no solo la página visible, e incluye las tutorías del periodo vigente.

### 13.3. Pruebas ejecutadas

Se utilizó MariaDB temporal con almacenamiento en `/tmp`, socket propio y bases con prefijo `sigae_test_updates_`. El servicio MySQL configurado originalmente no estaba disponible. Las pruebas no escribieron en la base institucional.

| Verificación | Resultado |
| --- | --- |
| `npm run build` | Correcto |
| Validación sintáctica de 38 archivos PHP de aplicación, rutas y pruebas nuevas | Correcta |
| `npm test` con conexión a MariaDB temporal | Correcto: esquema nuevo, validaciones, roles, tutorías, identidad compartida, recuperación, timestamp, PDF, sonido y cola |
| `backend/tests/system-updates-http.mjs` | Correcto: roles, CSRF, importación, exportaciones, estación restringida, retorno con contraseña y continuidad con diez horas simuladas desde autenticación |
| `backend/tests/improvements-concurrency.php` | Correcto: misma operación simultánea, distintas lecturas del mismo QR, estudiantes diferentes y rollback de asistencia si falla la persistencia de la operación |
| `backend/tests/improvements-migration.php` | Correcto: ambas migraciones nuevas aplicadas a otra base independiente conservan campos, IDs y credenciales anteriores |
| `frontend/tests/improvements-browser.mjs` | Correcto en Chrome: entrada y guardado docente, filtros con borradores, formularios, reactivación por documento, caída de red simulada, sincronización y retorno protegido del QR |
| Responsive a 320, 360, 390, 768, 1024 y 1440 píxeles | Sin desbordamiento horizontal de página en las vistas y formularios recorridos |
| Inspección de PDF con `pdfinfo` y extracción con `pdftotext` | Archivos PDF 1.4 A4 válidos con los datos esperados |
| `git diff --check` | Correcto |

Las pruebas de navegador no generan capturas. La validación de tamaño y flujos no sustituye una prueba física de cámara, lector USB y reproducción de audio en el dispositivo de portería. La continuidad de diez horas se verifica modificando tiempos de una sesión de prueba; no se afirma una ejecución física de diez horas.

Las pruebas antiguas basadas en `.temp/student-tests/fixture.json` contienen expectativas anteriores, entre ellas regeneración de QR y propagación del archivo de cuenta. La validación vigente para estas mejoras es la suite actual y los casos nuevos indicados arriba; no se afirma que toda la colección histórica de pruebas haya sido ejecutada o adaptada.

### 13.4. Activación en una base existente

Antes de publicar la imagen `app` en la arquitectura definitiva de una EC2 con Docker Compose, siguiendo la [guía operativa](../despliegue/guia_ec2_docker.md):

1. Verificar respaldo y estructura de la base de destino, incluida la migración de simplificación ya documentada. No volver a ejecutar una migración aplicada.
2. Aplicar una sola vez [20261102_cuentas_sesion.sql](../../database/migrations/20261102_cuentas_sesion.sql), que añade `usuarios.version_acceso` conservando valores anteriores.
3. Aplicar una sola vez [20261102_operaciones_qr.sql](../../database/migrations/20261102_operaciones_qr.sql), que añade el registro técnico de operaciones sin modificar asistencias anteriores.
4. Publicar la imagen versionada que incorpora backend y frontend compilado; conservar los volúmenes externos de MySQL, sesiones y temporales sobre EBS cifrado. Ejecutar las migraciones pendientes como tareas explícitas del contenedor, no en cada arranque. Los cambios de versión de autenticación pueden requerir que las sesiones abiertas vuelvan a iniciar sesión una vez al desplegar.
5. Comprobar HTTPS, permisos de cámara/audio, retención del almacenamiento privado de sesiones y disponibilidad de almacenamiento local en la terminal.
6. Validar con el equipo de portería el inicio de cámara, lectura USB, sonidos y retorno protegido. Conservar `QR_TOKEN_KEY`; no reemplazarla durante el despliegue.

En una instalación nueva, el esquema completo ya incorpora las dos estructuras; no deben aplicarse de nuevo estas migraciones encima de ese esquema.

Las migraciones de destino y la publicación no se ejecutaron automáticamente. La implementación y las verificaciones quedaron en el repositorio y en bases aisladas. Tampoco se restauraron estados académicos históricos que pudieran haber sido alterados por la lógica anterior, porque requieren evidencia individual.

# 4. Gestión de administradores

Estado: En implementación. Cambios aprobados implementados y pruebas aisladas correctas; pendiente despliegue autorizado de migración y validación visual móvil.

## Implementación y resultados actuales
El usuario aprobó cuentas individuales del mismo nivel, verificación de contraseña propia, restablecimiento ajeno, último acceso nullable y etiqueta de desactivación. No se implementó auditoría completa, jerarquía ni roles nuevos. Las secciones siguientes conservan el análisis previo; este apartado registra lo efectivamente realizado.

- `UserForm.js` reutiliza edición y añade contraseña actual solo para la propia cuenta. Se envía únicamente si se establece una contraseña nueva. `User::update()` exige verificarla bajo bloqueo y aplica LoginLimiter; no basta el control del navegador. Restablecer contraseñas ajenas conserva su autorización actual. La invalidación de sesiones existente en UserController se mantiene.
- `AuthController::login()` registra el último acceso después de verificar credenciales/habilitación y regenerar sesión, antes de responder éxito. Un fallo de escritura destruye la sesión recién creada y propaga el error. No se toca navegación, me(), desbloqueo QR ni edición de perfil.
- `User.php` escribe UTC con gmdate y devuelve fecha ISO con Z solo en el listado administrativo. El dato no forma parte de la revisión de edición, evitando conflictos por cada login.
- `UsuariosPage.js` sustituye Estado por Último acceso, conserva filtros y acciones y muestra Desactivado junto al nombre cuando corresponde. `lastAccess.js` formatea Hoy/Ayer/fecha en America/Lima, con NULL como Sin acceso registrado. Sin columna de contraseñas ni dependencias nuevas.

### Base de datos y despliegue pendiente
Inspección de solo lectura de las columnas reales de usuarios: id, persona_id, rol_id, username, password_hash, estado y version_acceso. No había dato equivalente de último acceso. No se inspeccionaron contraseñas ni se modificaron cuentas institucionales.

Preparada `database/migrations/20261107_ultimo_acceso.sql`: aditiva y repetible, agrega DATETIME NULL sin rellenar historial. Probada solo en base aislada. `database/sigae_db_actualizada.sql` incluye el campo para nuevas instalaciones. `database/bd.sql` se conserva porque su encabezado lo identifica explícitamente como referencia histórica legada, no como instalador actual.

La migración NO se aplicó a la base institucional. Hasta que se autorice y aplique, login y listado son compatibles: se omite el registro si falta la columna y se devuelve NULL para mostrar Sin acceso registrado. No se ejecuta DDL desde la aplicación. Tras respaldo y autorización, aplicar la migración mediante el procedimiento de despliegue y verificar columnas y un login controlado; no se propone reconstruir usuarios.

### Pruebas efectivamente ejecutadas
- `npm test`: correcto en base MySQL independiente. Nuevos casos en `backend/tests/admin-account-cases.php`: contraseña actual ausente/incorrecta rechazada, cambio propio correcto, restablecimiento ajeno conservado, revisión de edición estable tras login, fecha UTC en listado, consultas sin actualización, rechazo de autoeliminación, compatibilidad sin campo y migración aplicada dos veces con NULL intacto.
- `node backend/tests/system-updates-http.mjs`: correcto contra servidor local y base ficticia. Login correcto registra fecha; contraseña errónea, me y consultas posteriores no la cambian. Regresiones de permisos, CSRF, sesiones y módulos existentes correctas.
- `node frontend/tests/last-access.mjs`: correcto para NULL, Hoy/Ayer alrededor de medianoche de Lima y cambio de año. `node frontend/tests/user-form.mjs`: regresión de conservación de datos correcta.
- `npm run build`, sintaxis PHP y `git diff --check`: correctos. No se agregaron paquetes.

En la primera prueba de migración repetida, el no-op SELECT generó un resultado pendiente en PDO e impidió la siguiente sentencia. Se cambió el no-op a SET; la suite completa volvió a pasar. No se presentó esa ejecución fallida como exitosa.

No se probó todavía la nueva presentación en un teléfono físico, la interacción completa de cambio propio desde navegador ni el fallo forzado del UPDATE de login. Tampoco se ejecutó una prueba nueva de retiros concurrentes del último administrador: se mantuvo la protección existente. Estas verificaciones y el despliegue quedan pendientes; no se afirma que se hayan ejecutado.

### Impacto real
Una escritura adicional por login cuando existe el campo y una consulta de metadatos para compatibilidad; el listado agrega un dato por fila y una comprobación de esquema, no consultas por usuario. Sin índice, tabla, servicio externo o proceso permanente nuevo. Conserva permisos, identidad e historial. Las cuentas y bases utilizadas para probar son ficticias; se retiran las bases temporales de esta ejecución.

## Objetivo
Garantizar continuidad institucional mediante cuentas personales de administradores y permitir cambiar la contraseña propia verificando la actual.

## Funcionamiento actual comprobado
`usuarios` vincula una `persona` con un único `rol`. Las tutorías/asignaciones relacionan docentes y aulas, pero no son requisito para crear un ADMINISTRADOR. El directorio general ya permite seleccionar ese rol y crear otra cuenta habilitada. No hace falta desarrollar otra creación de administradores ni convertir un docente en una identidad genérica.

`UserController` y `User::atomic()` exigen administrador habilitado para gestionar cuentas. `User::role()` comprueba el rol solicitado. `protectAdmin()` impide desactivar la cuenta propia, quitarse el rol administrativo y dejar al sistema sin administradores activos; bloquea las filas de roles para serializar operaciones concurrentes. Las cuentas se retiran lógicamente conservando relaciones históricas.

El formulario de edición permite cambiar contraseñas desde gestión administrativa, pero no pide la contraseña actual. No se encontró un endpoint específico de cambio de contraseña propia. `AuthController` usa `password_verify` al iniciar sesión; `User` usa `password_hash(PASSWORD_DEFAULT)`, mínimo seis caracteres y máximo 72 bytes. La versión de credenciales depende del hash, rol y versión de acceso, permitiendo invalidar sesiones antiguas. No se necesita cambiar esos límites para esta tarea.

La afirmación de que la cuenta administrativa actual pertenece a un docente procede del requerimiento; no se inspeccionaron ni modificaron identidades reales para comprobar ese caso. El modelo tiene un solo rol por cuenta: no se añadirá multirrol ni se moverán tutorías automáticamente.

## Archivos y tablas
Revisados: `backend/app/Models/User.php`, `Controllers/UserController.php`, `AuthController.php`, `Core/Session.php`, `Core/LoginLimiter.php`, `frontend/src/pages/usuarios/UserForm.js`, servicios de autenticación y componentes de cuenta. Tablas: `personas`, `usuarios`, `roles`; relaciones a `tutorias` y `asignaciones_docentes` para preservar historial.

## Riesgos y alternativa recomendada
### Revisión solicitada: administradores del mismo nivel
Se confirma que la alternativa más sencilla es la gestión existente: varias cuentas personales con el mismo rol ADMINISTRADOR. No se propone un superadministrador, jerarquía, rol nuevo, tabla de administradores ni transferencia de identidad. El plan anterior tampoco requería una jerarquía; esta revisión lo deja explícito.

En los controladores, modelo y frontend revisados no se encontró una excepción por ID 1, nombre de usuario inicial o condición de fundador. La protección visible del botón Eliminar compara el ID de la cuenta con el usuario autenticado, no con una cuenta inicial fija. El backend aplica dos reglas generales: no retirarse/desactivarse a sí mismo y no retirar al último administrador habilitado. Las mismas reglas rigen para la cuenta inicial y las posteriores. La edición con cambio de rol también pasa por protectAdmin.

Por tanto, según el código, otro administrador habilitado puede retirar lógicamente o desactivar al administrador inicial, siempre que permanezca un administrador activo y se cumplan las validaciones existentes. El método de desactivación existe en backend; el listado actual expone Eliminar, no un botón independiente de desactivación. No se propone añadir uno en esta tarea. No se probaron ni modificaron cuentas reales, triggers o personalizaciones externas de la base institucional; el hallazgo se limita al repositorio.

La continuidad consiste en crear o habilitar una cuenta nominal autorizada desde Usuarios, comprobar su acceso y gestionar después la salida del anterior desde otra cuenta administrativa. No renombrar al anterior con los datos del sucesor: sus identificadores siguen asociados a sus actuaciones históricas. Tampoco cambiar el rol de un docente con tutorías/asignaciones sin respetar las protecciones actuales.

### Cambio propio y restablecimiento de otra cuenta
Conservar el restablecimiento administrativo existente para cuentas ajenas. Agregar la comprobación de contraseña actual para el cambio propio, reutilizando el formulario de edición siempre que permita distinguir claramente ambas operaciones. La verificación debe aplicarse en el backend también a la ruta actual de edición cuando actor y cuenta destino coincidan: un formulario o endpoint nuevo por sí solo dejaría disponible la ruta anterior sin esa comprobación.

Una opción separada «Cambiar mi contraseña» es opcional de interfaz, no requisito ni justificación para duplicar lógica. La propuesta mínima recomendada es mostrar Contraseña actual únicamente al cambiar la contraseña de la propia cuenta en el formulario existente. El servidor decide el caso por sesión e ID destino; no confía en un indicador del navegador. Para restablecer la contraseña de otro usuario conserva las autorizaciones actuales y no exige conocer la contraseña de ese usuario.

`UserController::write()` ya destruye la sesión cuando se modifica la contraseña propia y devuelve requiere_login. Conservar ese comportamiento; no hace falta inventar otra política de sesión. La versión de credenciales basada en hash permite rechazar otras sesiones antiguas en la siguiente validación.

Recomendación: reutilizar cuentas nominales ADMINISTRADOR y agregar exclusivamente cambio de contraseña propia. Evitar cuenta compartida, conversión automática de docentes, reemplazo de personas o esquema multirrol. Un administrador saliente no se elimina físicamente: primero se incorpora y verifica al sucesor, y luego otro administrador autorizado retira la cuenta saliente si corresponde. El último administrador sigue protegido.

La información administrativa editable ya utiliza revisión optimista; personas compartidas con estudiantes/apoderados requieren revisión y no se sobrescriben. El sistema conserva identificadores y relaciones, pero no se encontró un registro general de auditoría de todos los cambios de perfil. No confundir conservación de relaciones con una auditoría completa de quién cambió cada campo. Si se exige esa auditoría, deberá aprobarse su alcance y eventual almacenamiento antes de implementar.

## Plan individual
1. Reutilizar `UserForm.js`: al editar la cuenta propia y establecer contraseña nueva, solicitar la actual; al editar otra cuenta conservar el restablecimiento administrativo. Mantener validaciones y campos existentes.
2. Transportar el campo adicional por `userService.js` y `UserController.php` mediante la ruta de edición existente. No crear otro endpoint si no aporta una necesidad comprobada. Mantener CSRF, rol y revisión optimista.
3. En `User.php`, bajo bloqueo de cuenta, verificar con password_verify la contraseña actual cuando actor y destino coincidan y se solicite contraseña nueva. Aplicar limitación de intentos reutilizando LoginLimiter con clave específica; no registrar contraseñas. Mantener el restablecimiento ajeno y los cambios de perfil sin contraseña según las reglas existentes.
4. Conservar la invalidación de sesiones y requiere_login ya implementados. Verificar que el cliente siga gestionando ese resultado correctamente.
5. Verificar que la gestión existente crea administradores nominales y que el sucesor entra con permisos correctos antes de retirar al anterior. No ejecutar esta transición sobre personas reales durante desarrollo.
6. Documentar el procedimiento institucional y actualizar pruebas.

## Impacto
Sin migración ni librerías nuevas para el cambio propio. Coste: un hash/verificación por operación y consultas transaccionales pequeñas; no procesos permanentes. No cambiar permisos de docentes o auxiliares ni quitar controles actuales. Registrar metadatos mínimos de éxito/fallo sin secretos en los logs privados existentes es distinto de prometer auditoría completa.

## Pruebas y aceptación previstas
Contraseña actual incorrecta sin cambios; nueva inválida o confirmación distinta; CSRF ausente; petición anónima/docente/auxiliar; manipulación de cuenta/rol; cambio correcto y rechazo de contraseña anterior; invalidación de sesiones previas. Creación autorizada de otro administrador y prueba concurrente de protección del último. Identificadores personales, tutorías e historial intactos. Solo base aislada.

## Aprobaciones pendientes
- La alternativa mínima sobre formulario y endpoint existentes fue aprobada. Esperar aprobación de la ampliación visual y su migración antes de implementar lo solicitado en este turno. El nuevo inicio de sesión tras cambio propio ya es comportamiento actual y se conservará.
- Aclarar si «trazabilidad» requiere auditoría detallada de cambios de perfil o basta preservar identidad/historial y registrar resultados sin contraseñas.
- Confirmar el procedimiento nominal del sucesor; no enviar credenciales ni datos privados en la documentación.

## Avances
Análisis estático completado. Ningún endpoint, permiso, cuenta, contraseña o esquema modificado. Pruebas de la funcionalidad nueva pendientes porque no está implementada.

Revisión adicional: verificadas las protecciones de setState, archive, update y protectAdmin, la comparación del botón con el usuario autenticado y la destrucción de sesión de UserController. No se encontró protección especial del fundador en el código revisado. Añadir a las pruebas aisladas la retirada de la primera cuenta por una segunda autorizada, el rechazo de autorretirada y dos retiros concurrentes que no deben dejar cero administradores activos. Esta revisión solo actualiza este documento.

## Ampliación propuesta: columna Último acceso

### Dato existente y diferencias encontradas
No se encontró fecha de último login persistida en el modelo, flujo de autenticación ni esquemas SQL versionados revisados. `AuthController::login()` guarda authenticated_at en la sesión, pero ese dato no es un atributo consultable de cada cuenta. `AuthMiddleware` actualiza last_activity por petición: no sirve como último inicio de sesión exitoso y no se reutilizará para esta finalidad. El desbloqueo de estación QR también renueva authenticated_at; no debe contarse como un nuevo login.

La base institucional real no fue inspeccionada en esta revisión. Antes de preparar/aplicar una migración se comprobará su esquema mediante lectura para reutilizar un campo equivalente si existe una personalización local.

El listado actual no filtra exclusivamente habilitados: `User::listing()` excluye estado 2 (eliminación lógica), pero incluye 0 y 1 cuando el filtro Estado está en Todos. `UsuariosPage.js` conserva ese filtro. No cambiar esa lógica para justificar una mejora visual. Al retirar la columna Estado, se recomienda mantener una etiqueta pequeña «Desactivado» junto al nombre únicamente para esas cuentas, evitando que pierdan identificación. Esto no agrega una columna ni altera las acciones.

### Cambio mínimo de base de datos propuesto
Si la comprobación de esquema confirma que no hay campo equivalente, agregar `usuarios.ultimo_acceso_en DATETIME NULL DEFAULT NULL`, almacenando UTC explícitamente desde PHP. No usar ON UPDATE CURRENT_TIMESTAMP ni triggers: actualizar perfil, contraseña o navegar no debe modificar el dato.

Preparar una migración aditiva independiente y verificable antes de ejecutar, junto a los esquemas de instalación `database/bd.sql` y `database/sigae_db_actualizada.sql`. No aplicar automáticamente a producción ni reconstruir registros previos. No requiere índice: el listado continúa ordenándose y paginándose por nombre y no se propone filtrar u ordenar por último acceso.

Un NULL en cuentas antiguas significa «sin acceso registrado desde que existe esta medición», no demuestra que nunca hayan ingresado. No rellenar con fecha de creación, actividad de sesión o fecha de migración. Recomendación sencilla y veraz: mostrar «Sin acceso registrado» para NULL en todas las cuentas, sin campos adicionales. El texto «Nunca ingresó» solo sería inequívoco para cuentas nuevas sin login; distinguirlas exigiría información adicional que hoy no está registrada. Aprobar esta elección de texto antes de implementar.

### Actualización y presentación
Actualizar únicamente dentro del login exitoso, después de comprobar contraseña, cuenta habilitada y regeneración de sesión, antes de responder éxito. Hacer un UPDATE parametrizado por ID y comprobar su resultado; si falla, no devolver un login exitoso con fecha falsa ni dejar una sesión nueva autenticada a medias. Definir esa limpieza de sesión en las pruebas. No tocar me(), restauración de sesión, navegación, intentos fallidos, desbloqueo QR o cambio/restablecimiento de contraseña.

Devolver el valor solo en el directorio administrativo; mantener fuera del objeto público de sesión si no es necesario. Serializar UTC con zona explícita (por ejemplo ISO con Z) en PHP antes de enviarlo; no interpretar un DATETIME sin zona usando el huso del dispositivo.

En frontend usar Intl.DateTimeFormat con America/Lima para fecha, hora y comparación del día actual/anterior: «Hoy, 8:35 a. m.», «Ayer, 3:20 p. m.» o «05/11/2026, 3:20 p. m.». Comparar días calendario de Lima, no solo diferencias de 24 horas, para respetar medianoche y cambio de mes/año. El texto no significa usuario conectado ni actividad reciente; significa último login exitoso registrado. No se necesita un temporizador o consulta periódica: se actualiza al consultar el directorio.

### Archivos y orden de implementación tras aprobación
1. Inspección de esquema de solo lectura y migración aditiva aislada; actualizar los dos SQL de instalación si procede. Tabla afectada: usuarios, sin datos históricos recreados.
2. `backend/app/Models/User.php`: método pequeño de registro del acceso y campo del SELECT de listing. Evitar que un metadato de acceso nuevo entre accidentalmente en la revisión optimista de edición y provoque conflictos por cada login.
3. `backend/app/Controllers/AuthController.php`: llamar al registro exclusivamente al completar login exitoso, con manejo de fallo de actualización/sesión. Mantener validación y limitación de intentos.
4. `frontend/src/utils/formatDate.js`: función específica de último acceso sin cambiar el significado de fechas calendario o formatos usados por reportes.
5. `frontend/src/pages/usuarios/UsuariosPage.js`: sustituir Estado por Último acceso, mantener Detalle/Editar/Eliminar y filtro Estado, etiqueta de cuenta desactivada si se aprueba. Sin columna de contraseñas ni cambio a UserForm por esta mejora visual.
6. Revisar `frontend/src/utils/responsiveTables.js` y estilos existentes: encabezado/etiqueta móvil correctos, texto adaptable y sin desbordamiento. No rediseñar todos los listados ni cambiar el PDF del directorio sin una solicitud específica.
7. Añadir pruebas de login/listado/formatos y actualizar este documento. Desplegar la migración aprobada antes del código que la requiera, con respaldo y verificación; no ejecutar DDL en peticiones de login.

### Rendimiento, seguridad y aceptación
Coste: una escritura pequeña adicional por login correcto y lectura de una columna por cuenta de la página actual (20 filas). Ninguna escritura por navegación, consulta extra por fila, servicio externo o dependencia. Se mantienen roles, estado, eliminación lógica y protección del último administrador. La fecha no debe exponerse a perfiles sin acceso al directorio.

Pruebas previstas: login correcto actualiza solo su cuenta; fallo de contraseña, cuenta desactivada/eliminada y CSRF inválido no actualizan; me(), navegación, desbloqueo QR y edición no alteran fecha; dos logins sucesivos; NULL heredado; fecha UTC presentada en Lima con dispositivo en otro huso; medianoche/ayer/cambio de año; listado con desactivados; acciones sin regresiones; tabla a ancho móvil; fallo de UPDATE no deja sesión autenticada inconsistente. Verificar migración sobre base aislada preexistente y nueva instalación. Ninguna de estas pruebas se declara ejecutada en esta fase documental.

### Decisiones pendientes y resultado de esta revisión
Aprobar el campo aditivo si no existe equivalente, el texto «Sin acceso registrado» para NULL y la etiqueta discreta de desactivación sin cambiar filtros. No se propone jerarquía ni nuevos roles/tablas. Solo se modificó este Markdown; no se tocaron cuentas reales, funcionalidades, esquemas ni datos. La implementación completa permanece a la espera de aprobación de esta ampliación.

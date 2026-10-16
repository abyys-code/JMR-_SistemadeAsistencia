# Gestión de usuarios y docentes — 16 de octubre de 2026

## Auditoría y decisiones

Se revisaron README, documentación de arquitectura, diccionario, DDL oficial, modelos, controladores, rutas, servicios, sesión, permisos y la guía Figma disponible antes de implementar. La ruta solicitada Figma_GuiaVista no existe; se utilizó Figma_GuiaVistas. Ambos prototipos e infraestructura de Figma se conservaron intactos.

Stack operativo: HTML, JavaScript Vanilla ES Modules, Vite, Tailwind v4, HashRouter, PHP orientado a objetos/MVC con autoload PSR-4, PDO y MySQL/MariaDB. No se añadieron dependencias, frameworks ni tablas. README conserva el nombre SIGACE mientras la aplicación/documentación técnica usa SIGAE; no se modificó README.

La auditoría del esquema real confirmó columnas, tipos, nulabilidad, índices UNIQUE, claves foráneas y motores InnoDB relevantes. Las diferencias de presentación de MariaDB (int(11), tinyint(1) y current_timestamp()) son compatibles con el DDL. Se encontraron cuatro cuentas institucionales: un administrador, una auxiliar y dos docentes, habilitadas. No se imprimieron identificadores personales, nombres, credenciales ni hashes en esa auditoría.

Un docente es un usuario con rol DOCENTE. README exige una cuenta para todos los docentes de Primaria y Secundaria. No existe ni se creó una tabla docentes. personas almacena identidad/contacto; usuarios contiene persona_id UNIQUE, rol_id, username UNIQUE, password_hash y estado. numero_documento es único globalmente, aun entre tipos de documento distintos. Cada persona tiene como máximo una cuenta y cada cuenta un rol.

asignaciones_docentes y tutorias apuntan a usuarios.id; horarios_clase depende de la asignación. Asistencias y justificaciones también referencian al usuario que registró la operación. Por ello se eligió desactivación lógica, sin DELETE, sin retirar asignaciones ni reinterpretar historial.

La guía visual muestra email y asignaciones simplificadas en un prototipo. La implementación respeta el esquema real: username es el acceso; correo es un contacto opcional de personas. Se consultan asignaciones/tutorías reales, pero su alta/edición y la gestión de horarios pertenecen a otros módulos y no se simulan con un selector de ejemplo.

Antes de editar código se creó y verificó un respaldo de 123 archivos en .temp/architecture-backups/before-users-20261016-024258.zip con manifiesto SHA-256 asociado. No es un respaldo de la base de datos.

## Funcionalidades

La ruta existente #/usuarios mantiene el título Usuarios y docentes y presenta dos vistas: todas las cuentas y solo docentes. Ambas usan los mismos componentes y modelo de cuentas. Se reutilizan layout, tarjetas, modal, escape HTML, validadores de personas/DNI, cliente API, sesiones, middleware de rol y CSRF. Se conservan estilos y componentes de los módulos anteriores.

- Listado paginado de 20 cuentas, búsqueda por nombre, username, documento o correo, filtros de rol y estado. Las tres métricas superiores son totales generales reales de cuentas, habilitados y docentes, incluyendo desactivados en el total registrado.
- Detalle de datos personales, cuenta, asignaciones por curso/sección/año y tutorías. No incluye contraseña ni hash.
- Alta de persona y cuenta en una transacción. Si la persona existe y sus datos coinciden, se reutiliza sin actualizarla. Si ya tiene cuenta o los datos no coinciden, se presenta conflicto (409). La interfaz permite buscar, revisar y seleccionar la persona explícitamente.
- Alta de docente mediante el mismo flujo; /api/docentes exige rol DOCENTE en el servidor. No crea una segunda cuenta ni una entidad paralela.
- Edición de datos personales, username y rol permitido; contraseña opcional. Si la persona también es estudiante/apoderado, se bloquean cambios de sus datos compartidos y se permite editar la cuenta. El esquema no incorpora otro registro de docente que necesite edición separada.
- Desactivación/activación confirmada y persistida. Se conservan personas, cursos asignados, tutorías, horarios y referencias históricas.
- Estados de carga, vacíos, reintento, errores y notificaciones. Guardando deshabilita botones/cierre. Ante un error se conservan los datos personales y de cuenta; los campos de contraseña se limpian por seguridad.

## Seguridad e integridad

Todos los endpoints son exclusivos de ADMINISTRADOR mediante RoleMiddleware; las escrituras incluyen CSRF. No se confía en actor, persona_id, estado ni alcance docente enviados por el cliente. El actor se obtiene de la sesión y su autorización se comprueba otra vez dentro de la transacción.

Se usan consultas preparadas, validación de tipos/longitudes/correo/DNI, roles existentes y restricciones reales de MySQL. Documento/username/persona duplicados, conflictos concurrentes y revisiones antiguas devuelven 409 sin sobrescribir datos. El alta y la edición de persona+cuenta son atómicas y requieren InnoDB. Los errores de integridad provocan rollback; los errores internos conservan JSON 503 genérico.

Las contraseñas se almacenan con password_hash y se verifican con password_verify. Las nuevas contraseñas requieren confirmación y al menos 12 caracteres, con máximo de 72 bytes para evitar truncamiento silencioso de bcrypt en el PHP actual. Nunca se envían en respuestas ni se rellenan desde el servidor; los controles HTML son type=password. Dejar la contraseña vacía en edición conserva la anterior.

La sesión incorpora una huella irreversible calculada del hash almacenado y del rol. Cambiar contraseña o rol invalida sesiones anteriores en su próxima petición protegida; desactivar una cuenta también bloquea esas sesiones. No se almacena la contraseña ni el hash de la base en la sesión. Tras instalar esta versión, sesiones creadas sin esa huella requerirán autenticarse una vez nuevamente. Al cambiar su propia contraseña, el administrador vuelve al login; al editar sus datos personales se actualizan header/sidebar sin perder sesión.

Se impide desactivar la propia cuenta o quitarse el propio rol administrativo. Debe permanecer un administrador habilitado. Los bloqueos sobre las filas de roles serializan los cambios administrativos y el actor se revalida dentro de la transacción, evitando que dos administradores se desactiven mutuamente y dejen el sistema sin acceso.

Un docente con asignaciones o tutorías históricas no puede cambiar a otro rol sin revisar esas relaciones: se devuelve 409. Su desactivación sí está permitida y no elimina esas relaciones.

## Endpoints agregados

| Método | Ruta | Operación |
|---|---|---|
| GET | /api/usuarios/roles | Catálogo de roles admitidos existentes |
| GET | /api/usuarios/persona?tipo_documento=TIPO&numero_documento=NUMERO | Buscar persona para reutilizar |
| GET | /api/usuarios | Listar cuentas |
| GET | /api/usuarios/detalle?id=ID | Consultar cuenta |
| POST | /api/usuarios | Registrar cuenta |
| PUT | /api/usuarios?id=ID | Editar cuenta/persona |
| POST | /api/usuarios/estado?id=ID | Habilitar/desactivar |
| GET | /api/docentes | Listar únicamente docentes |
| GET | /api/docentes/detalle?id=ID | Consultar docente |
| POST | /api/docentes | Registrar docente |
| PUT | /api/docentes?id=ID | Editar docente |
| POST | /api/docentes/estado?id=ID | Habilitar/desactivar docente |

No se cambiaron endpoints ni contratos anteriores. Listado admite q, rol_id, estado (0/1) y page. Alta recibe {persona,username,rol_id,password,password_confirmation}. persona contiene nombres,apellidos,tipo_documento,numero_documento y genero/correo/telefono opcionales. Edición agrega revision, y password/password_confirmation son opcionales. Estado recibe {estado:boolean,revision}. id va en query string. El servidor impone el alcance docente aunque se intente enviar otro rol o id de otra cuenta.

Se conserva {success,message,data/errors}: 201 alta; 200 lecturas/cambios; 400 JSON inválido; 401 sin sesión/credenciales revocadas; 403 permisos; 404 cuenta fuera del alcance o inexistente; 409 conflicto; 419 CSRF; 422 datos inválidos; 503 servicio no disponible.

## Archivos y motivos

| Archivo | Cambio |
|---|---|
| backend/app/Models/User.php | Extiende el modelo de autenticación existente con listado, detalle, roles, búsqueda de personas, CRUD lógico, transacciones y controles administrativos |
| backend/app/Controllers/UserController.php | Nuevo controlador de usuarios/docentes; permisos, entrada JSON y respuestas |
| backend/routes/api.php | Registra endpoints nuevos, reutilizando el router simple |
| backend/app/Controllers/AuthController.php | Guarda versión de credenciales/rol al autenticar |
| backend/app/Middleware/AuthMiddleware.php | Rechaza sesiones con contraseña o rol anterior |
| frontend/src/services/userService.js | Centraliza operaciones del recurso sobre api.js existente |
| frontend/src/pages/usuarios/UsuariosPage.js | Directorio, filtros, detalle, estado y vistas de usuarios/docentes |
| frontend/src/pages/usuarios/UserForm.js | Alta/edición, búsqueda de persona, validación y contraseña opcional |
| frontend/src/router/routes.js | Conecta la ruta administrativa existente |
| frontend/src/router/index.js | Refresca layout después de actualizar el perfil propio |
| backend/tests/users-mysql.php | Pruebas del modelo sobre MySQL aislado |
| backend/tests/users-http.mjs | Pruebas de API, permisos y sesiones reales |
| backend/tests/users-concurrency.php | Pruebas con procesos PHP concurrentes |
| backend/tests/close-fixture.php | Deshabilita todas las cuentas del esquema de pruebas validado, incluidas las creadas por las nuevas suites |
| docs/arquitectura/estructura_inicial.md | Incorpora los nuevos archivos operativos al árbol |
| docs/despliegue/usuarios-docentes.md | Este informe |
| docs/despliegue/capturas/usuarios/*.png | Evidencias exclusivamente con datos ficticios de pruebas |

No se eliminaron archivos ni se modificaron dependencias, README, bd.sql, estilos globales o prototipos de Figma.

## Pruebas ejecutadas

El usuario autorizó explícitamente cuentas y escrituras solo en una base aislada. Se creó sigae_test_20261016_024816_77eff7 con el DDL oficial y datos ficticios. No se modificaron cuentas ni personas institucionales. Contraseñas de fixtures aleatorias, sin credenciales de demostración predecibles. Los servidores temporales usan 8001 (PHP de pruebas) y 3001 (Vite con proxy a esa API), separados de la aplicación institucional.

| Prueba | Resultado |
|---|---|
| Auditoría de esquema y conexión | PASS, consultas de solo lectura a information_schema y conteos por rol |
| Modelo de usuarios/docentes | PASS, 28 comprobaciones: alta, hash, detalle/listado, duplicados, rollback, validaciones, reutilización de persona, conflictos compartidos, edición, revisión antigua, contraseña, estado y relaciones |
| Concurrencia de cuentas | PASS, 3 comprobaciones: alta simultánea 201/409; desactivaciones cruzadas 200/403 conservando un administrador; restauración de la cuenta original de pruebas |
| Regresión MySQL de estudiantes | PASS, 20 comprobaciones de la suite existente |
| API usuarios/docentes | PASS: ambos CRUD, filtros, vacíos, 201/409/401/403/419/404, contraseña, invalidación de sesiones por contraseña/rol/desactivación, activación y logout |
| Regresión HTTP de estudiantes | PASS: tres roles, autenticación, sesión, CSRF, registro, detalle, estado y logout |
| Navegador | PASS: listado, pestaña docentes, búsqueda, detalle con asignaciones/tutoría, edición, recarga, desactivación, estado vacío, formulario obligatorio y actualización del perfil propio en layout |
| Responsive | PASS, formulario revisado a 1280×900 y 390×844, sin desbordamiento horizontal del modal |
| Conexión caída en frontend | PASS, detenido solo PHP de pruebas: error comprensible, sin datos ficticios; reintentar recuperó el listado al restablecerlo |
| Fallo real PDO | PASS, proceso PHP 8002 apuntando a base inexistente: JSON 503 sin SQLSTATE, credenciales ni nombre de base en respuesta; no se apagó ni modificó MySQL |
| Consola del navegador | Sin excepciones JavaScript capturadas en la revisión |
| Compilación y sintaxis | PASS final: Vite build (24 módulos), PHP lint de 31 archivos; sin referencias a mocks en el frontend operativo |
| Archivos protegidos | PASS: 53 hashes iguales al respaldo, incluidos prototipos, infraestructura Figma, README, SQL, estilos, dependencias y configuración local |

Las altas completas y los cambios de contraseña se verificaron por modelo/API; en navegador se revisó el formulario de alta y se ejecutaron edición/desactivación sobre cuentas ficticias existentes. No se presenta como ejecutado un alta válida o cambio de contraseña a través de la interfaz del navegador.

Las cuentas del esquema aislado se deshabilitan con close-fixture.php, las contraseñas se retiran del archivo temporal y los servidores de pruebas se detienen al finalizar. La base aislada se conserva para inspección; no se borran bases institucionales.

Al cierre se ejecutó esa limpieza y se volvió a comprobar PDO sobre la base institucional en modo de solo lectura: siguen las cuatro cuentas habilitadas auditadas al inicio. No se eliminaron archivos del proyecto ni se cambiaron registros institucionales durante las pruebas.

Para repetir pruebas en una base nueva (requiere permiso MySQL CREATE DATABASE), desde la raíz:

```powershell
& C:\xampp\php\php.exe backend/tests/students-mysql.php
& C:\xampp\php\php.exe backend/tests/users-mysql.php
& C:\xampp\php\php.exe backend/tests/users-concurrency.php
```

En otra terminal, antes de cerrar las cuentas:

```powershell
& C:\xampp\php\php.exe -S 127.0.0.1:8001 -t backend/public backend/tests/serve-fixture.php
```

Después:

```powershell
node backend/tests/users-http.mjs
node backend/tests/students-http.mjs
& C:\xampp\php\php.exe backend/tests/close-fixture.php
```

Detén el servidor temporal con Ctrl+C. No ejecutes las suites de escritura contra la base institucional. Los scripts verifican el prefijo aislado y usan el esquema indicado por .temp/student-tests/fixture.json, que está excluido de Git.

## Pendientes y límites

- Alta/edición de asignaciones docentes, tutorías y horarios no forman parte de este CRUD de cuentas; se muestran y conservan las relaciones existentes.
- No hay borrado físico ni cambio de rol de docentes con asignaciones históricas. Esas operaciones requerirían reglas institucionales adicionales.
- Personas compartidas con estudiantes/apoderados se mantienen protegidas de modificaciones accidentales; su actualización conjunta requiere un flujo específico autorizado.
- No se implementaron recuperación de contraseña por correo, envío de credenciales ni obligación de cambio inicial, porque el esquema/alcance no los define.
- Al desplegar, las sesiones previas sin la nueva huella de credenciales deberán volver a iniciar sesión. No se alteraron contraseñas reales.

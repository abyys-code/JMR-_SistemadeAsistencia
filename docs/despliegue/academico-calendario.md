# Estructura académica, asignaciones y calendario — 16/10/2026

## 1. Diagnóstico y alcance

Se revisaron README, arquitectura, diccionario, SQL oficial, configuración, código operativo, pruebas y ambos prototipos de Figma antes de editar. SIGAE utiliza JavaScript ES Modules, Hash Routing, Vite, Tailwind v4 y PHP MVC con PDO, sesiones y CSRF. No se añadieron dependencias. La aplicación real está en `frontend/`; los dos prototipos React se conservaron intactos como referencia visual, incluidos sus datos de demostración.

Ya existían autenticación, dashboards, registro integral/edición/desactivación de estudiantes y gestión de usuarios/docentes. Las rutas visuales de estructura y calendario eran avisos de funcionalidad pendiente. Se reutilizan sus componentes, estilos, cliente HTTP, conexión PDO, validaciones de entrada y middleware.

MySQL local se inspeccionó directamente: las tablas relevantes son InnoDB y sus columnas/índices corresponden al SQL revisado. Había 2 niveles (Primaria y Secundaria), 3 grados, 3 secciones, 3 años, 3 cursos, 3 asignaciones, 3 tutorías, 3 jornadas y 2 horarios. Estudiantes se vinculan por `matriculas → secciones → grados → niveles`, con `anio_escolar_id` en la matrícula. Los docentes son `usuarios → personas`, con rol Docente; no hay una segunda entidad de docentes.

La asignación incluye curso, docente, sección y año; su clave única permite varios docentes por sección. `tutorias` tiene una restricción distinta: una tutoría por sección/año. Se conservan y consultan las tutorías existentes, sin sustituirlas por asignaciones ni alterar esa restricción.

## 2. Implementación

- Estructura: listar, buscar por nombre/año, consultar, crear y editar niveles, grados, secciones, cursos y años. Los cursos se incluyen porque son una relación obligatoria de las asignaciones existentes. Los niveles institucionales admitidos al registrar son Primaria y Secundaria.
- Los años permiten activar/desactivar. Los demás catálogos no tienen estado: no se inventa una desactivación ni se borran registros. Un catálogo relacionado conserva su nombre y relación para evitar reinterpretar el historial; puede crearse una nueva estructura cuando corresponda.
- Años con matrículas conservan sus fechas. Los ajustes de fechas no pueden excluir jornadas ni vigencias horarias existentes. Desactivar un año conserva matrículas/asistencias e impide nuevas matrículas y asignaciones conforme a los controles existentes.
- Asignaciones: filtros por año/docente, consulta, alta, sustitución transaccional y finalización. Se valida cuenta docente habilitada, año abierto no finalizado y compatibilidad de nivel entre curso y sección. La sustitución conserva la fila anterior finalizada y crea otra; ante duplicado se revierte toda la operación.
- Una asignación con horarios de clase no se transfiere silenciosamente: se puede finalizar y registrar otra. Los horarios anteriores permanecen vinculados a su fila original.
- Dashboard docente: excluye asignaciones finalizadas. Las tutorías conservan su acceso independiente. Finalizar una asignación no retira permisos derivados de otras asignaciones o de una tutoría.
- Calendario mensual real: creación/edición de fechas, modalidad y descripción; resumen basado exclusivamente en las filas consultadas. Las fechas sin registro se muestran sin configurar, incluidos fines de semana; no se presuponen clases.
- Horarios por nivel/año/intervalo inclusivo: inicio de ingreso, límite puntual y cierre configurables. Se exige inicio ≤ límite < cierre, fechas válidas dentro del año y periodos sin solaparse para el mismo nivel/año.
- Una jornada con asistencias conserva fecha, año y modalidad; permite editar su descripción. Un horario cuyo intervalo ya corresponde a asistencias no se reescribe.
- Consulta preparatoria de jornada: sin registro, año inactivo, modalidad desconocida o horario ambiguo impiden habilitar cierre. Virtual habilita registro manual en ambos niveles, sin QR ni faltas automáticas. Sin clases deshabilita registro y cierre. Primaria conserva el registro manual; Secundaria presencial obtiene su horario configurado. No se registran asistencias ni se ejecuta ningún cierre automático.

Seguridad: todos los endpoints nuevos exigen Administrador mediante el middleware existente. Escrituras con CSRF, validación backend, consultas preparadas, transacciones, revalidación del administrador dentro de la transacción, bloqueo ordenado de roles y revisión optimista. Las claves únicas reales rechazan duplicados. El bloqueo compartido por las operaciones académicas serializa también la comprobación de intervalos; los escritores externos a esta API deben respetar esa disciplina. Errores 401/403/419/422/409 se mantienen sin detalles internos.

## 3. Archivos

| Archivo creado | Propósito |
| --- | --- |
| `backend/app/Models/Academic.php` | Consultas, validación, transacciones, historial y reglas preparatorias |
| `backend/app/Controllers/AcademicController.php` | Adaptación HTTP y autorización existente |
| `database/migrations/20261016_asignaciones_finalizacion.sql` | Columna nullable para finalizar asignaciones sin borrarlas |
| `backend/scripts/migrate-academic.php` | Migración CLI idempotente con respaldo previo de la tabla |
| `frontend/src/services/academicService.js` | Peticiones mediante el cliente API existente |
| `frontend/src/pages/academico/EstructuraPage.js` | Catálogos y asignaciones con formularios dependientes |
| `frontend/src/pages/academico/CalendarioPage.js` | Calendario mensual y configuración horaria |
| `backend/tests/academic-mysql.php` | Integridad académica y operaciones de asignación |
| `backend/tests/calendar-mysql.php` | Jornadas, horarios y conservación del historial |
| `backend/tests/academic-concurrency.php` | Solicitudes simultáneas en procesos independientes |
| `backend/tests/academic-history.php` | Varios docentes, rollback y alcance real del dashboard |
| `backend/tests/academic-http.mjs` | Integración HTTP, permisos, CSRF y regresión |
| `docs/capturas/calendario-academico-pruebas.png` | Evidencia del calendario en base aislada |
| `docs/capturas/calendario-academico-movil.png` | Evidencia de presentación móvil |
| Este documento | Instalación, decisiones, resultados y límites |

| Archivo modificado | Motivo |
| --- | --- |
| `backend/routes/api.php` | Rutas académicas sin cambiar contratos anteriores |
| `backend/app/Models/Dashboard.php` | Excluir asignaciones finalizadas del alcance docente |
| `frontend/src/router/routes.js` | Activar las dos pantallas en las rutas existentes |

No se eliminó ningún archivo. README, `database/bd.sql`, dependencias, estilos comunes, estudiantes, usuarios, autenticación y prototipos no se modificaron.

## 4. Migración y ejecución

Se añadió únicamente `asignaciones_docentes.finalizado_en DATETIME NULL DEFAULT NULL`. No se eliminaron columnas, relaciones, índices ni registros. Los valores anteriores quedan NULL: no se inventan fechas históricas. Se conservaron las claves únicas existentes; no se requieren índices nuevos para esta fase.

En MySQL local la migración fue aplicada y se comprobó que las 3 filas originales, proyectando sus columnas anteriores, son idénticas al respaldo. Los conteos institucionales siguen siendo: personas 12, usuarios 4, matrículas 4, asignaciones 3, tutorías 3, calendario 3 y asistencias 3. Las escrituras funcionales de prueba se realizaron únicamente en la base aislada.

Para otra instalación con el esquema oficial y su `backend/.env` configurado:

```powershell
C:/xampp/php/php.exe backend/scripts/migrate-academic.php
C:/xampp/php/php.exe -S 127.0.0.1:8000 -t backend/public
```

En otra terminal:

```powershell
cd frontend
npm run dev
```

Mantener las variables existentes `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS` en configuración privada; en EC2 + Docker el backend utilizará `DB_HOST=db` y el `.env` montado como solo lectura. No incluir credenciales en frontend. Ejecutar únicamente la migración pendiente como tarea PHP CLI del contenedor, después de respaldo y ensayo aislado, antes de actualizar `app`; no ejecutarla en cada arranque ni publicarla como endpoint. Una instalación nueva utilizará `database/sigae_db_actualizada.sql`, que ya incluye cambios anteriores. Seguir la [guía EC2 + Docker](guia_ec2_docker.md); las pruebas siguientes son evidencias históricas locales.

Respaldos locales, fuera de las carpetas públicas y excluidos por `.gitignore`:

- Código previo: `.temp/architecture-backups/before-academic-20261016-041619-verified.zip`, con rutas relativas y 126 contenidos verificados contra el manifiesto SHA-256 original. No existía repositorio Git.
- Tabla afectada: `.temp/academic-migrations/before-*.json`, con DDL y filas anteriores, sin credenciales de conexión.
- Se comprobaron 40 archivos protegidos de prototipos/README/SQL: cero cambios de hash.

No se incluye un rollback destructivo automático: si hay asignaciones finalizadas, quitar la columna perdería información. Restaurar debe evaluarse sobre el respaldo y las nuevas filas que existan en ese momento.

## 5. Endpoints

Prefijo `/api/academico`, exclusivamente Administrador:

- `GET /catalogos` devuelve catálogos, docentes (también deshabilitados para identificar historial) y tutorías existentes. Los formularios de asignación ofrecen solo docentes habilitados.
- Recursos: `niveles`, `grados`, `secciones`, `anios_escolares`, `cursos`, `asignaciones_docentes`, `calendario_escolar`, `configuracion_horarios`.
- Para cada recurso: `GET /{recurso}`, `GET /{recurso}/detalle?id=...`, `POST /{recurso}`, `PUT /{recurso}?id=...`.
- Las actualizaciones reciben la `revision` obtenida al consultar. No hay borrado físico.
- `POST /asignaciones_docentes/finalizar?id=...` con `{revision}`.
- `GET /jornada?fecha=AAAA-MM-DD&nivel_id=...` devuelve las reglas preparatorias; no ejecuta asistencia.
- Filtros: `q` para nombres/año; asignaciones por `usuario_id`, `seccion_id`, `anio_escolar_id` y opcional `vigente=1`; calendario por `anio_escolar_id` y `mes=AAAA-MM`; horarios por `anio_escolar_id` y `nivel_id`.

Las escrituras utilizan JSON y la cookie/token CSRF de autenticación existentes. No aceptan un rol ni un actor suministrado por el cliente.

## 6. Pruebas ejecutadas

Se respetó la secuencia: análisis sin editar → estructura/asignaciones → sus pruebas → calendario/horarios → sus pruebas → integración y regresiones.

Base aislada creada: `sigae_test_20261016_041900_23bb80`, a partir del SQL oficial. Ningún script de prueba apunta a la base institucional. Los scripts que reutilizan fixture comprueban el prefijo `sigae_test_`.

| Comando desde la raíz | Resultado real |
| --- | --- |
| `C:/xampp/php/php.exe backend/tests/students-mysql.php` | 20 comprobaciones correctas; genera base y fixture aleatorios |
| `C:/xampp/php/php.exe backend/tests/academic-mysql.php` | 19 correctas; aplica migración únicamente en fixture |
| `C:/xampp/php/php.exe backend/tests/calendar-mysql.php` | 21 correctas |
| `C:/xampp/php/php.exe backend/tests/users-mysql.php` | 28 correctas |
| `C:/xampp/php/php.exe backend/tests/students-edge.php` | 2 correctas |
| `C:/xampp/php/php.exe backend/tests/users-concurrency.php` | 3 correctas |
| `C:/xampp/php/php.exe backend/tests/academic-concurrency.php` | 3 carreras correctas, respuestas 201/409 |
| `C:/xampp/php/php.exe backend/tests/academic-history.php` | 4 correctas, incluido dashboard real |
| `node backend/tests/students-http.mjs` | Flujo integral, tres roles, credenciales inválidas, sesión, CSRF, persistencia, desactivación y logout correctos |
| `node backend/tests/users-http.mjs` | CRUD y seguridad de usuarios/docentes, duplicados y revocación de sesiones correctos |
| `node backend/tests/academic-http.mjs` | Ocho recursos, permisos de lectura/escritura, CSRF, asignación, calendario, horarios, reglas y regresión correctos |
| `SIGAE_TEST_URL=http://127.0.0.1:8001/api` + `node backend/tests/http-security.mjs` | 401, 419, cookie, 404, validación y ausencia de CORS abierto correctos |
| `npm run build` en frontend | Vite compiló ambos módulos y sus importaciones correctamente |
| `php -l` sobre todos los PHP propios de backend | 38 archivos sin errores de sintaxis |

Para las pruebas HTTP se inició `php -S 127.0.0.1:8001 -t backend/public backend/tests/serve-fixture.php`. El navegador usó Vite en 3001 con `VITE_API_PROXY_TARGET=http://127.0.0.1:8001`, separado del sistema normal.

Pruebas de navegador realmente realizadas: inicio de sesión administrativo, navegación, selectores nivel/grado/sección/curso, rechazo visible de asignación duplicada conservando valores, corrección y guardado, calendario con días sin configurar, jornada virtual guardada y persistente tras recargar, horario guardado con valores elegidos, presentación de escritorio y móvil. Se observó mensaje de error sin datos sustitutos al detener el PHP de pruebas; tras reiniciarlo, Reintentar recuperó los horarios. Antes de esa desconexión, no había errores/avisos de consola capturados.

También se verificó logout desde el menú de perfil y redirección al login al intentar regresar a estructura sin sesión. Al finalizar se cerraron la pestaña y los servidores de pruebas, se deshabilitaron las cuentas temporales, se eliminaron sus contraseñas del fixture y se retiraron tanto la base aislada creada en esta ejecución como ese fixture. No quedan esas cuentas ni sus datos en MySQL. No se tocaron otras bases de pruebas anteriores ni la base institucional. Las capturas conservan únicamente datos ficticios de la ejecución aislada.

Regresiones HTTP/modelo verifican estudiantes (listado/búsqueda/detalle/edición/desactivación), personas/apoderados/matrículas, cuentas y docentes, roles, sesiones y cierre de sesión. Se buscaron referencias a mocks en el código operativo: ninguna. Los datos ficticios utilizados en las pruebas quedan exclusivamente en la base aislada; no son fuentes de datos de la aplicación.

Los scripts de alta tienen datos de prueba identificables y algunos no admiten repetición sobre el mismo fixture: iniciar una base nueva ejecutando `students-mysql.php` y seguir el orden indicado. Los límites de login siguen activos: muchas repeticiones en 15 minutos pueden producir 429.

## 7. Limitaciones y siguiente etapa

- No hay eliminación física ni desactivación ficticia de niveles/grados/secciones/cursos: el esquema no tiene sus estados. Se protege la identidad de registros relacionados.
- La clave única original impide volver a registrar la misma combinación docente/curso/sección/año después de finalizarla. Se rechaza con 409 en vez de reabrir o sobrescribir su historia. Recontrataciones de la misma combinación dentro del mismo año requerirían un modelo de periodos/versiones acordado en otra fase.
- `finalizado_en` registra el cierre y conserva la asociación anterior; el esquema no permite reconstruir fechas de inicio históricas desconocidas ni enlaza cada asistencia a una asignación docente. No se inventó ese historial.
- Las tutorías se consultan, pero no se reasignan desde esta pantalla: su unicidad y ausencia de periodos requieren una decisión específica si se solicita cambiar tutor dentro de un mismo año sin perder contexto.
- Si un horario con asistencias requiere acortar o cambiar su vigencia, se bloquea para evitar reinterpretarlas; una gestión de versiones de horarios usados queda pendiente.
- No se realizaron escrituras CRUD sobre personas o datos académicos institucionales, ni despliegue en EC2/Docker ni pruebas de carga. El entorno de pruebas sí recorrió frontend, HTTP, PHP, PDO y MySQL.
- Asistencia efectiva, QR, generación automática de faltas, justificaciones y reportes siguen fuera de alcance. La siguiente fase debe consumir las reglas de jornada y repetir autorización, estado del estudiante, unicidad de asistencia y control transaccional antes de cualquier escritura.

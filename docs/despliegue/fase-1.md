# SIGAE: autenticación y dashboards iniciales

## Implementación y límites

Se conserva Vanilla ES Modules, Tailwind v4, Vite, HashRouter y PHP MVC/PDO. README.md y database/bd.sql no se modificaron. Figma_GuiaVistas es referencia visual y no entra en la compilación.

La interfaz usa SIGAE por la solicitud actual; README conserva SIGACE. usuarios.rol_id define un único rol. Los nombres admitidos, sin distinguir mayúsculas, son ADMINISTRADOR, AUXILIAR y DOCENTE. Otros roles se rechazan. No hay selector de perfiles.

Las páginas futuras se anuncian como pendientes y no cargan sus antiguos mocks. No hay CRUD, registro de asistencia, QR, exportaciones ni justificaciones operativas en esta entrega.

La sesión guarda únicamente identificador de usuario, fechas de actividad y token CSRF. Expira a los 30 minutos de inactividad o a las 8 horas desde el login. Se verifica cuenta habilitada y rol actual contra MySQL en cada petición privada. Login regenera el id. Logout destruye sesión y cookie. Cookies HttpOnly, SameSite=Lax y Secure bajo HTTPS. Tras un proxy HTTPS configurar SESSION_SECURE=true y bloquear acceso HTTP.

El límite inicial admite 10 intentos por nombre de cuenta y 30 por IP cada 15 minutos, incluyendo intentos correctos. Los contadores bloqueados expiran; se almacenan con bloqueo exclusivo en el directorio temporal PHP, fuera de public. No se registran contraseñas. Para despliegue multinodo sería necesario compartir estos contadores.

Todas las operaciones autenticadas que cambien datos deben pasar AuthMiddleware (incluye CSRF) y RoleMiddleware cuando corresponda. La API no habilita CORS abierto; cliente y API deben publicarse en el mismo origen.

## MySQL local en XAMPP

1. Activa MySQL en el panel XAMPP. Verifica su host y puerto reales.
2. Comprueba en phpMyAdmin que sigae_db y las tablas oficiales ya existan. Si la base aún no existe, importa database/bd.sql manualmente una sola vez. No ejecutes el DDL sobre tablas existentes ni borres datos para repetir la importación.
3. Copia backend/.env.example a backend/.env. Completa DB_HOST, DB_PORT, DB_NAME, DB_USER y DB_PASS con tu configuración. DB_NAME debe ser sigae_db si usaste el DDL oficial. Una contraseña vacía se admite solo si DB_PASS= está explícitamente configurado. No se asume root ni contraseña vacía.
4. Guarda el archivo fuera de public; ya está excluido por .gitignore. También puedes usar variables del proceso/hosting, que tienen prioridad.
5. Ejecuta el diagnóstico, que solamente cuenta registros:

```powershell
& C:\xampp\php\php.exe backend/bin/check-database.php
```

PDO utiliza utf8mb4 y consultas preparadas nativas. PHP necesita PDO, pdo_mysql, session y mbstring. Composer mantiene App\\ como PSR-4; si Composer no está instalado, el bootstrap conserva el autoload compatible existente.

## Ejecución local

Desde D:\SistemaControlDeAsistenciaJMR, en una terminal:

```powershell
& C:\xampp\php\php.exe -S 127.0.0.1:8000 -t backend/public backend/public/index.php
```

En otra terminal, si el frontend aún no está ejecutándose:

```powershell
cd D:\SistemaControlDeAsistenciaJMR\frontend
npm run dev
```

Abre http://localhost:3000/#/auth/login. El proxy /api dirige a PHP:8000 y evita CORS. Vite puede elegir otro puerto si 3000 está ocupado; usa el que informa. Tras cambiar vite.config.js reinicia el proceso Vite existente si no se reinicia automáticamente. No necesitas iniciar Apache para el servidor PHP anterior.

frontend/.env.example fija VITE_API_URL=/api. El cliente usa exclusivamente la API PHP; la configuración obsoleta de modo de datos se retiró en la revisión de organización del 16 de octubre. Para un backend en Apache ajusta VITE_API_PROXY_TARGET a su directorio público (por ejemplo http://localhost/SistemaControlDeAsistenciaJMR/backend/public), sin agregar /api al target. No mezcles hostnames en accesos directos; usa siempre el frontend y su proxy.

Para hosting compila con npm run build y expón solo backend/public; conserva .env, app y bin fuera del directorio público. Publica API y frontend bajo un mismo dominio y ajusta VITE_API_URL al prefijo público real antes de compilar. Apache usa el .htaccess existente para el router. No uses php -S en producción.

## Endpoints

| Método | Ruta | Acceso |
|---|---|---|
| GET | /api/health | Público, disponibilidad HTTP |
| GET | /api/auth/csrf | Público, inicia sesión anónima y entrega CSRF |
| POST | /api/auth/login | JSON username/password + X-CSRF-Token |
| GET | /api/auth/me | Sesión válida; usuario mínimo y CSRF |
| POST | /api/auth/logout | Sesión válida + CSRF |
| GET | /api/dashboard/administrador | Administrador |
| GET | /api/dashboard/auxiliar | Auxiliar |
| GET | /api/dashboard/docente | Docente |

La respuesta conserva {success,message,data}. Errores: 401 sin sesión o credenciales inválidas, 403 rol no autorizado, 419 CSRF inválido, 422 campos inválidos, 429 límite de intentos y 503 configuración/servicio no disponible. No se devuelven hashes, documentos personales ni errores internos.

## Alcance de las estadísticas

El periodo vigente es el único anio_escolar con estado=1 cuya fecha de inicio/fin contiene la fecha de Lima. Si hay cero o varios, las métricas del periodo no se calculan y se informa el problema. No se elige arbitrariamente el último año.

Las matrículas deben estar MATRICULADO y los estudiantes ACTIVO. Las estadísticas diarias corresponden al calendario de la fecha de Lima y a ese mismo año. Si no hay calendario o es SIN_CLASES, asistencia aparece no disponible, no cero. Sin registro es matrícula activa sin asistencia; no genera faltas. La lista reciente corresponde a los últimos seis registros de hoy.

Administrador ve total de estudiantes registrados, docentes habilitados, matrícula y desglose por nivel. Auxiliar ve asistencia general. Docente ve exclusivamente matrículas/secciones relacionadas por asignaciones_docentes o tutorias del periodo; EXISTS evita duplicar estudiantes con varias asignaciones. No se admiten usuario_id ni seccion_id enviados por el cliente para ampliar ese alcance.

## Preparación segura de cuentas de prueba

Primero ejecuta el diagnóstico y verifica si ya tienes cuentas utilizables. No se insertaron cuentas ni roles durante la implementación.

Si necesitas cuentas nuevas, backend/bin/create-test-user.php prepara una persona nueva, un usuario vinculado por persona_id y rol_id, y crea el rol solicitado únicamente si falta. No actualiza personas ni usuarios existentes y rechaza documentos o usernames ya usados. No crea matrículas ni asignaciones docentes. Necesitas aportar los datos autorizados de cada persona y documento; no se proporcionan identidades ni números inventados.

Ejemplo de revisión (sustituye los marcadores con datos locales autorizados):

```powershell
& C:\xampp\php\php.exe backend/bin/create-test-user.php --username="<usuario>" --rol=ADMINISTRADOR --nombres="<nombres>" --apellidos="<apellidos>" --tipo-documento="<tipo>" --numero-documento="<numero>"
```

Repite para AUXILIAR y DOCENTE con personas/documentos distintos. Sin --apply solo comprueba duplicados y muestra el plan. Para aplicar, agrega --apply y confirma CREAR en la terminal. Las inserciones se ejecutan en una transacción; la contraseña aleatoria se guarda con password_hash y solo se muestra una vez en esa terminal. No pongas ese resultado en commits, capturas ni esta conversación. Deshabilita las cuentas de prueba al terminar mediante una operación local explícitamente autorizada. No hay cuenta demo permanente ni contraseña común. Un docente sin asignaciones mostrará un estado vacío correcto.

## Pruebas y estado de verificación

Pruebas HTTP independientes de MySQL, con PHP ejecutándose:

```powershell
node backend/tests/http-security.mjs
```

Estas verifican health, ausencia de CORS abierto, rutas privadas sin sesión (401), CSRF faltante (419), cookie HttpOnly/SameSite=Lax, campos vacíos (422) y ruta inexistente (404). No validan login real.

Comprobaciones realizadas durante la implementación: npm run build correcto; sintaxis de todos los PHP correcta; pruebas HTTP anteriores correctas. No hay importaciones de mocks en los módulos compilados. El diagnóstico local no pudo conectarse porque backend/.env no está configurado. En navegador se comprobó redirección de #/dashboard a #/auth/login sin sesión, validación de campos vacíos y mensaje de servicio no disponible (503) al intentar autenticar sin configuración. Login revisado en escritorio (1280×820) y móvil (390×844), sin desbordamiento horizontal en móvil. Capturas en docs/despliegue/capturas/.

Las pruebas contra MySQL y los recorridos visuales por rol quedan pendientes de configuración y cuentas reales:

| Prueba solicitada | Estado |
|---|---|
| 1. Login correcto | Pendiente de MySQL/cuenta |
| 2. Contraseña incorrecta | Pendiente de MySQL; validación de campos probada |
| 3. Administrador | Pendiente de cuenta y revisión visual |
| 4. Auxiliar | Pendiente de cuenta y revisión visual |
| 5. Docente | Pendiente de cuenta/asignaciones y revisión visual |
| 6. Ruta sin autenticación | Backend 401 y redirección frontend al login probados |
| 7. Restricción por rol | Middleware implementado; 403 con sesión real pendiente |
| 8. Persistencia al recargar | Pendiente de login real |
| 9. Logout e invalidación | Implementado; recorrido con sesión real pendiente |
| 10. Datos de MySQL | Consultas implementadas, sin mocks; ejecución pendiente |

Al configurar, recorre cada dashboard, prueba contraseña incorrecta y cuenta deshabilitada, modifica manualmente el hash a una ruta administrativa como docente (acceso denegado) y solicita el dashboard administrativo con la misma cookie (403). Recarga después del login y consulta /me. Cierra sesión y vuelve a solicitar /me (401). Compara los totales con las matrículas y calendario vigentes en phpMyAdmin. Verifica un docente sin asignaciones y otro con más de un curso en la misma sección para comprobar el alcance y evitar duplicados.

No avanzar a otros módulos hasta completar estas pruebas. La siguiente fase deberá conservar autorización por sección/periodo, CSRF y reglas institucionales de calendario antes de implementar registro de asistencia.

## Inventario de cambios

Nuevos: backend/bootstrap.php; Core/Session.php y LoginLimiter.php; Models/User.php y Dashboard.php; Controllers/AuthController.php y DashboardController.php; Middleware/RoleMiddleware.php; backend/bin/check-database.php y create-test-user.php; backend/tests/http-security.mjs; frontend/src/pages/auth/LoginPage.js; frontend/src/utils/escapeHtml.js; este documento y capturas/login-escritorio.png, login-movil.png.

Modificados: backend/public/index.php; routes/api.php; Core/Database.php y Router.php; Middleware/AuthMiddleware.php; config/database.php; composer.json y .env.example; frontend/src/main.js; services/api.js y authService.js; router/index.js y routes.js; components/layout/Layout.js, Header.js y Sidebar.js; pages/dashboard/DashboardPage.js; styles/main.css; vite.config.js y .env.example. frontend/dist se regeneró con la compilación y está excluido de control de versiones.

sudo /opt/lampp/bin/php -S 127.0.0.1:8000 -t backend/public backend/public/index.php
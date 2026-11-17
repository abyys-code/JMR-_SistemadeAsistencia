# Guía de despliegue de SIGAE en Amazon EC2 + Docker Compose

Actualizada el 16 de noviembre de 2026. Docker está implementado y verificado localmente con datos ficticios. La creación de EC2, la conexión real del túnel y las copias fuera del volumen operativo siguen pendientes.

La arquitectura definitiva utiliza una EC2 Linux: `app` reúne Apache, frontend compilado y PHP; `db` ejecuta MySQL; `backup` genera copias programadas. `cloudflared` conecta el servicio con Cloudflare Tunnel mediante una conexión saliente. Referencias: [análisis y presupuesto](../../Analisis%20despliege.md), [plan Docker](plan-docker.md) y [política de respaldos](../mejoras/05-copias-seguridad.md).

Se mantienen exactamente dos archivos Compose autónomos: `compose.yaml` para desarrollo local, con un perfil opcional de pruebas, y `compose.prod.yaml` para producción. Producción se ejecuta indicando únicamente `-f compose.prod.yaml`, sin combinarlo con el archivo local.

## 1. Desarrollo local

Requiere Docker Engine/Desktop con contenedores Linux y Docker Compose. Desde la raíz del repositorio:

Todos los componentes leen el único `.env` raíz. [`.env.example`](../../.env.example) es la única plantilla; `node docker/setup.mjs` crea el archivo si falta y completa sus secretos vacíos. La configuración existente tiene prioridad sobre la plantilla. Las pruebas usan variables `SIGAE_TEST_*` de ese mismo archivo, con base y usuario fijos de pruebas.

```powershell
node docker/setup.mjs --env development
docker compose up -d --build
```

El arranque habitual levanta únicamente `frontend`, `app` y `db`. Los tres servicios son accesibles desde el host:

| Servicio | Dirección del host | Variable en `.env` | Dirección entre contenedores |
| --- | --- | --- | --- |
| Frontend Vite | `http://localhost:3000` | `SIGAE_DEV_PORT=3000` | `frontend:3000` |
| Backend PHP/Apache | `http://localhost:8000/api` | `SIGAE_BACKEND_PORT=8000` | `app:80` |
| MySQL | `127.0.0.1:3307` | `SIGAE_DB_PORT=3307` | `db:3306` |

Los puertos se vinculan a `127.0.0.1`. Se usa `3307` para evitar colisiones con XAMPP en `3306`. En el cliente SQL del host usar `DB_NAME`, `DB_USER` y `DB_PASS` del `.env` raíz. PHP nativo usa `DB_HOST=127.0.0.1` y `DB_PORT=3307`; Compose impone `db:3306` dentro del contenedor. Si cambia el puerto SQL publicado, actualizar `SIGAE_DB_PORT` y `DB_PORT` en el mismo archivo.

Abrir http://localhost:3000. Vite dirige `/api` a `http://app`, manteniendo el mismo origen para cookies y CSRF. El backend publicado permite consultar directamente `http://localhost:8000/api/health`. Activar `SIGAE_WATCH_POLLING=true` en `.env` si Windows no detecta cambios de archivos.

La preparación conserva las contraseñas y claves QR en el `.env` raíz. Los tres archivos SQL de `docker/private/development/` son artefactos derivados para secrets de Compose; no editarlos. Cambiar `DB_PASS` no modifica una cuenta MySQL existente: el generador detecta diferencias y exige una rotación explícita para proteger los volúmenes. Tras editar configuración, repetir `node docker/setup.mjs` y recrear los servicios afectados.

PHP y Vite nativos leen ese mismo `.env`; no existen archivos `.env` en sus carpetas ni alternativas de configuración. Solo `VITE_*` llega al navegador. `npm run test:env` verifica lectura central, generación, conservación de secretos y aislamiento sin conectar a bases de datos. Los valores `LEGACY_*` conservados durante la consolidación son de recuperación y no intervienen en la aplicación.

Cuando la base local no contiene cuentas, al arrancar `app` se crea `admin` con contraseña `12345678`. Si ya existe cualquier cuenta, no se crea ni se modifica ninguna; reiniciar tampoco restablece contraseñas. Esta cuenta predeterminada se limita al Compose local. Para revisar el alta de otra cuenta mediante el CLI existente, sin insertar todavía:

```powershell
docker compose run --rm app php backend/bin/create-test-user.php --username admin_local --rol ADMINISTRADOR --nombres Administrador --apellidos Local --tipo-documento PRUEBA --numero-documento ADMIN-LOCAL
```

Tras revisar, repetir con `--apply` y confirmar `CREAR`. La contraseña aleatoria se muestra una vez: custodiarla. Para producción, usar datos autorizados del administrador inicial; no reutilizar una cuenta ficticia como cuenta institucional.

```powershell
# Detener sin borrar datos
docker compose down
```

## 2. Pruebas aisladas

Se utiliza el perfil `test` de `compose.yaml` y un proyecto independiente `sigae-tests`. No se necesita otro archivo Compose ni se arrancan los servicios de desarrollo al ejecutar el runner.

```powershell
node docker/setup.mjs --env test
docker compose -p sigae-tests --profile test run --build --rm test-runner
docker compose -p sigae-tests --profile test down
```

La suite valida el destino `db-test`, la base inicial `sigae_test_bootstrap` y el usuario de pruebas antes de ejecutar `npm test`. Genera bases `sigae_test_updates_...`, ejecuta HTTP con PHP/Node compartiendo archivos y comprueba rutas, assets, CSRF y privacidad contra Apache en la imagen final. No se conecta a la base institucional ni al contenedor productivo.

Los secretos de pruebas usan `SIGAE_TEST_PRIVATE_DIR` (por defecto `docker/private/test/`), separados de los secretos locales. Los volúmenes de pruebas son exclusivos y se conservan al detener. Su eliminación es una operación explícita sobre ese proyecto identificado; nunca ejecutar la suite ni limpiezas globales contra producción. Para probar un dump ficticio con la cuenta de respaldo, ejecutar `docker compose -p sigae-tests --profile test run --rm backup-test`.

## 3. Preparar EC2 y Cloudflare Tunnel

Usar Linux, Docker Engine y Compose en una única EC2. HTTPS termina en Cloudflare; el túnel conecta mediante salida cifrada con `cloudflared` en la misma instancia y este accede a Apache por `http://app:80` en la red Docker. No se publican puertos web ni MySQL en el host. Restringir SSH a administración autorizada y permitir salida TCP/UDP 7844 hacia Cloudflare. [Conectividad del túnel](https://developers.cloudflare.com/tunnel/configuration/).

En el panel de Cloudflare, crear un túnel gestionado remotamente y añadir una aplicación publicada con hostname `jmr.yumito.fun` y servicio `http://app:80`. El nombre `app` se resuelve desde el contenedor `cloudflared`. Configurar DNS/ruta conforme al panel, verificar que el certificado público de Cloudflare cubra el dominio y establecer HTTPS para visitantes. Crear y guardar privadamente el token del túnel; quien lo posea puede operar el túnel. [Documentación del túnel](https://developers.cloudflare.com/tunnel/get-started/) y [tokens](https://developers.cloudflare.com/tunnel/reference/tunnel-tokens/).

En una instalación nueva y vacía, preparar un checkout independiente en EC2:

```bash
node docker/setup.mjs --env production --domain jmr.yumito.fun --new-installation
```

Agregar el token real en `CLOUDFLARE_TUNNEL_TOKEN` dentro del `.env` raíz y ejecutar nuevamente `node docker/setup.mjs`: el helper crea `docker/private/production/tunnel_token` para montarlo como secret sin incluirlo en comandos, imágenes ni variables del frontend. No compartir el token. En una migración, utilizar `--qr-key-file /ruta/privada/clave-qr-existente` en vez de `--new-installation` para conservar la clave QR.

Crear únicamente en una instalación nueva los volúmenes externos requeridos:

```bash
docker volume create sigae_mysql_data
docker volume create sigae_php_sessions
docker volume create sigae_php_tmp
docker volume create sigae_backups
docker compose -f compose.prod.yaml config --quiet
docker compose -f compose.prod.yaml up -d --build --wait
docker compose -f compose.prod.yaml ps
```

La primera inicialización importa el esquema vacío sin cuentas ni datos institucionales. Los volúmenes no se eliminan al actualizar. Crear la primera cuenta administrativa usando el CLI existente y datos autorizados; `admin/12345678` es exclusivo de desarrollo.

## 4. Verificación de la publicación

Confirmar en Cloudflare que el túnel está conectado y que la ruta pública usa `http://app:80`. Abrir `https://jmr.yumito.fun` y comprobar frontend, `/api`, autenticación, cookies `Secure`, CSRF, roles, cámara y QR. Revisar logs de `cloudflared` sin publicar el token. Si aparece 502, verificar salud de `app`, la red `web` y el origen configurado. La aplicación conserva `SESSION_SECURE=true`; no acepta cabeceras reenviadas como sustituto de esa configuración.

El token del archivo de prueba es ficticio y no conecta con Cloudflare. El DNS, el túnel, los certificados públicos de Cloudflare y el acceso real deben verificarse en la cuenta que administra el dominio.

## 7. Respaldo y recuperación

`backup` programa el dump a las 23:00 de America/Lima; cambiar `SIGAE_BACKUP_HOUR` si corresponde. Conserva siete días de copias diarias y cuatro semanas de copias dominicales, con bloqueo, checksum y manifiesto. Ejecutar y comprobar una primera copia manual:

```bash
docker compose -p sigae -f compose.prod.yaml run --rm --no-deps backup once
```

El comando muestra el nombre del archivo, no credenciales. MySQL usa una cuenta de respaldo propia; un error SQL o de compresión devuelve fallo y no declara una copia finalizada. Los archivos permanecen en `sigae_backups`, sin acceso HTTP.

El servicio respalda la base. La configuración y la clave QR deben custodiarse por separado mediante una copia cifrada. Gzip y EBS cifrado no convierten automáticamente un archivo exportado en un respaldo cifrado fuera del servidor. Exportar copias protegidas fuera del volumen operativo, conservar snapshots privados y verificar acceso si se pierde EC2.

Para ensayar una restauración lógica, usar una base nueva de recuperación cuyo nombre no esté ocupado. Preparar un dump privado verificado, sin apuntar a la base activa:

```bash
docker compose -p sigae -f compose.prod.yaml cp /ruta/privada/respaldo.sql.gz db:/tmp/sigae-restore.sql.gz
docker compose -p sigae -f compose.prod.yaml exec -T db /opt/sigae/admin-client.sh -e "CREATE DATABASE sigae_restore_check CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
docker compose -p sigae -f compose.prod.yaml exec -T db bash -o pipefail -c 'gzip -dc /tmp/sigae-restore.sql.gz | /opt/sigae/admin-client.sh sigae_restore_check'
```

El cliente administrativo lee la credencial privada root dentro de `db`, sin imprimirla ni publicarla en argumentos. Verificar esquema, conteos, restricciones, relaciones, fechas y recuperación QR. No ejecutar la suite sobre datos reales. Restaurar producción exige mantenimiento, copia del estado previo y conciliación de asistencias posteriores a la copia elegida.

No copiar en caliente el datadir como supuesto respaldo. Sincronizar archivos y coordinar escrituras antes de snapshots; si EBS es raíz, programar una parada limpia de EC2 fuera de jornada según las recomendaciones de AWS. Confirmar finalización del snapshot. Estas operaciones de almacenamiento/custodia no se automatizan mediante acceso de los contenedores al host o a la cuenta AWS.

## 8. Actualizaciones y límites de verificación

Respaldar, cargar la imagen nueva probada, actualizar su referencia y ejecutar `up -d --no-build --wait`, conservando volúmenes. Mantener la imagen anterior; revertir aplicación requiere esquema compatible. Cambiar MySQL exige ensayo y respaldo específicos, sin actualizaciones automáticas del motor.

La única EC2 concentra la interrupción de web y datos. Ante pérdida del host, recuperar EBS o respaldos en una EC2 de reemplazo con el mismo Compose, con una sola base aceptando escrituras. Persistencia y reinicio automático no ofrecen alta disponibilidad.

Verificado localmente: esquema de 22 tablas, suite PHP/Node y HTTP, Apache, lectura de un único `.env` y conservación de credenciales. Las verificaciones anteriores incluyeron HTTPS temporal, recreación con persistencia y restauración ficticia; el túnel real sigue pendiente. No se accedió a AWS ni se migraron datos institucionales; las credenciales anteriores distintas quedaron bajo claves `LEGACY_*` del `.env` raíz.

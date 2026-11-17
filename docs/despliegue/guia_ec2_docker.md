# Guía de despliegue de SIGAE en Amazon EC2 + Docker Compose

Actualizada el 16 de noviembre de 2026. Docker está implementado y verificado localmente con datos ficticios. La creación de EC2, el dominio público, la emisión real de certificados y las copias fuera del volumen operativo siguen siendo tareas de publicación.

La arquitectura definitiva utiliza una EC2 Linux: `app` reúne Apache, frontend compilado y PHP; `db` ejecuta MySQL; `backup` genera copias programadas. `certbot-renew` renueva certificados en la misma instancia. Referencias: [análisis y presupuesto](../../Analisis%20despliege.md), [plan Docker](plan-docker.md) y [política de respaldos](../mejoras/05-copias-seguridad.md).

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

## 3. Preparar EC2 y las imágenes

Usar Linux mantenido, Docker Engine y Compose desde fuentes oficiales. Habilitar Docker al arrancar el host. PHP, MySQL, respaldos y utilidades TLS funcionarán en contenedores.

Ensayar 2 vCPU/2 GiB y medir el consumo conjunto; aumentar memoria de la misma instancia si es necesario. Empezar con 40 GiB gp3 cifrados según el inventario real, incluyendo SO, imágenes, datos y margen para copias. Verificar el EBS que contiene Docker, `DeleteOnTermination=false`, protección de terminación y presupuesto de snapshots/IPv4.

El Security Group permite 443, y 80 para redirección/validación de certificados. Restringir SSH a la IP administrativa. No abrir 3306 ni puertos de Vite o PHP de desarrollo. Mantener un dominio estable y resolver capturas offline antes de cambiar de origen.

Preparar los secretos en un entorno privado con Node, fuera de la EC2 operativa si no dispone de Node. En una instalación nueva y vacía:

```bash
node docker/setup.mjs --env production --domain colegio.example.org --email administrador@example.org --new-installation
```

En una migración existente sustituir `--new-installation` por `--qr-key-file /ruta/privada/clave-qr-existente`, con la misma clave hexadecimal de 64 caracteres. Preparar producción en otro checkout: cada instalación tiene un único `.env` propio. Transferir privadamente ese `.env` y los artefactos `docker/private/production/`, o generarlos en EC2 con `node docker/setup.mjs`. Nunca publicar el archivo ni incluirlo en imágenes.

Compose usa `db:3306` y el usuario limitado definido en `DB_USER`. Monta el `.env` raíz como secret de solo lectura. `docker/prepare-env.php` extrae únicamente las variables del backend a tmpfs con permisos root:www-data 0440; el `.env` raíz del contenedor enlaza a ese archivo. Las contraseñas SQL de root, respaldo y pruebas no se incluyen en la configuración accesible a PHP. PDO y las reglas de negocio se conservan.

Construir para la misma arquitectura de CPU de EC2, preferentemente fuera del servidor operativo:

```bash
docker compose -f compose.prod.yaml build app db
docker image save --output sigae-release.tar sigae-app:1.0.0 sigae-db:8.4.13
```

Transferir el archivo y cargarlo en EC2 con `docker image load --input sigae-release.tar`. Las bases oficiales están fijadas por digest; cambiar versiones exige reconstrucción y regresión. El frontend se compila con el lockfile actual; el runtime no lleva Node ni npm. Certbot se descarga desde su digest fijado al utilizar las tareas TLS.

## 4. Aprovisionar volúmenes y validar

Solo en una primera instalación, después de verificar que no existen datos previos:

```bash
docker volume create sigae_mysql_data
docker volume create sigae_php_sessions
docker volume create sigae_php_tmp
docker volume create sigae_backups
docker volume create sigae_certificates
docker volume create sigae_acme
docker compose -p sigae -f compose.prod.yaml config --quiet
```

Son volúmenes externos con nombres explícitos, alojados en el EBS cifrado. Compose fallará si falta alguno; no debe crear silenciosamente una base vacía en una actualización. No eliminar volúmenes ni usar `down -v` o `volume prune` para resolver errores. Al reinstalar, recuperar los originales primero.

`db` solo pertenece a la red `internal: true`. `app` comparte esa red y la de entrada; solo publica 80/443. Las credenciales de aplicación permiten SELECT/INSERT/UPDATE/DELETE y lectura de vistas en su base, sin privilegios globales ni permiso para crear bases de pruebas. Root se reserva al cliente administrativo local dentro del contenedor.

## 5. Base y certificados iniciales

```bash
docker compose -p sigae -f compose.prod.yaml up -d --no-build --wait db
```

En un datadir vacío se crean cuentas privadas y se importa `database/sigae_db_actualizada.sql`, sin personas ni usuarios de acceso. No se cargan inserts institucionales ni se repiten migraciones en cada arranque. En una base existente, ensayar y restaurar el dump lógico en un volumen vacío destinado a esa instalación, y aplicar únicamente cambios pendientes con el cliente administrativo. El SQL nuevo no se ejecuta sobre tablas restauradas.

Si falla la inicialización, revisar logs y estado parcial; un reinicio no repite automáticamente el SQL. Nunca probar destruyendo la base institucional original.

Con DNS apuntando a EC2, puerto 80 disponible y `app` todavía detenido, obtener el primer certificado:

```bash
docker compose -p sigae -f compose.prod.yaml --profile tls run --rm --service-ports certbot
```

Esta tarea usa el desafío standalone y requiere un dominio público válido. Producción no inicia Apache sin certificado/clave y `SESSION_SECURE=true`. No desplegar certificados autofirmados como solución de producción.

## 6. Arrancar y verificar

```bash
docker compose -p sigae -f compose.prod.yaml up -d --no-build --wait
docker compose -p sigae -f compose.prod.yaml ps
```

`certbot-renew` comprueba renovación cada 12 horas mediante webroot. Apache sirve el desafío HTTP sin redirección; un observador de certificado en `app` comprueba cambios cada cinco minutos y realiza una recarga tras validar configuración. No se monta el socket Docker en estos servicios. Revisar logs y probar renovación con el dominio real antes de aceptar la operación.

Verificar interfaz, branding, audios, `/api`, rutas hash, login/logout, roles, rechazo CSRF 419, importación, reportes y estación QR. Comprobar cámara y worker con HTTPS en los dispositivos previstos. `/api/health` solo comprueba HTTP; los healthchecks Docker añaden consultas autenticadas y disponibilidad de tablas. Confirmar desde fuera de EC2 que MySQL y los archivos privados son inaccesibles.

La primera cuenta administrativa se crea explícitamente con el CLI, usando los datos autorizados y el entorno productivo. Medir memoria, OOM, CPU/créditos, locks y disco antes de aceptar capacidad. Los límites predeterminados no garantizan rendimiento para cualquier carga.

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

Verificado localmente: esquema de 22 tablas, suite PHP/Node y HTTP, Apache, lectura de un único `.env` y conservación de credenciales. Las verificaciones anteriores incluyeron HTTPS temporal, recreación con persistencia y restauración ficticia. No se accedió a AWS ni se migraron datos institucionales; las credenciales anteriores distintas quedaron bajo claves `LEGACY_*` del `.env` raíz.

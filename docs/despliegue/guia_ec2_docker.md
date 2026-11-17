# Guía de despliegue de SIGAE en Amazon EC2 + Docker Compose

Actualizada el 16 de noviembre de 2026. Docker está implementado y verificado localmente con datos ficticios. La creación de EC2, el dominio público, la emisión real de certificados y las copias fuera del volumen operativo siguen siendo tareas de publicación.

La arquitectura definitiva utiliza una EC2 Linux: `app` reúne Apache, frontend compilado y PHP; `db` ejecuta MySQL; `backup` genera copias programadas. `certbot-renew` renueva certificados en la misma instancia. Referencias: [análisis y presupuesto](../../Analisis%20despliege.md), [plan Docker](plan-docker.md) y [política de respaldos](../mejoras/05-copias-seguridad.md).

Se mantienen exactamente dos archivos Compose autónomos: `compose.yaml` para desarrollo local, con un perfil opcional de pruebas, y `compose.prod.yaml` para producción. Producción se ejecuta indicando únicamente `-f compose.prod.yaml`, sin combinarlo con el archivo local.

## 1. Desarrollo local

Requiere Docker Engine/Desktop con contenedores Linux y Docker Compose. Desde la raíz del repositorio:

Todos los entornos parten de [la única plantilla `.env.example`](../../.env.example) de la raíz. El generador la lee para crear sus valores iniciales y adapta host, base de pruebas y seguridad al modo elegido. Los cambios en la plantilla no sobrescriben los secretos ni las configuraciones ya preparadas.

```powershell
node docker/setup.mjs --env development
docker compose --env-file .env.docker.local up -d --build
```

El arranque habitual levanta únicamente `frontend`, `app` y `db`. Los tres servicios son accesibles desde el host:

| Servicio | Dirección del host | Variable en `.env.docker.local` | Dirección entre contenedores |
| --- | --- | --- | --- |
| Frontend Vite | `http://localhost:3000` | `SIGAE_DEV_PORT=3000` | `frontend:3000` |
| Backend PHP/Apache | `http://localhost:8000/api` | `SIGAE_BACKEND_PORT=8000` | `app:80` |
| MySQL | `127.0.0.1:3307` | `SIGAE_DB_PORT=3307` | `db:3306` |

Los puertos se vinculan a `127.0.0.1`. Se usa `3307` para evitar colisiones con MySQL de XAMPP en `3306`. En el cliente SQL del host, usar la base y el usuario de `docker/private/development/backend.env`, junto con la contraseña privada de `docker/private/development/db_password`; no publicar estos archivos. Cambiar el puerto del host no cambia `DB_PORT=3306` dentro de Docker. Si un puerto está ocupado, ajustar su variable antes de arrancar.

Abrir http://localhost:3000. Vite dirige `/api` a `http://app`, manteniendo el mismo origen para cookies y CSRF. El backend publicado permite consultar directamente `http://localhost:8000/api/health`. Activar `SIGAE_WATCH_POLLING=true` en `.env.docker.local` si Windows no detecta cambios de archivos.

La preparación genera contraseñas y una clave QR propias en `docker/private/development/`. No lee ni modifica el `backend/.env` del equipo. Repetirla conserva las credenciales: no borrar estos archivos para actualizar una instalación, pues la contraseña SQL y la clave QR deben seguir coincidiendo con sus datos persistentes.

Para ejecutar PHP/Vite sin Docker, copiar esa misma plantilla a `.env` en la raíz y completar `DB_*` y `QR_TOKEN_KEY`. Ambos componentes priorizan la configuración central; si no existe, siguen funcionando con sus archivos privados anteriores. No copiar secretos a variables `VITE_*`. La comprobación `npm run test:env` verifica prioridades, generación y aislamiento sin conectarse a ninguna base.

Cuando la base local no contiene cuentas, al arrancar `app` se crea `admin` con contraseña `12345678`. Si ya existe cualquier cuenta, no se crea ni se modifica ninguna; reiniciar tampoco restablece contraseñas. Esta cuenta predeterminada se limita al Compose local. Para revisar el alta de otra cuenta mediante el CLI existente, sin insertar todavía:

```powershell
docker compose --env-file .env.docker.local run --rm app php backend/bin/create-test-user.php --username admin_local --rol ADMINISTRADOR --nombres Administrador --apellidos Local --tipo-documento PRUEBA --numero-documento ADMIN-LOCAL
```

Tras revisar, repetir con `--apply` y confirmar `CREAR`. La contraseña aleatoria se muestra una vez: custodiarla. Para producción, usar datos autorizados del administrador inicial; no reutilizar una cuenta ficticia como cuenta institucional.

```powershell
# Detener sin borrar datos
docker compose --env-file .env.docker.local down
```

## 2. Pruebas aisladas

Se utiliza el perfil `test` de `compose.yaml` y un proyecto independiente `sigae-tests`. No se necesita otro archivo Compose ni se arrancan los servicios de desarrollo al ejecutar el runner.

```powershell
node docker/setup.mjs --env test
docker compose --env-file .env.docker.test.local -p sigae-tests --profile test run --build --rm test-runner
docker compose --env-file .env.docker.test.local -p sigae-tests --profile test down
```

La suite valida el destino `db-test`, la base inicial `sigae_test_bootstrap` y el usuario de pruebas antes de ejecutar `npm test`. Genera bases `sigae_test_updates_...`, ejecuta HTTP con PHP/Node compartiendo archivos y comprueba rutas, assets, CSRF y privacidad contra Apache en la imagen final. No se conecta a la base institucional ni al contenedor productivo.

Los secretos de pruebas usan `SIGAE_TEST_PRIVATE_DIR` (por defecto `docker/private/test/`), separados de los secretos locales. Los volúmenes de pruebas son exclusivos y se conservan al detener. Su eliminación es una operación explícita sobre ese proyecto identificado; nunca ejecutar la suite ni limpiezas globales contra producción. Para probar un dump ficticio con la cuenta de respaldo, ejecutar `docker compose --env-file .env.docker.test.local -p sigae-tests --profile test run --rm backup-test`.

## 3. Preparar EC2 y las imágenes

Usar Linux mantenido, Docker Engine y Compose desde fuentes oficiales. Habilitar Docker al arrancar el host. PHP, MySQL, respaldos y utilidades TLS funcionarán en contenedores.

Ensayar 2 vCPU/2 GiB y medir el consumo conjunto; aumentar memoria de la misma instancia si es necesario. Empezar con 40 GiB gp3 cifrados según el inventario real, incluyendo SO, imágenes, datos y margen para copias. Verificar el EBS que contiene Docker, `DeleteOnTermination=false`, protección de terminación y presupuesto de snapshots/IPv4.

El Security Group permite 443, y 80 para redirección/validación de certificados. Restringir SSH a la IP administrativa. No abrir 3306 ni puertos de Vite o PHP de desarrollo. Mantener un dominio estable y resolver capturas offline antes de cambiar de origen.

Preparar los secretos en un entorno privado con Node, fuera de la EC2 operativa si no dispone de Node. En una instalación nueva y vacía:

```bash
node docker/setup.mjs --env production --domain colegio.example.org --email administrador@example.org --new-installation
```

En una migración existente sustituir `--new-installation` por `--qr-key-file /ruta/privada/clave-qr-existente`. Ese archivo debe contener únicamente la misma clave hexadecimal de 64 caracteres. No regenerarla por desplegar. Transferir privadamente `.env.docker.prod.local` y `docker/private/production/`, o ajustar `SIGAE_PRIVATE_DIR` a su ubicación privada real. No incluirlos en Git ni en el artefacto de imagen.

La configuración del backend usa `DB_HOST=db`, puerto 3306 y usuario SQL limitado. El secret se monta como solo lectura y el arranque lo prepara en un tmpfs, con permisos root:www-data 0440, enlazado desde `backend/.env`. MySQL prepara sus propios archivos privados para su usuario. No se modificó el lector de entorno ni la conexión PDO de la aplicación.

Construir para la misma arquitectura de CPU de EC2, preferentemente fuera del servidor operativo:

```bash
docker compose --env-file .env.docker.prod.local -f compose.prod.yaml build app db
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
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml config --quiet
```

Son volúmenes externos con nombres explícitos, alojados en el EBS cifrado. Compose fallará si falta alguno; no debe crear silenciosamente una base vacía en una actualización. No eliminar volúmenes ni usar `down -v` o `volume prune` para resolver errores. Al reinstalar, recuperar los originales primero.

`db` solo pertenece a la red `internal: true`. `app` comparte esa red y la de entrada; solo publica 80/443. Las credenciales de aplicación permiten SELECT/INSERT/UPDATE/DELETE y lectura de vistas en su base, sin privilegios globales ni permiso para crear bases de pruebas. Root se reserva al cliente administrativo local dentro del contenedor.

## 5. Base y certificados iniciales

```bash
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml up -d --no-build --wait db
```

En un datadir vacío se crean cuentas privadas y se importa `database/sigae_db_actualizada.sql`, sin personas ni usuarios de acceso. No se cargan inserts institucionales ni se repiten migraciones en cada arranque. En una base existente, ensayar y restaurar el dump lógico en un volumen vacío destinado a esa instalación, y aplicar únicamente cambios pendientes con el cliente administrativo. El SQL nuevo no se ejecuta sobre tablas restauradas.

Si falla la inicialización, revisar logs y estado parcial; un reinicio no repite automáticamente el SQL. Nunca probar destruyendo la base institucional original.

Con DNS apuntando a EC2, puerto 80 disponible y `app` todavía detenido, obtener el primer certificado:

```bash
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml --profile tls run --rm --service-ports certbot
```

Esta tarea usa el desafío standalone y requiere un dominio público válido. Producción no inicia Apache sin certificado/clave y `SESSION_SECURE=true`. No desplegar certificados autofirmados como solución de producción.

## 6. Arrancar y verificar

```bash
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml up -d --no-build --wait
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml ps
```

`certbot-renew` comprueba renovación cada 12 horas mediante webroot. Apache sirve el desafío HTTP sin redirección; un observador de certificado en `app` comprueba cambios cada cinco minutos y realiza una recarga tras validar configuración. No se monta el socket Docker en estos servicios. Revisar logs y probar renovación con el dominio real antes de aceptar la operación.

Verificar interfaz, branding, audios, `/api`, rutas hash, login/logout, roles, rechazo CSRF 419, importación, reportes y estación QR. Comprobar cámara y worker con HTTPS en los dispositivos previstos. `/api/health` solo comprueba HTTP; los healthchecks Docker añaden consultas autenticadas y disponibilidad de tablas. Confirmar desde fuera de EC2 que MySQL y los archivos privados son inaccesibles.

La primera cuenta administrativa se crea explícitamente con el CLI, usando los datos autorizados y el entorno productivo. Medir memoria, OOM, CPU/créditos, locks y disco antes de aceptar capacidad. Los límites predeterminados no garantizan rendimiento para cualquier carga.

## 7. Respaldo y recuperación

`backup` programa el dump a las 23:00 de America/Lima; cambiar `SIGAE_BACKUP_HOUR` si corresponde. Conserva siete días de copias diarias y cuatro semanas de copias dominicales, con bloqueo, checksum y manifiesto. Ejecutar y comprobar una primera copia manual:

```bash
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml run --rm --no-deps backup once
```

El comando muestra el nombre del archivo, no credenciales. MySQL usa una cuenta de respaldo propia; un error SQL o de compresión devuelve fallo y no declara una copia finalizada. Los archivos permanecen en `sigae_backups`, sin acceso HTTP.

El servicio respalda la base. La configuración y la clave QR deben custodiarse por separado mediante una copia cifrada. Gzip y EBS cifrado no convierten automáticamente un archivo exportado en un respaldo cifrado fuera del servidor. Exportar copias protegidas fuera del volumen operativo, conservar snapshots privados y verificar acceso si se pierde EC2.

Para ensayar una restauración lógica, usar una base nueva de recuperación cuyo nombre no esté ocupado. Preparar un dump privado verificado, sin apuntar a la base activa:

```bash
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml cp /ruta/privada/respaldo.sql.gz db:/tmp/sigae-restore.sql.gz
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml exec -T db /opt/sigae/admin-client.sh -e "CREATE DATABASE sigae_restore_check CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml exec -T db bash -o pipefail -c 'gzip -dc /tmp/sigae-restore.sql.gz | /opt/sigae/admin-client.sh sigae_restore_check'
```

El cliente administrativo lee la credencial privada root dentro de `db`, sin imprimirla ni publicarla en argumentos. Verificar esquema, conteos, restricciones, relaciones, fechas y recuperación QR. No ejecutar la suite sobre datos reales. Restaurar producción exige mantenimiento, copia del estado previo y conciliación de asistencias posteriores a la copia elegida.

No copiar en caliente el datadir como supuesto respaldo. Sincronizar archivos y coordinar escrituras antes de snapshots; si EBS es raíz, programar una parada limpia de EC2 fuera de jornada según las recomendaciones de AWS. Confirmar finalización del snapshot. Estas operaciones de almacenamiento/custodia no se automatizan mediante acceso de los contenedores al host o a la cuenta AWS.

## 8. Actualizaciones y límites de verificación

Respaldar, cargar la imagen nueva probada, actualizar su referencia y ejecutar `up -d --no-build --wait`, conservando volúmenes. Mantener la imagen anterior; revertir aplicación requiere esquema compatible. Cambiar MySQL exige ensayo y respaldo específicos, sin actualizaciones automáticas del motor.

La única EC2 concentra la interrupción de web y datos. Ante pérdida del host, recuperar EBS o respaldos en una EC2 de reemplazo con el mismo Compose, con una sola base aceptando escrituras. Persistencia y reinicio automático no ofrecen alta disponibilidad.

Verificado localmente: esquema de 22 tablas en MySQL 8.4.13, suite PHP/Node y HTTP, Apache, HTTPS con certificado temporal de prueba, cookie segura, recreación conservando datos/sesión y restauración de un dump ficticio. No se accedió a AWS, no se probaron emisión/renovación pública ni snapshots, y no se migraron datos institucionales. La base y el `.env` originales se conservaron.

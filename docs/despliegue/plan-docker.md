# Plan de implementación de SIGAE en EC2 + Docker Compose

**Fecha:** 16 de noviembre de 2026.

**Estado:** implementación Docker completada y validada localmente con datos ficticios. Despliegue real en EC2 pendiente.

## 1. Objetivo y alcance

Preparar una ejecución reproducible de SIGAE mediante Docker, conservando el frontend JavaScript/Vite/Tailwind, el backend PHP MVC/PDO y las reglas actuales de asistencia, permisos, CSRF e historial.

Se implementaron dos archivos Compose independientes, con pruebas aisladas como perfil opcional del archivo local:

1. **Desarrollo local (`compose.yaml`):** Vite, PHP/Apache y MySQL en contenedores, accesibles desde el host en `3000`, `8000` y `3307`, sin depender de XAMPP. El perfil `test` añade PHP/Node y MySQL exclusivos de pruebas, ejecutados con otro proyecto y secretos propios.
2. **Producción (`compose.prod.yaml`):** una única EC2 Linux con frontend compilado y PHP/Apache en `app`, MySQL en `db` y copias programadas en `backup`, administrados mediante Docker Compose.

La arquitectura definitiva es una sola EC2 con todos los servicios en contenedores y datos persistentes en EBS cifrado. El trabajo inicial comprende archivos Docker y configuración operativa; crear recursos, publicar el sistema o trasladar datos institucionales serán pasos posteriores. La propuesta completa está en `Analisis despliege.md` y el procedimiento en `guia_ec2_docker.md`.

## 2. Análisis del proyecto actual

| Componente revisado | Situación comprobada | Consecuencia para Docker |
| --- | --- | --- |
| Estructura | `frontend/`, `backend/` y `database/`, con Dockerfile y Compose separados por entorno. | Conservar tecnologías y aislar datos de desarrollo, pruebas y producción. |
| Frontend | JavaScript ES Modules y HashRouter. El lockfile fija Vite 6.4.4 y Tailwind 4.3.3. | Instalar con `npm ci` y conservar el lockfile. |
| Compilación | `npm run build` delega en `frontend/` y genera `frontend/dist/`. | Compilar en una etapa Node y copiar el resultado a la imagen final. |
| Vite | Puerto 3000; proxy `/api` configurable con `VITE_API_PROXY_TARGET`. | Escuchar en `0.0.0.0` dentro del contenedor y dirigir el proxy al servicio PHP. |
| Cliente HTTP | `VITE_API_URL=/api`, cookies incluidas y cabecera CSRF. | Mantener interfaz y API bajo el mismo origen para el navegador. |
| Backend | PHP >= 8.1; Composer declara extensiones, sin paquetes externos requeridos. `bootstrap.php` dispone de autoload propio. | Composer no necesita ejecutarse para arrancar la aplicación actual. |
| Configuración | `bootstrap.php` prioriza variables del proceso, después `.env` raíz y, si este no existe, `backend/.env`. | Unificar la plantilla y mantener el secret Docker sin copiar archivos privados al build. |
| Conexión SQL | PDO, `utf8mb4` y zona horaria `-05:00` en cada conexión. | Mantener configuración y conectar con `DB_HOST=db` en la red interna Docker. |
| Sesiones | Archivos en `backend/storage/sessions`; cookies HttpOnly y SameSite=Lax. | Usar almacenamiento persistente privado y permisos para el usuario de PHP. |
| Límite de login | Archivos con `flock` en `sys_get_temp_dir()`. | Proporcionar una ruta temporal estable y escribible; conservar contadores al recrear el contenedor. |
| Importación | Excel `.xlsx` de hasta 5 000 000 bytes; utiliza ZIP, SimpleXML e iconv. | Incluir extensiones y ajustar límites PHP/HTTP con margen. |
| Reportes | PDF y Excel generados por código propio. | El servidor no requiere Chromium ni LibreOffice. |
| QR y asistencia offline | Cámara, audios, IndexedDB y Service Worker se ejecutan en el navegador. | Conservar HTTPS, origen y assets; no se necesita acceso del contenedor a la cámara. |
| Pruebas actuales | `npm test` combina PHP y Node. La suite HTTP lee `.temp/` y modifica archivos de sesión. | Ejecutar PHP y Node con acceso al mismo sistema de archivos dentro del entorno de pruebas. |
| SQL | El esquema completo define 22 tablas e incluye cambios recientes de historial, último acceso y dirección de apoderados. | Inicializar instalaciones nuevas desde ese archivo, sin repetir migraciones ya incluidas. |

**Entorno de revisión inicial:** Windows; Node 24.19.0, npm 11.17.0 y PHP CLI 8.2.12. Docker CLI 29.9.3 y Compose 5.7.0 están disponibles con motor Linux. La implementación posterior construyó y probó los contenedores con PHP 8.4 y MySQL 8.4.13, sin utilizar la base del equipo.

El análisis previo de despliegue registra MariaDB 10.4.32 como origen local. En esta revisión no se consultó la base institucional; ese dato constituye un antecedente, no una comprobación nueva.

## 3. Arquitectura propuesta

### Desarrollo local

```text
Navegador: http://localhost:3000
  -> frontend: Vite :3000
       /api/* -> app: Apache + PHP :80
                    -> db: MySQL :3306
Host: http://localhost:8000/api -> app :80
Host: 127.0.0.1:3307 -> db :3306
```

| Servicio | Función | Acceso desde el equipo |
| --- | --- | --- |
| `frontend` | Vite con recarga durante el desarrollo. | `127.0.0.1:3000`. |
| `app` | API PHP mediante Apache. | `127.0.0.1:8000/api`. |
| `db` | Base nueva `sigae_docker_dev`, independiente de las bases locales existentes. | `127.0.0.1:3307`. |

El navegador seguirá solicitando `/api`; únicamente Vite utilizará `http://app` como destino interno del proxy. PHP utilizará `DB_HOST=db` y `DB_PORT=3306`. Los puertos publicados se limitan a localhost y se configuran mediante `SIGAE_DEV_PORT`, `SIGAE_BACKEND_PORT` y `SIGAE_DB_PORT` para resolver conflictos.

### Pruebas

El perfil `test` está incluido en `compose.yaml`, desactivado durante el arranque local habitual. Se ejecuta con el proyecto independiente `sigae-tests`, secretos propios y volúmenes distintos; no existe un tercer archivo Compose.

```text
test-runner: PHP + Node, código y archivos temporales de pruebas
  -> db-test: MySQL exclusivo del proyecto de pruebas
```

El ejecutor iniciará el servidor PHP de fixtures como subproceso después de generar los datos de prueba. Así, los scripts HTTP podrán leer `.temp/system-updates.json` y editar las mismas sesiones utilizadas por PHP. No se montarán las sesiones del desarrollo ni las del equipo.

### Producción

```text
Navegador: https://dominio
  -> única EC2 Linux, Docker Compose
       app: Apache + frontend compilado + PHP
         /api/* -> backend/public/index.php
         db:3306 -> db: MySQL, red Docker interna
       backup: cliente MySQL y programación de copias
       volúmenes persistentes -> EBS cifrado
```

`compose.prod.yaml` será autónomo: declarará `app`, `db`, `backup`, redes y volúmenes de producción. Solo `app` publicará 80/443. `db` estará en una red `internal: true`, sin publicar 3306. Apache terminará HTTPS con certificados persistentes montados como solo lectura; la renovación se ejecutará mediante una tarea de utilidades en la misma EC2 y recarga de Apache.

Esta primera versión mantendrá una sola instancia PHP, coherente con las sesiones y los bloqueos en archivos actuales. Escalar a varias réplicas requiere otro diseño de almacenamiento compartido.

## 4. Imágenes y construcción

| Uso | Base propuesta | Condición de aceptación |
| --- | --- | --- |
| Compilación y desarrollo frontend | Node 24 sobre Debian. | `npm ci` y compilación con el lockfile actual. |
| API y aplicación final | PHP 8.4 con Apache sobre Debian. | Extensiones completas y regresión satisfactoria. |
| Base de desarrollo, pruebas y producción | MySQL 8.4 en un contenedor de cada entorno. | Importación del DDL y pruebas funcionales satisfactorias, con datos/volúmenes separados. |
| Ejecutor de pruebas | Etapa específica con PHP y Node. | Poder ejecutar la suite actual sin instalar herramientas en el equipo. |

Node 24 y PHP 8.4 figuran en las ramas con soporte consultadas. Se proponen para validar la aplicación, sin dar por demostrada su compatibilidad por el mínimo de versión declarado. Referencias: [Node.js](https://nodejs.org/en/about/previous-releases) y [PHP](https://www.php.net/supported-versions.php).

Durante la implementación se fijarán las revisiones y los digests de imágenes oficiales comprobadas. Se conservarán los paquetes JavaScript actuales; una actualización de dependencias sería un trabajo separado.

El `Dockerfile` tendrá etapas para compilación frontend, runtime PHP, desarrollo, producción y pruebas. La etapa final copiará solo el backend necesario, `frontend/dist/` y la configuración operativa. Node, npm, tests y herramientas de compilación quedarán en sus etapas correspondientes. Este patrón permite seleccionar qué artefactos pasan a la imagen final: [construcciones por etapas](https://docs.docker.com/build/building/multi-stage/).

## 5. Configuración que debe resolverse

### PHP y Apache

- Verificar PDO/MySQL, mbstring, ZIP, SimpleXML, zlib e iconv; añadir las extensiones ausentes mediante los helpers de la imagen oficial. [Imagen oficial PHP](https://hub.docker.com/_/php).
- Mantener `America/Lima` en PHP y `-05:00` en cada conexión PDO.
- Preparar configuración PHP de producción con errores hacia stderr, sin mostrarlos en las respuestas, y OPcache. En desarrollo, los cambios PHP deben verse sin reconstruir la imagen.
- Configurar `upload_max_filesize=5M` y `post_max_size=8M`; conservar la validación exacta de 5 000 000 bytes de la aplicación. Ajustar memoria y tiempos tras medir importaciones/reportes.
- Configurar Apache para servir los assets y ejecutar PHP únicamente a través del punto de entrada previsto. Conservar `/api` en el enrutamiento y verificar su interacción con `SCRIPT_NAME` en `Router.php`.
- Denegar listados y acceso HTTP a configuración, storage, tests, SQL, `.env` y `.git`. Una ruta API desconocida debe devolver el 404 JSON actual.

### Variables y secretos

| Configuración | Desarrollo | Producción |
| --- | --- | --- |
| `DB_HOST` / `DB_PORT` | `db` / `3306`. | `db` / `3306`, red Docker interna de la EC2. |
| `DB_NAME` | `sigae_docker_dev`. | Base propia del contenedor de producción. |
| Usuario SQL | Usuario de aplicación limitado a la base de desarrollo. | Usuario de aplicación con privilegios mínimos, separado del de migración. |
| `VITE_API_URL` | `/api`. | `/api`, fijado al compilar. |
| `VITE_API_PROXY_TARGET` | `http://app`. | No interviene en el frontend compilado. |
| `SESSION_SECURE` | `false` para HTTP en localhost. | `true` con HTTPS. |
| `QR_TOKEN_KEY` | Clave privada propia del entorno local. | Conservar exactamente la clave de la instalación que se migre. |
| Acceso SQL | Red Docker local y host `127.0.0.1:3307`. | Bridge interno de la misma EC2, sin puertos publicados; HTTPS obligatorio en el acceso de usuarios. |

Las variables `VITE_*` utilizadas por el cliente se incorporan al compilado; solo contendrán configuración pública. Cambiar variables del contenedor después de compilar no modifica ese JavaScript. [Variables de Vite](https://vite.dev/guide/env-and-mode).

`docker/setup.mjs` genera configuración privada independiente sin leer el `.env` actual. El secret de backend se monta como solo lectura y el arranque lo prepara en tmpfs con permisos root:www-data 0440, enlazado desde `backend/.env`; su lector existente sigue intacto. Las contraseñas SQL también se preparan en tmpfs para el usuario MySQL. Los secrets de Compose son archivos montados: proteger sus fuentes y excluirlos de Git y del build. [Secrets de Compose](https://docs.docker.com/compose/how-tos/use-secrets/).

El lector de `bootstrap.php` admite el `.env` central y mantiene el archivo privado anterior como alternativa; las variables del proceso conservan prioridad. La conexión PDO no cambió y Docker sigue utilizando su secret privado con `DB_HOST=db`. Vite lee la misma configuración central para ejecución nativa y solo expone `VITE_*`. Mantener la clave QR al recrear contenedores y custodiar una copia cifrada de recuperación.

### Persistencia y permisos

- Volumen MySQL en `/var/lib/mysql` en todos los entornos. En producción utilizar `sigae_mysql_data` externo a Compose, con nombre explícito, alojado en EBS cifrado y `DeleteOnTermination=false`. No montar archivos físicos de XAMPP.
- Volumen privado de sesiones en la ruta que utiliza actualmente PHP, con propietario y permisos adecuados; sin permisos globales `777`.
- Volumen para la ruta configurada como `sys_temp_dir`, conservando los contadores de login. Separar los uploads temporales y definir su limpieza.
- Volumen Linux para `frontend/node_modules` durante desarrollo; instalar dependencias dentro del contenedor y conservar los módulos de Windows del equipo.
- Bind mounts limitados al código necesario en desarrollo. La imagen final llevará el código incorporado.
- Logs hacia stdout/stderr con rotación; evitar datos personales, contraseñas y tokens en mensajes o URLs registradas.

Los volúmenes productivos de MySQL, sesiones, temporales y backups se crearán de forma explícita y se declararán `external: true`. Si falta uno, el despliegue debe fallar en lugar de crear una base vacía. El ciclo de vida de los datos será independiente de la imagen y del proyecto Compose. No incluir `down -v` ni limpieza de volúmenes en los procedimientos de actualización.

### Respaldo y capacidad de la EC2

El servicio `backup` generará un dump diario consistente y previo a migraciones, con retención inicial de siete diarios/cuatro semanales, bloqueo de concurrencia y manifiesto. Se guardarán copias finalizadas en un volumen privado y snapshots EBS; mantener una copia cifrada bajo custodia institucional fuera del volumen operativo y ensayar restauración. No copiar en caliente el datadir ni considerar el volumen como respaldo. El detalle está en `../mejoras/05-copias-seguridad.md`.

Aplicación, MySQL y backups compartirán CPU, RAM y disco. Se propone ensayar una EC2 de 2 vCPU/2 GiB con 40 GiB gp3 y aumentar la memoria de la misma instancia si las mediciones lo exigen. Ajustar procesos PHP, buffer pool/conexiones MySQL, límites y rotación; dejar margen al sistema. Construir imágenes fuera de la EC2 operativa. El presupuesto de referencia y sus cargos adicionales están en `Analisis despliege.md`.

Vite recibirá `--host 0.0.0.0` y puerto estricto. Se activará polling de archivos solamente si la recarga falla con los montajes de Windows/WSL. [Opciones del servidor Vite](https://vite.dev/config/server-options).

## 6. Base de datos: instalación y compatibilidad

1. **Instalación nueva:** importar únicamente `database/sigae_db_actualizada.sql` en la base vacía del contenedor correspondiente. En desarrollo/pruebas no cargar `database/inserts.sql` ni dumps institucionales.
2. **Inicialización:** montar un archivo de esquema concreto en `/docker-entrypoint-initdb.d/`. La imagen MySQL inicializa cuando el directorio de datos está vacío; reiniciar un volumen existente no aplica cambios SQL. [Inicialización de MySQL](https://hub.docker.com/_/mysql).
3. **Volumen con inicialización fallida:** detectar el error y revisar el esquema antes de continuar. Un proceso MySQL activo no demuestra que la importación haya terminado correctamente.
4. **Migraciones:** ejecutar solo las pendientes, según columnas e índices existentes. No recorrer automáticamente toda la carpeta en cada arranque. El esquema completo ya contiene cambios de las migraciones recientes.
5. **Primer acceso:** preparar un procedimiento CLI explícito para crear una cuenta local; no incluir usuarios ni contraseñas predeterminadas en la imagen. La creación de una cuenta inicial de producción tendrá su procedimiento específico.
6. **Instalación existente:** respaldar y ensayar una restauración lógica en un entorno independiente antes de cualquier corte. Conservar identificadores, hashes, relaciones, fechas y la clave QR. No aplicar el esquema de instalación nueva sobre tablas restauradas.

**El DDL completo y la suite actual se verificaron con MySQL 8.4.13 en Docker.** No fue necesario cambiar el esquema. Antes de migrar datos reales, validar su copia, CHECK, generadas, claves, colaciones y SQL_MODE efectivos. El análisis anterior documenta una diferencia entre `tutorias.vigente` del SQL y otra instalación; no equivale a un fallo del esquema nuevo probado.

Si aparece una incompatibilidad, se documentará el resultado y se preparará una corrección específica con regresión sobre una base independiente. No se desactivarán restricciones ni se sustituirá el motor para declarar superada la prueba.

## 7. Fases de implementación

| Fase | Trabajo | Resultado verificable |
| --- | --- | --- |
| 1. Bases y compatibilidad | Fijar imágenes; construir PHP con extensiones; ensayar el esquema completo en MySQL 8.4 vacío. | Build reproducible, extensiones presentes y 22 tablas con restricciones comprobadas. |
| 2. Desarrollo | Crear Compose local, proxy de Vite, montajes, secretos locales, persistencia y comprobaciones de salud. | Interfaz y API disponibles por localhost; recarga y acceso SQL desde PHP. |
| 3. Imagen final | Incorporar frontend compilado, VirtualHost, configuración PHP de producción y montaje privado del entorno. | Imagen final autocontenida, sin herramientas frontend ni archivos privados del equipo; código funcional conservado. |
| 4. Regresión | Crear ejecutor y MySQL de pruebas; ejecutar suite actual, HTTP y comprobaciones de Apache. | Pruebas satisfactorias exclusivamente con datos ficticios. |
| 5. Operación | Preparar Compose de producción con `app`, `db`, `backup`, HTTPS, redes internas, volúmenes externos y límites. | Servicios en la misma EC2, recuperación de volúmenes y restauración verificadas. |

El arranque local y productivo esperará a MySQL mediante `healthcheck` y `depends_on: condition: service_healthy`. Esto controla la preparación inicial, no soluciona interrupciones posteriores. Usar `restart: unless-stopped`, Docker habilitado al arrancar EC2 y parada limpia de MySQL; un estado no saludable por sí solo no provoca reinicio. [Orden de arranque de Compose](https://docs.docker.com/compose/how-tos/startup-order/).

Se distinguirán la respuesta HTTP y la disponibilidad de datos: `/api/health` existe, pero no consulta MySQL. La preparación de la base se comprobará con PDO y con los objetos esperados, mediante una herramienta interna que no publique credenciales ni detalles del esquema.

## 8. Archivos de implementación

Los archivos Docker y de configuración siguientes están implementados. Las filas relativas a bootstrap y conexión indican código conservado. Se añadieron además `docker/setup.mjs`, las tareas de certificados, el cliente SQL administrativo y la comprobación local TLS.

| Archivo o carpeta | Acción prevista |
| --- | --- |
| `Dockerfile` | Crear etapas frontend, PHP, desarrollo, producción y pruebas. |
| `.dockerignore` | Excluir secretos, `.git`, dependencias del equipo, `dist`, sesiones, temporales, backups y documentos con datos personales. |
| `compose.yaml` | Entorno local con `frontend`, `app` y `db`, puertos del host publicados y perfil opcional de pruebas aisladas. |
| `compose.prod.yaml` | Crear configuración autónoma con `app`, `db`, `backup`, redes y volúmenes externos en una EC2. |
| `.env.example` | Única plantilla raíz para backend, frontend y generación Docker; sin secretos reales. |
| `docker/apache/` | Crear VirtualHosts para API de desarrollo y aplicación compilada; configuración HTTPS de producción. |
| `docker/php/` | Crear ajustes de PHP, temporales, uploads y OPcache. |
| `docker/mysql/` | Crear configuración e inicialización diferenciada de desarrollo, pruebas y producción. |
| `docker/backup/` | Crear cliente, programación, dump consistente, retención y manifiestos de recuperación. |
| `docker/test/` | Crear orquestación secuencial y comprobaciones del entorno de pruebas. |
| `docker/healthcheck.php` | Crear comprobación interna de conexión y preparación del esquema. |
| `backend/bootstrap.php` | Priorizar `.env` raíz y conservar la lectura privada anterior como alternativa compatible. |
| `backend/scripts/init-qr-key.php` | Generar la clave solo si falta en la configuración privada activa, conservando claves existentes. |
| `backend/config/database.php` | Conservar PDO y zona horaria; usar `DB_HOST=db`, sin cambios previstos. |
| `backend/app/Core/Response.php` | Conservar CSRF 419 bajo Apache mediante frase de estado explícita; sin cambiar su validación. |
| `backend/tests/system-updates.php` | Identificar el grado de prueba por su relación, sin depender del orden de IDs del motor. |
| `.gitignore` | Añadir exclusiones de certificados, archivos privados y respaldos Docker. |
| `README.md` | Añadir instrucciones breves para desarrollo y pruebas al implementar. |

El contexto de build excluirá `docs/datos_de_estudiantes/` completo y los SQL ajenos al esquema/migraciones requeridos. El Dockerfile copiará rutas explícitas. Los tests y SQL necesarios se conservarán en la etapa de pruebas, aunque no lleguen a la imagen final. La exclusión debe aplicarse antes de enviar archivos al builder: [.dockerignore](https://docs.docker.com/build/concepts/context/#dockerignore-files).

En principio no se requieren cambios en páginas, modelos ni reglas de asistencia. La configuración actual de Vite permite ajustar el destino del proxy desde el entorno; cualquier cambio adicional se limitará a una necesidad comprobada.

## 9. Validación y criterios de aceptación

### Automatización

- Validar cada Compose con `docker compose ... config --quiet`, sin imprimir configuración con secretos.
- Construir desde un checkout limpio usando `npm ci` y `npm run build` dentro de Docker.
- Verificar sintaxis PHP, extensiones y configuración Apache de la imagen.
- Ejecutar `npm test` en `test-runner`, con un MySQL exclusivo y una base inicial también de pruebas. La suite crea después su base `sigae_test_updates_...`.
- Ejecutar `backend/tests/system-updates-http.mjs` después de generar el fixture, usando el servidor PHP interno y `SIGAE_TEST_URL` correspondiente.
- Limitar las credenciales del ejecutor a bases con el prefijo de pruebas, incluyendo el permiso para crearlas. La cuenta web de producción no recibirá esos permisos.
- Validar host y nombre de base antes de arrancar la suite. No montar el `.env` de la instalación actual ni permitir conexión a `sigae_db`, al MySQL del equipo o al contenedor de producción.
- Detener el subproceso PHP al finalizar, incluso si una prueba falla. Cualquier limpieza de bases o volúmenes se limitará al proyecto de pruebas identificado.

### Aplicación y operación

- Comprobar `/`, assets, `/api/health`, CSRF y 404 JSON contra Apache en la imagen final. La suite con `php -S` por sí sola no valida sus reglas.
- Verificar login, logout, roles, rechazo sin CSRF, estación QR y persistencia de sesiones al recrear la aplicación.
- Probar preview/confirmación Excel y descargas PDF/Excel con datos ficticios y textos acentuados.
- Comprobar cámara, audio, registro QR y sincronización offline en un navegador. El acceso desde otro dispositivo mediante una IP HTTP de la LAN requiere resolver HTTPS para cámara y Service Worker.
- Recrear el contenedor local y comprobar que la base, sesiones y contadores requeridos permanecen. Un reinicio no debe volver a ejecutar el esquema.
- Confirmar que `.env`, `.git`, SQL, sesiones y tests no son accesibles por HTTP y que no hay secretos incorporados en las capas de imagen.
- Comprobar acceso local a frontend `3000`, backend `8000` y MySQL `3307`, sin publicar en interfaces de la LAN. En producción, comprobar que MySQL no publica puertos y que HTTPS y la renovación funcionan.
- Reiniciar EC2 de forma controlada y verificar que los servicios recuperan los mismos volúmenes, datos y configuración privada.
- Ensayar respaldo/restauración independiente y medir importación, reportes y consultas QR antes de asignar capacidad al servidor.

Se considerará completada la adaptación cuando Docker pueda construir y arrancar el entorno local, ejecutar la suite aislada y generar la imagen final, y una EC2 pueda alojar aplicación, MySQL y respaldo con persistencia/recuperación verificadas. Las comprobaciones de dominio, certificados y EC2 se identificarán expresamente como pendientes si esos recursos aún no están disponibles.

## 10. Riesgos y recuperación

| Riesgo | Medida prevista |
| --- | --- |
| Diferencias MariaDB/MySQL o Windows/Linux. | Validar DDL, datos ficticios, restricciones y consultas en MySQL 8.4 Linux antes del despliegue. |
| Exposición de credenciales o datos institucionales al builder. | `.dockerignore`, copias explícitas y secretos montados en ejecución. |
| Pérdida de sesiones o contadores al actualizar. | Volúmenes privados, rutas estables y pruebas de recreación. |
| Pérdida de la validez de códigos QR existentes. | Conservar la clave privada original y verificar un token conocido durante la migración autorizada. |
| Colas offline que quedan en un origen anterior. | Mantener el dominio y resolver capturas pendientes antes de cambiar el origen. |
| Pruebas sobre datos reales. | MySQL, credenciales, red y proyecto Compose exclusivos de pruebas. |
| Saturación del servidor durante importaciones/reportes. | Medir memoria, procesos PHP y locks; ajustar límites con resultados. |
| Caída de la única EC2 o pérdida de EBS. | Respaldos recuperables, snapshots, protección de terminación y ensayo de recuperación; la arquitectura no ofrece alta disponibilidad. |

La reversión de una publicación recuperará la imagen anterior conservando la base y los volúmenes. No se ejecutarán migraciones en el arranque del contenedor. Si una futura versión exige cambios SQL, su compatibilidad con la versión anterior y su recuperación se revisarán por separado. Volver a una copia antigua después de recibir asistencias nuevas requiere conciliación.

Detener servicios conservará sus volúmenes. El borrado de volúmenes será una operación explícita sobre un entorno desechable identificado; no formará parte de los comandos habituales de arranque o actualización.

## 11. Flujo de ejecución

Preparar primero cada entorno con `node docker/setup.mjs --env development|test|production`, según las opciones de la guía. Los archivos Compose ya existen; el helper conserva los secretos al repetirse. Producción exige dominio, certificados y volúmenes externos previamente preparados.

```powershell
# Desarrollo local
docker compose --env-file .env.docker.local up -d --build

# Pruebas en un proyecto independiente
docker compose --env-file .env.docker.test.local -p sigae-tests --profile test run --build --rm test-runner
docker compose --env-file .env.docker.test.local -p sigae-tests --profile test down

# Detener el entorno local conservando datos
docker compose --env-file .env.docker.local down

# Validar la configuración de producción preparada, sin desplegar
docker compose --env-file .env.docker.prod.local -f compose.prod.yaml config --quiet
```

## 12. Límites de esta revisión

Se inspeccionaron código, manifiestos, configuración de ejemplo, esquema, migraciones, pruebas y el análisis de despliegue existente. Se verificaron las herramientas locales y la respuesta del motor Docker, y se consultó documentación oficial para las decisiones de configuración.

No se leyó el contenido de `backend/.env` ni se consultaron datos institucionales. Se construyeron imágenes y se ejecutaron `npm test`, la suite HTTP y comprobaciones de Apache con MySQL exclusivo de pruebas. También se validaron desarrollo Vite, HTTPS local con certificado temporal, recreación conservando datos/sesión y restauración de un dump ficticio. No se creó infraestructura AWS ni se migraron datos reales. Capacidad de EC2, certificados públicos, snapshots y custodia fuera del volumen operativo requieren validación en destino.

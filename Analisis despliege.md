# Despliegue definitivo de SIGAE: Amazon EC2 + Docker Compose

Fecha de actualización: 16 de noviembre de 2026.

Estado: Docker Compose implementado y validado localmente con datos ficticios. La creación de EC2 y el despliegue real siguen pendientes.

## 1. Decisión de arquitectura

**SIGAE se ejecutará íntegramente en una única instancia Amazon EC2 Linux mediante Docker Compose.** El frontend compilado, Apache y el backend PHP compartirán el servicio `app`; MySQL se ejecutará en el servicio `db` de la misma instancia. La base operativa será exclusivamente la del contenedor MySQL.

Los datos se conservarán en volúmenes Docker alojados en EBS cifrado. La persistencia se complementará con respaldos verificables y snapshots del almacenamiento; esos respaldos no son otra base operativa ni otro servidor de alojamiento.

Esta decisión reemplaza las propuestas anteriores de alojamiento. La computadora del colegio y XAMPP pueden ser el origen de una migración inicial, pero no serán necesarios para que funcione la aplicación publicada.

## 2. Tecnologías y funcionalidades conservadas

| Componente | Tecnología actual | Tratamiento en el despliegue |
| --- | --- | --- |
| Interfaz | JavaScript ES Modules, HashRouter, Vite y Tailwind en `frontend/`. | Compilar dentro de una etapa Docker y servir `frontend/dist/` desde Apache. |
| API | PHP MVC, controladores, modelos, servicios y PDO en `backend/`. | Mantener rutas y lógica; ejecutar PHP en `app`. |
| Datos | SQL relacional, InnoDB y `utf8mb4`. | MySQL 8.4 candidato, con ensayo previo del esquema y la migración. |
| Autenticación | Sesiones PHP, permisos por rol y CSRF. | Mantener controles y persistir sesiones en un volumen privado. |
| QR | Clave privada persistente, validación e idempotencia. | Conservar la clave existente al migrar y comprobar tokens conocidos. |
| Importaciones y reportes | ZIP, SimpleXML, iconv y generadores PHP de Excel/PDF. | Incluir extensiones; mantener límites y medir memoria/tiempos. |
| Asistencia offline | IndexedDB, Service Worker y recuperación en primer plano. | Mantener origen HTTPS y resolver colas antes de cambiar dominio. |

Cámara, audios y decodificación QR se ejecutan en el navegador. El contenedor no necesita cámara, GPU, Chromium ni LibreOffice. Node/npm se utilizarán para construcción, desarrollo y pruebas; en producción se servirán archivos estáticos.

`backend/bootstrap.php` ya puede leer un `.env` privado sin sobrescribir variables del proceso. Un secret privado de solo lectura se instala al arrancar en un tmpfs, con permisos root:www-data 0440, y el `.env` raíz del contenedor enlaza a esa copia en memoria. Así PHP puede leerlo aunque el archivo fuente sea 0600, sin escribir en el `.env` del equipo. PDO utiliza `DB_HOST=db` sin cambios en la conexión.

## 3. Diagrama de producción

```mermaid
flowchart TB
    U["Navegadores"] -->|HTTPS| CF["Cloudflare: jmr.yumito.fun"]
    CF <-->|"Túnel cifrado saliente"| TUN
    TUN -->|"http://app:80 en red Docker"| APP
    subgraph AWS["AWS: VPC y una subred pública"]
        subgraph EC2["Única EC2 Linux: Docker Engine + Compose"]
            subgraph WEB["Red Docker de entrada"]
                TUN["cloudflared en EC2"]
                APP["app: Apache + frontend compilado + PHP MVC"]
            end
            subgraph DATA["Red Docker interna de datos"]
                DB[("db: MySQL 8.4 candidato")]
                BACKUP["backup: cliente MySQL y programación de copias"]
            end
            APP -->|"db:3306, sin publicar puerto"| DB
            BACKUP -->|"Lectura consistente"| DB
            DB --> VDB[("Volumen sigae_mysql_data")]
            APP --> VS[("Volúmenes de sesiones y temporales")]
            BACKUP --> VB[("Volumen privado de respaldos")]
        end
        EBS["EBS cifrado y conservado al terminar EC2"] --- VDB
        EBS --- VS
        EBS --- VB
        EBS -.-> SNAP["Snapshots privados de recuperación"]
    end
```

`app` participa en las redes de entrada y datos. `db` participa solo en la red de datos, declarada `internal: true`, sin publicar `3306` en el host. `backup` es un servicio auxiliar de la misma EC2, sin puertos públicos. Apache sirve `/` y los recursos estáticos; `/api/*` se dirige al front controller PHP conservando el prefijo esperado por `Router.php`.

## 4. Servicios de Compose

| Servicio | Responsabilidad | Configuración operativa |
| --- | --- | --- |
| `app` | Frontend compilado y API PHP en Apache. | Acceso interno HTTP desde cloudflared; sin puertos publicados. |
| `cloudflared` | Túnel saliente gestionado por Cloudflare. | Expone `jmr.yumito.fun` mediante el túnel y un token privado. |
| `db` | Única base MySQL operativa. | Imagen oficial con revisión/digest fijados, volumen persistente y usuario de aplicación limitado. |
| `backup` | Dump lógico programado y manifiesto de recuperación. | Cliente compatible, credencial propia, bloqueo de ejecuciones y almacenamiento privado. Sin acceso al socket Docker. |

La imagen `app` se construirá por etapas: Node instalará con `npm ci`, compilará mediante `npm run build` y entregará únicamente el resultado al runtime PHP/Apache. Reunir frontend y backend reduce procesos y mantiene el mismo origen de cookies/API. [Construcciones Docker por etapas](https://docs.docker.com/build/building/multi-stage/).

Se utilizarán `restart: unless-stopped`, arranque de Docker con el sistema y un tiempo de parada que permita cerrar MySQL limpiamente. `depends_on` con `service_healthy` controlará la preparación inicial. Un healthcheck no reinicia por sí solo un contenedor no saludable: ese estado debe investigarse. [Arranque de Compose](https://docs.docker.com/compose/how-tos/startup-order/).

Desarrollo y pruebas tendrán archivos Compose, credenciales, redes y volúmenes separados. La suite nunca se ejecutará contra producción.

## 5. Instancia y capacidad

| Recurso | Propuesta inicial |
| --- | --- |
| Sistema | Linux mantenido, Docker Engine y plugin Compose; PHP/MySQL dentro de contenedores. |
| EC2 para ensayo económico | `t3.small`, 2 vCPU y 2 GiB RAM, con concurrencia limitada y medición antes del uso real. |
| Margen de memoria | Si aplicación, MySQL, backups y sistema no caben con holgura, aumentar la misma EC2 a 4 GiB. |
| Disco | 40 GiB gp3 cifrados inicialmente, incluyendo SO, imágenes, base, sesiones, logs y espacio para respaldos. Ajustar al inventario real. |
| Conservación del disco | Verificar `DeleteOnTermination=false` en el EBS que guarda los volúmenes; habilitar protección de terminación. |
| Entrada pública | `jmr.yumito.fun` por Cloudflare Tunnel. Se presupuesta una IPv4 para administración; su necesidad real depende de la conectividad disponible. |

Las clases son candidatas, no capacidad certificada. Una micro de 1 GiB no es la referencia recomendada para compartir MySQL y PHP. Características: [EC2 T3](https://aws.amazon.com/ec2/instance-types/t3/).

Ajustar buffer pool/conexiones MySQL, procesos Apache/PHP, OPcache, memoria por solicitud y límites de contenedores. Dejar margen para sistema y backup: `mem_limit` es un techo, no una reserva ni garantía de rendimiento. Construir imágenes fuera de la EC2 operativa y cargarlas como artefactos versionados; no compilar ni ejecutar pruebas de base durante la jornada.

Medir RAM, OOM, CPU/créditos de ráfaga, conexiones, locks, disco y latencias de QR/reportes. Una swap pequeña puede amortiguar picos, pero no sustituye RAM. Vigilar los posibles cargos de CPU excedente de instancias burstable.

## 6. Persistencia: contenedor, volumen y EBS

| Volumen de producción | Montaje | Datos conservados |
| --- | --- | --- |
| `sigae_mysql_data` | `/var/lib/mysql` en `db`. | Tablas, índices, transacciones y datos operativos. |
| `sigae_php_sessions` | `backend/storage/sessions` en `app`. | Sesiones y estado de estación QR, sujetos a la política actual de autenticación. |
| `sigae_php_tmp` | Ruta configurada como `sys_temp_dir` en `app`. | Contadores de login y temporales con limpieza controlada. |
| `sigae_backups` | Directorio privado en `backup`. | Dumps finalizados, manifiestos y estado del último respaldo. |

Los volúmenes de producción tendrán nombres explícitos y ciclo de vida externo a Compose mediante `external: true`. Se aprovisionarán al instalar y Compose fallará si falta uno: una actualización no debe crear silenciosamente una base vacía. Su almacenamiento físico residirá en el EBS cifrado inventariado. [Volúmenes externos](https://docs.docker.com/reference/compose-file/volumes/#external).

Recrear contenedores, actualizar imágenes o parar servicios conservará esos volúmenes. Mantener nombres y versión compatible del motor al reutilizarlos. No usar archivos físicos de XAMPP, volúmenes anónimos o `tmpfs` para MySQL, ni compartir el datadir con otra instancia MySQL.

Los volúmenes no protegen contra corrupción, borrado manual o pérdida de EBS. `DeleteOnTermination=false` permite conservar el disco al terminar EC2; ese disco sigue facturando. [Conservación de EBS](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/preserving-volumes-on-termination.html).

Quedan fuera de la operación habitual `down -v`, `docker volume prune` y la eliminación del directorio Docker. Al reinstalar, localizar y recuperar los datos existentes antes de arrancar MySQL. No reinicializar porque la aplicación no logre conectarse.

## 7. Seguridad y configuración

| Ámbito | Configuración requerida |
| --- | --- |
| Security Group | Sin puertos web ni MySQL entrantes; SSH solo desde IP administrativa. Permitir salida TCP/UDP 7844 para el túnel. |
| MySQL | Sin `ports:` en Compose, sin regla 3306 pública y conectado solo a la red Docker interna. |
| Credenciales | Usuario web limitado a su base, sin root ni permisos para crear bases de pruebas. Usuario de migración separado. |
| Archivos | Publicar solo frontend compilado y entrada de API; bloquear `.env`, `.git`, SQL, tests, sesiones y respaldos. |
| Contenedores | Sin modo privilegiado, red del host ni socket Docker montado. Escritura limitada a rutas expresamente necesarias. |
| HTTPS | Certificado válido, renovación comprobada y `SESSION_SECURE=true`; conservar HttpOnly, SameSite y CSRF. |
| Disco y administración | EBS cifrado, permisos mínimos y acceso restringido a Docker, equivalente a administrar el host. |

La publicación web utiliza únicamente el túnel saliente. Revisar la conectividad de cloudflared y las reglas reales del Security Group y firewall desde fuera de EC2.

Backend: `DB_HOST=db`, `DB_PORT=3306`, nombre/usuario propios de producción, contraseña privada y `QR_TOKEN_KEY` persistente. Conservar PHP `America/Lima`, conexión SQL `-05:00` y `VITE_API_URL=/api`. SQL permanecerá en el bridge interno del mismo host.

El archivo privado del backend llega mediante un secret de solo lectura y se prepara en tmpfs para el lector `.env` existente. MySQL recibe contraseñas por archivos privados, preparados en tmpfs con permisos de su usuario. Los secrets de Compose son archivos montados, no una bóveda cifrada: proteger sus fuentes y su recuperación. [Secrets de Compose](https://docs.docker.com/compose/how-tos/use-secrets/).

Cloudflare termina HTTPS público para `jmr.yumito.fun`; `cloudflared` conecta por un túnel saliente y transmite a `app:80` por la red Docker. La ruta del dominio y el token se gestionan en Cloudflare; no se requiere publicar puertos web en EC2.

## 8. Respaldos y recuperación

**Persistencia no equivale a respaldo.** Se propone un dump diario fuera del ingreso escolar y antes de migraciones, mediante `backup`, con siete copias diarias y cuatro semanales. La pérdida máxima objetivo será de 24 horas, pendiente de aceptación institucional; el tiempo de recuperación se medirá en un ensayo.

Usar cliente compatible, streaming y snapshot consistente para InnoDB, sin DDL simultáneo. Inventariar objetos, generadas, índices, relaciones y tratamiento horario. Comprobar código de salida, tamaño, manifiesto y hash; finalizar el archivo mediante renombrado solo tras éxito. No copiar en caliente `/var/lib/mysql` con `tar` como si fuera un respaldo consistente. [mysqldump](https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html).

Una copia solo en `sigae_backups` puede perderse junto al disco. Conservar snapshots privados del EBS que contiene dumps finalizados y una copia cifrada de recuperación bajo custodia institucional fuera del volumen operativo. Sincronizar los archivos a disco y coordinar las escrituras antes de capturar el snapshot; para el disco raíz, programar la parada limpia de EC2 recomendada por AWS fuera de la jornada. Esperar la finalización del snapshot antes de darlo por recuperable. No presentar un snapshot de archivos MySQL activos como un backup lógico consistente; un respaldo físico necesita coordinación con MySQL. [Snapshots EBS](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-creating-snapshot.html).

La recuperación incluirá configuración y la misma clave QR protegidas, con custodia independiente de las claves de cifrado. No restaurar sesiones antiguas por defecto ni publicar respaldos por HTTP. Purgar solo copias propias después de confirmar una nueva válida; controlar disco y fallos.

Ensayar restauración en contenedores/volúmenes aislados: cargar una base vacía y comparar esquema, conteos, relaciones, hashes de contraseñas, fechas y recuperación QR. En producción, conservar el estado previo y conciliar asistencias posteriores a la copia. Si EC2 debe reemplazarse por fallo, su sustituta ejecutará el mismo Compose y será el único servidor operativo.

## 9. Compatibilidad antes de migrar

El análisis anterior registró MariaDB 10.4.32 y 22 tablas locales; no se repitió una consulta institucional en esta actualización. MySQL 8.4 Linux es el motor objetivo a ensayar: una imagen disponible no certifica el esquema ni la migración.

| Elemento | Validación requerida |
| --- | --- |
| Esquema nuevo | Importar `database/sigae_db_actualizada.sql` en una base vacía independiente y comprobar sus 22 tablas. |
| Instalación existente | Comparar esquema efectivo y migraciones aplicadas. No ejecutar el SQL nuevo sobre tablas restauradas. |
| `matriculas.abierta` | Conservar generada, varias vinculaciones cerradas y una abierta por estudiante/año; no insertar valores explícitos en generadas. |
| `tutorias.vigente` | El análisis previo observó una diferencia en otra instalación; revisar la copia real sin recalcular silenciosamente el historial. |
| CHECK temporal | Ensayar `fecha_fin >= DATE(fecha_matricula)` con DDL exacto y zona horaria; no retirar la restricción para esconder fallos. |
| FKs e índices | Verificar tipos, orden, claves compuestas y unicidad; comprobar huérfanos al restaurar. |
| Colaciones y nombres | Mantener `utf8mb4_unicode_ci`, `ascii_bin` y casing exacto en Linux. |
| SQL_MODE y consultas | Probar agrupación, nulos, fechas, reportes, transacciones, locks y detección de esquema. |
| Autenticación SQL | Verificar PDO/mysqlnd mantenido con el motor, sin reactivar plugins antiguos por defecto. |
| Horas y precisión | Distinguir TIMESTAMP, DATETIME y DATETIME(3); conservar último acceso UTC y presentación en Lima. No desplazar masivamente cinco horas. |
| Identidad y QR | Preservar IDs, AUTO_INCREMENT, hashes, operaciones idempotentes y clave privada. |

Las migraciones serán acciones explícitas, ensayadas y versionadas, nunca tareas automáticas de cada arranque. Una incompatibilidad requiere corrección específica con evidencia y regresión, conservando integridad histórica.

## 10. Preparación y despliegue previstos

1. Fijar versiones/digests y construir para la CPU elegida. Ejecutar la suite actual en MySQL aislado, pruebas HTTP y comprobaciones de Apache.
2. Preparar EC2 Linux, Security Group, dominio y EBS cifrado con la persistencia indicada. Verificar presupuesto, acceso administrativo y protección de terminación.
3. Instalar Docker Engine y Compose desde fuentes oficiales; habilitar Docker al arrancar. PHP y MySQL serán servicios de contenedores.
4. Transferir la imagen `app` versionada y los archivos operativos revisados. Crear volúmenes externos y preparar configuración y token sin imprimir secretos.
5. Validar Compose con `config --quiet`; arrancar `db` y verificar conexión autenticada y esquema. En instalación nueva, cargar solo el esquema completo; en migración, restaurar la copia ensayada en volumen vacío y aplicar solo cambios pendientes.
6. Para el corte, detener escrituras del origen, resolver colas y generar/comprobar el respaldo final. Evitar dos bases aceptando asistencias reales.
7. Arrancar `app`; comprobar HTTPS, assets, `/api`, sesiones, roles, CSRF, reportes, importación y QR. No usar datos reales como fixtures.
8. Activar `backup`, comprobar copia y recuperación aislada. Verificar puertos externos y ausencia de secretos en HTTP/imágenes.
9. Medir consumo y reiniciar EC2 de forma controlada: los servicios deben recuperar volúmenes y datos. Verificar funcionamiento con XAMPP y el equipo de origen apagados.
10. Registrar versión, respaldo, consumo y procedimientos de actualización/recuperación. Cambiar la versión MySQL requiere ensayo y respaldo propios.

La [guía operativa](docs/despliegue/guia_ec2_docker.md) contiene los comandos implementados; el [plan Docker](docs/despliegue/plan-docker.md) describe los artefactos y criterios de aceptación. La publicación real requiere preparar EC2, dominio, túnel, volúmenes y custodia de respaldos.

## 11. Costos de referencia y ahorro

Estimación orientativa Linux On-Demand para `us-east-1`, 730 horas, un EBS gp3 de 40 GiB y una IPv4, sin promociones/créditos. Las referencias públicas no constituyen una cotización de la cuenta.

| Concepto | Supuesto | Estimación mensual USD |
| --- | --- | ---: |
| EC2 `t3.small` | 730 × 0.0209/h. | 15.26 |
| EBS gp3 total | 40 × 0.08/GB-mes, sin rendimiento adicional. | 3.20 |
| Una IPv4 pública | 730 × 0.005/h. | 3.65 |
| **Subtotal del ensayo económico** | Aplicación y MySQL en la misma EC2. | **22.11** |
| **Subtotal si se necesitan 4 GiB (`t3.medium`)** | Cómputo 730 × 0.0418/h; mismo disco e IPv4. | **37.36** |

La [tabla oficial EC2 T3](https://aws.amazon.com/ec2/instance-types/t3/), consultada el 16 de noviembre de 2026, muestra los valores de cómputo Linux/Unix usados para Virginia del Norte. El disco usa el supuesto de 0.08 del [ejemplo oficial gp3](https://aws.amazon.com/ebs/pricing/); confirmar tarifa regional al contratar. La IPv4 se contrasta con [precios VPC](https://aws.amazon.com/vpc/pricing/).

**El total será el subtotal más snapshots, transferencia facturable, dominio/DNS, respaldos adicionales, posibles créditos CPU excedentes, impuestos y otros consumos habilitados.** Los snapshots previstos tienen costo según bloques almacenados/retención; no se presumen gratuitos. No se verificó elegibilidad gratuita ni créditos de la cuenta.

Mantener una EC2, un Apache, MySQL local, gp3 base, logs rotados y retención acotada. No se requieren balanceador, NAT Gateway ni orquestación adicional. Construir fuera evita ampliar EC2 solo para compilar. Medir antes de contratar compromisos; las alertas de gasto no son un límite duro.

En demostraciones puede detenerse EC2 fuera del uso autorizado; EBS, snapshots y una Elastic IP retenida seguirán facturando. No programar apagados durante registro/sincronización escolar: QR tiene ventana limitada y el modo offline no sustituye disponibilidad. [Parada y arranque de EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/Stop_Start.html).

## 12. Actualizaciones y disponibilidad

Publicar imágenes identificables e inmutables, respaldar y recrear servicios conservando volúmenes externos. Una actualización normal no elimina ni reinicializa MySQL. Mantener la imagen anterior; revertir la aplicación exige compatibilidad con el esquema, y restaurar una base antigua después de nuevas escrituras requiere conciliación.

La EC2 concentra web y datos: una avería o reinicio interrumpe todo el sistema. Esta solución no ofrece alta disponibilidad. `restart` recupera procesos, no fallos de disco, pérdida de instancia o errores lógicos. La aceptación requiere respaldo restaurable, recuperación medida y mantenimiento fuera del ingreso escolar.

## 13. Alcance de esta actualización

Se implementaron `Dockerfile`, Compose de desarrollo/producción/pruebas, inicialización SQL, secretos privados, HTTPS y respaldos. Se validaron esquema de 22 tablas, suite PHP/Node, HTTP y Apache con MySQL 8.4.13, además de HTTPS local, recreación de contenedores y recuperación de un dump ficticio. La prueba de continuidad ahora selecciona su grado explícitamente, sin asumir IDs del motor; la respuesta CSRF 419 incluye la frase de estado necesaria para Apache, conservando la validación.

No se accedió a AWS ni se modificaron la base institucional o su `.env`. No hubo cambios de esquema o reglas de negocio. La capacidad real de EC2, conexión del túnel y HTTPS público en el dominio, snapshots EBS y recuperación de datos institucionales deben validarse al publicar; un certificado autofirmado local no certifica esos pasos.

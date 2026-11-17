# 5. Copias de seguridad en EC2 + Docker

Estado: servicio Docker implementado y probado con datos ficticios el 16 de noviembre de 2026. La custodia cifrada fuera del volumen operativo, los snapshots EBS y la recuperación institucional requieren configuración y verificación al publicar.

## Funcionamiento implementado

`backup` forma parte de `compose.prod.yaml` y usa la misma imagen MySQL fijada por digest, ejecutando solamente el cliente y su programador. Conecta a `db:3306` por la red interna, con cuenta SQL propia de respaldo, sin puertos públicos ni socket Docker. Los archivos se guardan en el volumen externo `sigae_backups`.

El script `docker/backup/backup.sh` usa dump consistente para InnoDB y lectura en streaming, incluyendo estructura, datos, vistas, triggers, rutinas y eventos según los objetos existentes. No se ejecutará DDL durante el dump. Comprime mediante gzip y finaliza el archivo solo tras comprobar salida y formato; genera checksum y manifiesto sin credenciales ni listados personales.

El horario predeterminado es 23:00 de America/Lima, configurable con `SIGAE_BACKUP_HOUR`. Hay bloqueo de concurrencia y estado persistente del último éxito. Conserva siete días de copias diarias y cuatro semanas de copias dominicales, con sus manifiestos/checksums. La purga solo actúa sobre archivos del propio servicio y base, después de una copia nueva válida. Un fallo SQL devuelve error y conserva las copias finalizadas.

Primera ejecución manual y comprobación:

```bash
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml run --rm --no-deps backup once
```

El nombre del archivo aparece al terminar. El servicio diario y sus logs deben supervisarse; no se implementó un botón de respaldo/restauración web ni envío de notificaciones externas.

## Qué protege cada mecanismo

| Mecanismo | Protección y límite |
| --- | --- |
| Volumen `sigae_mysql_data` | Conserva datos al recrear contenedores; no es una copia de seguridad. |
| EBS cifrado conservado | Evita perder el disco por terminar EC2 si `DeleteOnTermination=false`; no protege contra borrado lógico. |
| Dump en `sigae_backups` | Permite restauración lógica; se puede perder junto al mismo EBS. |
| Snapshot privado | Recupera almacenamiento fuera del volumen activo; debe completarse y capturarse con escrituras coordinadas. |
| Copia cifrada bajo custodia institucional | Permite recuperar sin el volumen operativo; requiere proteger claves y comprobar acceso. No aloja la base activa. |

El dump contiene la base, no la configuración del backend ni la clave QR. Estas deben conservarse por separado, cifradas y con custodia de recuperación. Gzip no cifra archivos; no exportar datos o secretos sin protección ni publicar respaldos por HTTP. El código y las imágenes se recuperarán desde versiones identificadas; no hace falta respaldar dependencias reconstruibles o sesiones antiguas.

No copiar en caliente `/var/lib/mysql` como supuesto respaldo consistente. Sincronizar dumps/manifiestos y coordinar escrituras para snapshots. Si EBS es raíz, programar la parada limpia de EC2 recomendada para capturarlo fuera de jornada; esperar finalización y comprobar acceso. Estas operaciones AWS y la exportación cifrada quedan fuera del servicio SQL y no otorgan permisos AWS al proceso PHP.

## Recuperación y aceptación

La [guía EC2 + Docker](../despliegue/guia_ec2_docker.md) incluye los comandos de restauración con `/opt/sigae/admin-client.sh`, que lee la credencial root local dentro de `db`. Usar una base nueva de recuperación y un dump privado verificado; nunca reemplazar automáticamente la base operativa ni usarla como fixture.

Comparar tablas, generadas, CHECK, índices, FKs, conteos, vínculos e historial. Revisar hashes de contraseñas, fechas, reportes y recuperación de QR con la misma clave. Mantener America/Lima y el tratamiento diferenciado de TIMESTAMP/DATETIME; no convertir horas dos veces.

La recuperación de producción exige mantenimiento, respaldo del estado actual y conciliación de asistencias posteriores a la copia elegida. No restaurar sesiones antiguas por defecto. Medir tiempo de recuperación y aceptar institucionalmente el objetivo de pérdida máxima de 24 horas, también para la copia fuera del volumen operativo.

Verificado en un proyecto Docker desechable: dump con usuario restringido, rechazo de una base no autorizada con salida de fallo y restauración en otra base con 22 tablas, 11 grados y un registro ficticio de control. No se generaron respaldos institucionales, no se accedió a AWS y no se verificó la programación durante una jornada completa o la renovación semanal por paso real del tiempo.

Pendientes de operación: horario/retención definitivos, supervisión de fallos y disco, custodia cifrada, permisos y programación de snapshots, ensayo con una copia autorizada real y recuperación medida en EC2.

Referencias: [análisis de arquitectura](../../Analisis%20despliege.md), [mysqldump](https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html), [snapshots EBS](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-creating-snapshot.html) y [volúmenes Docker](https://docs.docker.com/engine/storage/volumes/).

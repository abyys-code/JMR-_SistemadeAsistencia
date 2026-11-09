# 5. Copias de seguridad

Estado: Pendiente. Solo documentada por indicación del usuario; plan condicionado al hosting y destino, no implementado.

## Objetivo y situación actual
Respaldar semanalmente fuera del servidor principal y verificar restauración. Se encontraron archivos de respaldo puntuales en scripts de migración y referencias a ZIP de mantenimiento; no equivalen a respaldo automático externo. No se encontró un módulo de backups, planificador semanal ni conexión Drive configurada en código.

El repositorio usa PHP >=8.1 y PDO/MySQL; ZIP y zlib figuran en composer. No se debe inferir que el hosting ofrece cron, shell, mysqldump, cURL/OpenSSL, cuota suficiente o conexiones salientes solo porque el equipo local las tenga. No se dispone en esta revisión de acceso al panel ni especificaciones del hosting.

## Alcance y archivos
Respaldar la base completa real (estructura, datos y objetos existentes), no solo el SQL de instalación. Incluir `personas`, cuentas/roles, matrículas, asistencia, justificaciones, tutorías, secciones por periodo, QR y operaciones QR. Inventariar tablas mediante MySQL antes de cada respaldo, sin fijar un número que excluya tablas futuras.

Preservar configuración privada y especialmente `QR_TOKEN_KEY`: sin la misma clave puede fallar la recuperación de QR existentes. Incluir archivos institucionales y archivos subidos persistentes si existen; verificar rutas reales antes de definir exclusiones. Código versionado puede recuperarse del commit y artefacto de despliegue identificados, sin copiar node_modules, vendor reconstruible, dist repetido, sesiones, cachés, temporales ni logs ilimitados. Nunca publicar `.env` ni incluirlo en un ZIP descargable sin protección.

Revisados: `backend/composer.json`, `backend/public/.htaccess`, scripts de migración/inicialización QR y documentación de despliegue. A implementar tras aprobar: script CLI `backend/scripts/backup.php`, servicio de respaldo/transporte y pruebas aisladas; ruta/controlador administrativos solo si se aprueba el disparo manual. Directorio temporal privado fuera del document root, logs privados y configuración de cron en hosting. No se han creado estos archivos funcionales.

## Alternativas
| Alternativa | Seguridad, coste y mantenimiento |
|---|---|
| Respaldo externo administrado por el hosting | Primera opción si ofrece copia fuera del servidor, retención, restauración comprobable y descarga independiente. Menor código y carga de mantenimiento. Confirmar precio, ubicación y acceso si se pierde la cuenta del hosting; una copia en el mismo disco no cumple. |
| Google Drive institucional por OAuth | Adecuado si ya existe cuenta con capacidad. Requiere consentimiento, renovación/revocación de tokens, cuota y carpeta privada. Subida reanudable para fallos, no cargar el archivo entero en RAM. No asumir que es gratuito ilimitado ni que una cuenta de servicio dispone de cuota propia. |
| Destino SFTP institucional disponible | Sencillo si hosting y destino permiten transporte seguro con clave y verificación del servidor. Puede necesitar soporte/extensión que no está declarado en el proyecto; comprobar antes de elegir. Requiere segundo destino independiente. |
| Almacenamiento de objetos | Puede ser económico, pero implica otra cuenta, credenciales, límites y facturación. No añadir AWS u otro proveedor por defecto. Solo si las opciones existentes no cubren el requisito. |

Recomendación condicional: evaluar primero el backup externo nativo del hosting; si no cumple y la institución dispone de Drive, cron y HTTPS saliente, usar un script semanal CLI con Drive institucional, sin SDK pesado. No se selecciona destino definitivo sin esos datos. Enviar SQL por correo o conservar todas las copias solo en el hosting no es la solución recomendada.

## Plan de implementación
1. Confirmar versión MySQL/MariaDB, motores, tamaño, privilegios, cron/PHP CLI, binarios permitidos, memoria/tiempo, espacio temporal, extensiones, conexiones externas y ubicación pública real. Registrar capacidades sin exponer credenciales.
2. Preferir dump lógico con cliente compatible y lectura en streaming; InnoDB admite snapshot consistente con `--single-transaction` y `--quick`. Revisar privilegios, tablas no transaccionales, vistas, triggers, rutinas y eventos existentes. No ejecutar migraciones/DDL durante el dump. Si no existe cliente disponible, evaluar exportación del proveedor antes de escribir un exportador PDO genérico que podría omitir objetos o consistencia.
3. Ejecutar una vez por semana fuera de horas de mayor uso, con zona America/Lima, horario pendiente de confirmar y frecuencia configurable. Bloqueo de ejecución para evitar dos copias simultáneas; no demonio permanente.
4. Crear archivo temporal privado, comprimir por streaming y proteger mediante cifrado autenticado si el respaldo incluye datos/secretos fuera del servidor. Elegir mecanismo disponible en hosting y aprobar dónde se custodia la clave de recuperación; no guardar la única clave junto al mismo archivo. No inventar criptografía ni asumir una extensión instalada.
5. Nombrar por fecha/hora y zona, por ejemplo `sigae-2026-11-07T230000-0500`. Añadir manifiesto de versión, objetos, tamaño y hash del archivo cifrado; metadatos sin listados personales públicos. Un hash confirma transporte, no demuestra restaurabilidad.
6. Subir al destino externo con credenciales de mínimo alcance, sin permisos públicos y sin tokens en logs. Registrar iniciado/pendiente, completado o fallido. «Completado» solo tras confirmar transferencia y comprobaciones del archivo remoto.
7. Propuesta de retención para aprobar: cuatro copias semanales exitosas y tres mensuales exitosas, sin duplicar archivos que cumplan ambas categorías. Purgar solo identificadores del conjunto propio y después de confirmar una copia nueva; nunca borrar la última válida por fallo de ejecución. Limpiar temporales confirmados y mantener un límite para fallidos sin llenar el hosting.
8. Disparo manual opcional: POST solo ADMINISTRADOR con CSRF y límite de frecuencia, registra solicitud privada que procesa el cron. Evitar un dump largo dentro de una petición web. No ofrecer enlace público al archivo ni endpoint de restauración web. Si no hay cron, revisar viabilidad antes de prometer esta función.
9. Ejecutar restauración aislada, documentar resultados y cerrar únicamente tras pruebas.

## Restauración propuesta
Elegir una copia exitosa, descargar y comprobar tamaño/hash, descifrar en un entorno privado y verificar autenticidad. Usar una base vacía aislada cuyo nombre/destino se valide explícitamente; no apuntar al DSN institucional. Importar con cliente compatible, sin activar eventos que ejecuten tareas externas. Ajustar definers y privilegios de forma controlada si la versión destino lo exige, documentando diferencias.

Comparar esquema, tablas y objetos, conteos de origen capturados consistentemente, claves foráneas/huérfanos y registros representativos. Verificar roles, matrícula por año, estados de asistencia, justificaciones y recuperación de QR con la clave correcta. Desactivar envíos externos en pruebas. Los hashes de tablas o muestras deben tratarse como evidencia complementaria, no sustituto de revisar relaciones. No restaurar sesiones antiguas ni tokens de respaldo sobre un entorno público.

Restauración de producción: requiere aprobación y plan de mantenimiento, copia previa del estado actual y posibilidad de volver atrás; no es una acción incluida en esta fase de análisis.

## Impacto y límites
Sin decisión de migración ni dependencia todavía. Preferir log/manifest privados a crear tablas solo por comodidad; una cola manual persistente o auditoría adicional debe justificarse antes de cambiar esquema. Un dump consume IO, espacio temporal y tiempo; streaming reduce RAM pero no elimina esos costes. Una frecuencia semanal puede perder hasta aproximadamente una semana de cambios: confirmar que la institución acepta ese riesgo.

## Seguridad de Drive y referencias consultadas
OAuth institucional con alcance mínimo viable y carpeta privada; tokens guardados fuera del directorio público. Tokens pueden expirar/revocarse: fallos visibles, sin declarar éxito ni desactivar validación TLS. Google advierte que tokens de aplicaciones externas en modo Testing pueden caducar a los siete días en determinados alcances; no desplegar un respaldo semanal suponiendo renovación ilimitada.

- [Google: subidas de Drive, incluidas reanudables](https://developers.google.com/workspace/drive/api/guides/manage-uploads).
- [Google: OAuth y límites de refresh tokens](https://developers.google.com/identity/protocols/oauth2).
- [MySQL: mysqldump, privilegios y snapshot consistente](https://dev.mysql.com/doc/refman/8.0/en/mysqldump.html). Las opciones se ajustarán a la versión MySQL/MariaDB real.

## Pruebas y aceptación previstas
Respaldo programado/manual, exclusión concurrente, fallo de red/token/cuota/disco, retención sin eliminar última copia válida, integridad de descarga y restauración aislada completa. Verificar que un usuario no administrador no dispara copias y que no se descargan por URL pública. Verificar carga con tamaño representativo del sistema.

## Dudas para aprobación
Proveedor/plan y capacidades del hosting; destino institucional y cuota; horario semanal; retención propuesta y pérdida tolerable de hasta una semana; custodio de clave; necesidad de disparo manual. No solicitar credenciales en Markdown.

## Avances y resultados
Solo análisis/documentación. No se ejecutaron backups reales ni pruebas de restauración, no se conectó ninguna cuenta externa ni se configuró cron. El resultado automático y probado permanece pendiente de implementación autorizada y capacidades verificadas.

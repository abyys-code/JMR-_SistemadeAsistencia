# Auditoría Debian/Apache y aplicación al despliegue EC2 + Docker

Fecha: 9 de noviembre de 2026. Rama: mejoras-noviembre. Veredicto: **no certificar el build actual como 100 % listo para producción**. No se encontraron fallos de case-sensitivity en las referencias verificables; quedan decisiones bloqueantes de publicación/API y pruebas reales de Apache.

## Evidencia automatizada
- `python tools/audit-debian.py`: 264 archivos físicos inventariados, 237 referencias literales revisadas: 221 exactas, cero discrepancias de caso, cero ausencias de producción. Las restantes son dos referencias opcionales a vendor/autoload.php y catorce fixtures temporales de pruebas, no recursos de la aplicación.
- 34 clases PHP coinciden exactamente con namespace y PSR-4; 200 referencias de clases verificadas sin discrepancias. Carga real de las 34 clases mediante el autoload de bootstrap correcta, sin crear instancias ni consultar MySQL.
- 19 expresiones PHP dinámicas señaladas para revisión manual. En producción: .env junto a bootstrap; autoload App\\ → app/; php://input; almacenamiento de sesiones en backend/storage/sessions; limitador en sys_get_temp_dir; init-qr-key y copias de migración. No se detectaron rutas de Windows en los accesos de archivos de la aplicación. Fixtures/uploads/rutas construidas dinámicamente no pueden garantizarse solo con regex.
- Sintaxis: 71 PHP y 50 JS, sin errores. `npm run build` y `npm test`: correctos; test creó una base sigae_test_updates_ aislada y verificó conteos institucionales intactos. Base retirada al finalizar.
- Entorno disponible: Windows, PHP 8.2.12; extensiones pdo, pdo_mysql, mbstring, zip, SimpleXML, zlib, iconv presentes. No hay Apache, Docker o distribución WSL instalada. **No se ejecutaron Apache configtest ni pruebas reales sobre Debian/ext4.**
- Evidencia detallada: rutas.json, sintaxis.json y resultados.txt. El escáner compara cadenas exactas contra el inventario real, sin usar la tolerancia de Windows para decidir coincidencias. Excluye .git, dependencias externas y temporales; analiza referencias literales, no pretende evaluar todo código dinámico.

## 1. Case-sensitivity y archivos estáticos
Ninguna referencia exige renombrado para funcionar en Linux. No hay colisiones detectadas ni extensiones de imagen en mayúsculas. Hay cuatro archivos fuente/documentales con mayúsculas:

| Archivo | Situación |
|---|---|
| docs/img-logos/Captura de pantalla (241).png | Captura documental antigua; no es el logo usado por el build |
| frontend/src/assets/fonts/Carlito-Regular.ttf | Importado exactamente con ese caso |
| frontend/src/assets/fonts/Carlito-Bold.ttf | Importado exactamente con ese caso |
| frontend/src/assets/fonts/OFL-Carlito.txt | Licencia; no es una ruta de carga del navegador |

Los doce nombres con mayúsculas dentro de dist son generados por Vite y sus hashes. **No convertirlos a minúsculas ni renombrar clases PHP**: se romperían referencias o el autoload. Linux permite mayúsculas; exige que coincidan exactamente.

Si se desea normalizar esos cuatro recursos por convención, se adjunta renombrados-opcionales.sh, con movimientos y actualización de sus referencias conocidas. No se ejecutó y no es necesario para resolver un error. Ejecutarlo solo sobre un checkout revisado y volver a compilar/probar. No modificar el archivo original oficial del escudo.

## 2. Hallazgos bloqueantes o condicionantes de despliegue
### API y prefijo de PHP no coordinados
El build auditado contiene `/api` como base predeterminada (api.js y la plantilla de entorno, actualmente unificada en `.env.example` de la raíz). Publicar solo bajo `/sigae/` no cambia esa URL automáticamente. El VirtualHost Docker actual publica `/api` en la raíz del dominio. Un montaje diferente exigiría coordinar el frontend y el front controller; esta tabla conserva los resultados históricos de la auditoría.

Prueba aislada contra Router.php real, sin sesión ni base:

| SCRIPT_NAME | REQUEST_URI | Resultado para ruta registrada /api/auth/csrf |
|---|---|---|
| /index.php | /api/auth/csrf | Coincide |
| /sigae/index.php | /sigae/api/auth/csrf | Coincide |
| /sigae/api/index.php | /sigae/api/auth/csrf | **404** |
| /api/index.php | /api/auth/csrf | **404** |

Router::dispatch elimina dirname(SCRIPT_NAME). Montar backend/public simplemente como /sigae/api/ puede eliminar también /api, que sí forma parte de las rutas registradas. Agregar RewriteBase no corrige por sí solo este problema. Elegir un montaje compatible o aprobar un ajuste mínimo del normalizador del router; no se modificó código funcional durante esta auditoría.

### Aplicación de los hallazgos al despliegue definitivo

La auditoría original estudió un montaje en /sigae/. Sus ejemplos se conservan como evidencia histórica y no son la configuración de publicación actual. El destino definitivo sirve la raíz del dominio y `/api` desde Apache en el contenedor `app`, con MySQL en `db` dentro de la misma EC2.

HashRouter no necesita fallback de rutas de página para recargar un fragmento `#/...`. Sí debe verificarse el front controller de API: el Alias o la reescritura elegida debe conservar el prefijo `/api` esperado por `Router.php`. Las pruebas de SCRIPT_NAME de la tabla anterior siguen siendo relevantes; no copiar el ejemplo de subcarpeta sin adaptar y probar el VirtualHost del contenedor.

La instalación nueva utiliza `database/sigae_db_actualizada.sql` en una base vacía del contenedor. Las migraciones de una base existente requieren respaldo y ensayo por separado; no repetir todo el directorio en cada arranque.

## 3. Publicación mediante Docker en EC2

Seguir la [guía EC2 + Docker](../guia_ec2_docker.md) y el [plan de implementación](../plan-docker.md). Sus artefactos aún están por crear. La imagen final incluirá frontend compilado y backend; el host EC2 ejecutará Docker/Compose y los servicios web/SQL funcionarán en contenedores.

La configuración Apache se incorporará a la imagen `app`, con DocumentRoot limitado a los recursos públicos y entrada de PHP controlada. No instalar ni recargar un Apache nativo en EC2 como parte de este diseño. El archivo `sigae.htaccess.example` de esta carpeta es un artefacto de la auditoría anterior, no un paso de instalación vigente.

Después de implementar los archivos Docker, comprobar dentro de la imagen:

```bash
# Configuración privada preparada; no imprime secretos.
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml config --quiet
docker compose --env-file .env.docker.prod.local -p sigae -f compose.prod.yaml run --rm --no-deps app apache2ctl configtest
```

La comprobación no certifica conexión SQL ni funcionamiento HTTP. MySQL debe estar en la red Docker interna sin publicar 3306, con su volumen externo en EBS cifrado; sesiones/temporales y respaldos tendrán almacenamiento privado persistente.

## 4. Branding, favicon y recursos

Vite copiará `frontend/public/branding` al compilado; la imagen debe incluir `dist/branding`, los assets y el worker generado. Mantener los nombres y referencias con su caso exacto. No convertir hashes de Vite ni clases PHP a minúsculas.

La publicación definitiva será en la raíz del dominio con `VITE_API_URL=/api`, conservando HashRouter y base relativa. Comprobar recarga, favicon, audios y recursos offline en la imagen final; los resultados locales de la auditoría no demuestran esa publicación.

## 5. Permisos y persistencia

Copiar código/configuración operativa con permisos restringidos durante la construcción. Solo los directorios expresamente previstos tendrán escritura: sesiones, temporales, archivos de operación de Apache y almacenamiento de cada servicio. Los secretos del backend y certificados se montarán como solo lectura; no usar `777` ni dar escritura a todo el backend.

Verificar UID/GID efectivos de las imágenes al preparar volúmenes. Mantener nombres estables externos a Compose y EBS `DeleteOnTermination=false`. No borrar sesiones o volúmenes como prueba de permisos; tampoco copiar el datadir MySQL mientras está activo como supuesto respaldo.

## 6. Pruebas pendientes en EC2

```bash
# Sustituir DOMINIO por el real; no registra asistencias.
curl -I https://DOMINIO/
curl -I https://DOMINIO/branding/favicon-32.png
curl -I https://DOMINIO/branding/favicon.ico
curl -I https://DOMINIO/branding/Favicon-32.png
curl -I https://DOMINIO/assets/no-existe.js
curl -i https://DOMINIO/api/auth/csrf
```

Los recursos inexistentes o con caso incorrecto deben responder 404; API debe responder JSON, no HTML de la SPA. Verificar HTTPS/renovación, extensiones PHP, prefijo API, MIME, permisos y logs. `/api/health` no comprueba la base: añadir una comprobación PDO interna con validación del esquema.

Comprobar login/roles/CSRF con datos ficticios en el entorno de pruebas. Ejecutar la suite actual mediante el Compose exclusivo de pruebas, según README y plan Docker; no ejecutar `npm test` contra la base de producción. Ensayar recreación de contenedores, reinicio EC2 y restauración independiente antes de aceptar persistencia/recuperación.

## Estado de esta actualización

Se conserva la evidencia obtenida el 9 de noviembre. La documentación de publicación se actualizó el 16 de noviembre a EC2 + Docker; no se repitió la auditoría, no se modificaron rutas del código ni se ejecutaron los comandos Docker anteriores. Los resultados históricos de sintaxis, conteos y herramientas no certifican un despliegue ya realizado.

# Auditoría predespliegue Debian/Apache — /sigae/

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
El build auditado contiene `/api` como base predeterminada (api.js y frontend/.env.example). Publicar solo bajo `/sigae/` no cambia esa URL automáticamente. Puede funcionar si el VirtualHost publica deliberadamente `/api`, pero no hay tal configuración de servidor en el repositorio. Si la API irá bajo `/sigae/api`, hay que compilar con esa URL y coordinar el front controller.

Prueba aislada contra Router.php real, sin sesión ni base:

| SCRIPT_NAME | REQUEST_URI | Resultado para ruta registrada /api/auth/csrf |
|---|---|---|
| /index.php | /api/auth/csrf | Coincide |
| /sigae/index.php | /sigae/api/auth/csrf | Coincide |
| /sigae/api/index.php | /sigae/api/auth/csrf | **404** |
| /api/index.php | /api/auth/csrf | **404** |

Router::dispatch elimina dirname(SCRIPT_NAME). Montar backend/public simplemente como /sigae/api/ puede eliminar también /api, que sí forma parte de las rutas registradas. Agregar RewriteBase no corrige por sí solo este problema. Elegir un montaje compatible o aprobar un ajuste mínimo del normalizador del router; no se modificó código funcional durante esta auditoría.

### Falta el .htaccess de la SPA solicitado
Solo existe backend/public/.htaccess, que envía a index.php y debe seguir siendo PHP. No hay .htaccess en frontend/public ni en dist para la SPA con RewriteBase /sigae/.

La aplicación utiliza HashRouter: F5 en /sigae/#/reportes solicita /sigae/ al servidor, no /reportes. Por tanto la ausencia no demuestra por sí sola un fallo actual de F5. Sí falta el archivo exigido para el fallback solicitado y la configuración del VirtualHost/API.

Se adjunta `sigae.htaccess.example` con RewriteBase /sigae/, archivos/directorios existentes respetados, recursos ausentes con 404, API separada del HTML y fallback a /sigae/index.html sin bucle cuando index.html existe. Es un **ejemplo no instalado ni probado en Apache**, ligado al montaje siguiente. El fallback no convierte HashRouter a HistoryRouter.

### Guía de instalación de base desactualizada
La guía cPanel indica importar database/bd.sql. AGENTS.md identifica database/sigae_db_actualizada.sql como esquema completo nuevo. No usar la guía antigua como procedimiento de actualización de una base existente. Las migraciones existentes deben planificarse/probarse aparte; aquí no se importó ni migró ninguna base real.

## 3. Montaje propuesto para revisar en Debian
Una opción que conserva las rutas PHP actuales, sin exponer el backend entero, es un Alias específico del controlador antes del Alias general:

```apache
# Dentro del VirtualHost; ajustar al destino real.
Alias "/sigae/index.php" "/srv/sigae/backend/public/index.php"
Alias "/sigae/" "/var/www/html/sigae/"

<Directory "/var/www/html/sigae">
    Options -Indexes -MultiViews
    AllowOverride FileInfo Indexes
    Require all granted
</Directory>
<Directory "/srv/sigae/backend/public">
    Options -Indexes -MultiViews
    AllowOverride None
    Require all granted
</Directory>
```

El servidor debe tener su handler PHP/PHP-FPM configurado para ese archivo y ejecutar PHP, no servir su fuente. No se inventa un socket o versión de PHP del Debian destino. La regla API del ejemplo .htaccess reescribe a /sigae/index.php; el caso SCRIPT_NAME correspondiente pasó la prueba del router. **Falta validarlo en Apache con su handler real.** No instalar ese ejemplo sin su Alias/handler.

Construcción preparada explícitamente para ese montaje:

```bash
# Desde la raíz del repositorio, en un entorno de build controlado.
VITE_API_URL=/sigae/api npm --prefix frontend run build -- --base=/sigae/
# Después de revisar y configurar el VirtualHost/Alias:
sudo install -m 0644 docs/despliegue/auditoria-debian/sigae.htaccess.example /var/www/html/sigae/.htaccess
sudo apache2ctl -M | grep -E 'rewrite|alias|proxy_fcgi|php'
sudo apache2ctl configtest
# Solo si configtest es correcto y el despliegue está autorizado:
sudo systemctl reload apache2
```

Subir únicamente el contenido de dist al directorio web; mantener backend y .env fuera de él. El build actual no se sustituyó por este build alternativo durante la auditoría.

[Apache mod_rewrite](https://httpd.apache.org/docs/2.4/mod/mod_rewrite.html) documenta RewriteBase y el contexto de directorio; [reglas y flags](https://httpd.apache.org/docs/2.4/rewrite/flags.html) documenta END. La eficacia de .htaccess depende de [AllowOverride](https://httpd.apache.org/docs/2.4/mod/core.html#allowoverride).

## 4. branding y favicon
frontend/public/branding contiene logos y favicons, todos en minúsculas. Vite los copia a dist/branding. HTML usa ./branding/favicon-16.png, favicon-32.png, favicon.ico y favicon-180.png; institution.js utiliza BASE_URL + branding/escudo-jmr-256.png y 512.png. Referencias físicas exactas, sin una carpeta branding inexistente en el raíz del repositorio.

Con la navegación hash y el documento servido en /sigae/ las rutas relativas actuales resuelven correctamente. Para la base fija /sigae/ y fallback de URLs más profundas conviene el comando de build explícito anterior: las rutas relativas ./assets dependen de la profundidad del documento. No se modificaron enlaces de la aplicación.

## 5. Permisos recomendados (no ejecutados)
Estos comandos asumen publicación en /var/www/html/sigae, backend en /srv/sigae/backend y usuario PHP/Apache www-data. Confirmar el usuario efectivo de PHP-FPM, que puede ser distinto; no aplicar literalmente a otro diseño. Archivos del backend no necesitan ser escribibles por el servidor, excepto el almacenamiento de sesiones.

```bash
# Comandos para script controlado; detenerse ante cualquier fallo.
set -eu
# Verificación previa de los directorios nombrados.
test -d /var/www/html/sigae && test -d /srv/sigae/backend
# Ejecutar solo si ambos existen y esos son los directorios elegidos.
sudo chown -R root:www-data /var/www/html/sigae /srv/sigae/backend
sudo find /var/www/html/sigae -type d -exec chmod 0755 {} +
sudo find /var/www/html/sigae -type f -exec chmod 0644 {} +
sudo find /srv/sigae/backend -type d -exec chmod 0750 {} +
sudo find /srv/sigae/backend -type f -exec chmod 0640 {} +
sudo install -d -o www-data -g www-data -m 0700 /srv/sigae/backend/storage/sessions
sudo chmod 0640 /srv/sigae/backend/.env
```

No usar chmod 777. Si sesiones existentes pertenecen a otro usuario, revisar su propietario antes de transferirlas; no eliminar sesiones como prueba. LoginLimiter requiere tmp accesible para PHP. Backups/migraciones deben usar un directorio privado y su usuario CLI autorizado, no dar escritura al backend entero.

## 6. Pruebas en el servidor que aún faltan
```bash
# Sustituir el dominio por el real. No registra asistencias.
curl -I https://DOMINIO/sigae/
curl -I https://DOMINIO/sigae/branding/favicon-32.png
curl -I https://DOMINIO/sigae/branding/favicon.ico
curl -I https://DOMINIO/sigae/branding/Favicon-32.png  # debe dar 404, no HTML 200
curl -I https://DOMINIO/sigae/assets/no-existe.js    # debe dar 404
curl -i https://DOMINIO/sigae/api/auth/csrf        # JSON, no index.html
```

Verificar HTTPS, handler/extensiones PHP, mod_rewrite, AllowOverride, usuario/permisos efectivos, recarga de rutas hash, cabeceras MIME, logs de Apache/PHP y caché/CDN de favicon. Comprobar login y permisos con datos ficticios/staging, no usar asistencias reales como smoke test. Un resultado local de sintaxis/build no demuestra estas condiciones.

## Reproducción
```bash
python3 tools/audit-debian.py --output .temp/debian-audit.json
php tools/audit-router.php
npm run build
npm test  # crea base aislada; requiere MySQL y permiso para ese flujo
```
La auditoría no cambió nombres de recursos, credenciales, permisos, rutas, reglas de negocio ni archivos funcionales. Solo se añadieron herramienta y evidencias/ejemplos de despliegue; los cambios locales anteriores permanecen intactos.

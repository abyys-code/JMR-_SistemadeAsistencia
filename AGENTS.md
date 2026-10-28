# SIGAE

Aplicación operativa: frontend JavaScript ES Modules, HashRouter, Vite y Tailwind en frontend/. Backend PHP MVC y PDO/MySQL en backend/.

- UI: frontend/src/main.js, router/routes.js y pages/.
- API: backend/routes/api.php, app/Controllers, app/Models y app/Services.
- Compilar: npm run build. Instalar: npm run install:frontend.
- Las variables de entorno y credenciales se conservan privadas. Nunca usar sigae_db para pruebas destructivas.
- Esquema completo nuevo: database/sigae_db_actualizada.sql. Migración separada: database/migrations/20261027_simplificacion.sql; probar siempre en una base independiente.
- Test actual: npm test; requiere conexión local y permiso para crear una base sigae_test_updates_ aislada. Pruebas HTTP adicionales: backend/tests/system-updates-http.mjs.
- No reintroducir prototipos de Figma/React. No generar capturas ni documentación adicional sin petición del usuario.
- Mantener permisos y CSRF en backend, integridad histórica y escape de textos en frontend.

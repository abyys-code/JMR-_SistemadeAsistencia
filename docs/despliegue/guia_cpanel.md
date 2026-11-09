# Guía de Despliegue en Hosting Compartido (cPanel / Apache)

**Sistema de Gestión de Asistencia Escolar (SIGAE)**  
**Entorno Destino:** cPanel con servidor Apache, PHP y MySQL  

---

## 1. Preparación del Frontend

1. En tu máquina local, dentro de la carpeta `frontend/`:
   ```bash
   npm run build
   ```
2. Vite generará la carpeta compilada `frontend/dist/` que contiene:
   - `index.html`
   - Carpeta `assets/` (archivos `.js` y `.css` minificados)
   - `branding/` (escudo y favicons institucionales)
3. Gracias a la directiva `base: './'` en `vite.config.js` y al sistema de navegación por **Hash Routing**, estos archivos son completamente autónomos y funcionan sin necesidad de configuraciones especiales en Apache.

---

## 2. Preparación de la Base de Datos

1. Ingresar a cPanel y abrir la herramienta **Bases de datos MySQL**.
2. Crear una nueva base de datos, por ejemplo: `usuario_sigae_db`.
3. Crear un usuario con contraseña segura y otorgarle **Todos los privilegios** sobre la base de datos creada.
4. Abrir **phpMyAdmin**, seleccionar la base de datos creada y acceder a la pestaña **Importar**.
5. Seleccionar el archivo `database/bd.sql` y ejecutar la importación.

---

## 3. Despliegue del Backend

1. Subir la carpeta `backend/` a tu espacio de almacenamiento (fuera o dentro de `public_html/`).
2. Copiar `.env.example` como `.env` dentro de `backend/` y configurar las credenciales de la base de datos de producción:
   ```env
   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=usuario_sigae_db
   DB_USER=usuario_sigae_user
   DB_PASS=tu_password_segura
   ```
3. El archivo `backend/public/.htaccess` ya está incluido para dirigir todas las solicitudes de la API a `index.php`.

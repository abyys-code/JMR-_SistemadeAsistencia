# Documento de Arquitectura del Sistema SIGAE

**Sistema de Gestión de Asistencia Escolar (SIGAE)**  
**Institución Educativa:** Juan María Rejas  
**Fecha de elaboración:** Octubre 2026  
**Revisión de organización:** 16 de octubre de 2026

---

## 1. Visión General y Objetivos Técnicos

El sistema SIGAE tiene como objetivo la digitalización y gestión del control de asistencia escolar para la I.E. Juan María Rejas, adaptándose a las dinámicas diferenciadas de:
- **Nivel Primaria:** Registro de asistencia en aula realizado por el docente de aula.
- **Nivel Secundaria:** Registro de asistencia automatizado en puerta mediante códigos QR impresos en agendas escolares, con soporte de contingencia manual.
- **Jornadas Especiales:** Soporte para jornadas presenciales, virtuales y días sin clases/feriados configurados en el calendario escolar institucional.

---

## 2. Tecnologías Empleadas

### 2.1. Frontend
- **HTML5 Semántico:** Estructura limpia y accesible.
- **JavaScript Vanilla (ES Modules):** Programación orientada a componentes modulares sin librerías externas pesadas (sin React, Vue ni Angular).
- **Tailwind CSS v4:** Motor CSS de última generación integrado directamente mediante `@tailwindcss/vite` sin archivos de configuración innecesarios.
- **Vite:** Herramienta de compilación ultrarrápida configurada con base relativa (`./`) para exportar recursos estáticos listos para producción.

### 2.2. Backend
- **PHP Puro (Arquitectura MVC):** Estructura orientada a objetos desacoplada en Controladores, Modelos, Núcleo (Core) y Middleware.
- **Composer / Autoloading PSR-4:** Estándar de carga automática de clases bajo el espacio de nombres `App\`.
- **PDO (PHP Data Objects):** Capa de abstracción segura con sentencias preparadas contra inyecciones SQL.
- **API HTTP RESTful:** Comunicación cliente-servidor mediante intercambio estricto de JSON.

### 2.3. Base de Datos
- **MySQL 8.x / MariaDB:** Modelo relacional normalizado con soporte UTF8MB4 (archivo fuente en `database/bd.sql`).

---

## 3. Estructura de Directorios

```text
SistemaControlDeAsistenciaJMR/
│
├── frontend/                     # Aplicación cliente SPA
│   ├── public/                   # Archivos estáticos y favicon
│   ├── src/
│   │   ├── assets/               # Iconos SVG modulares
│   │   ├── components/           # Componentes UI y Layout reutilizables
│   │   │   ├── layout/           # Header, Sidebar, Layout maestro
│   │   │   └── ui/               # Card, Badge, Modal, etc.
│   │   ├── pages/                # Vistas de los módulos
│   │   ├── services/             # Cliente API HTTP y AuthService
│   │   ├── router/               # HashRouter SPA
│   │   ├── utils/                # Validadores, escape HTML y constantes
│   │   ├── styles/               # Directivas de Tailwind CSS v4
│   │   └── main.js               # Punto de entrada JavaScript
│   ├── index.html                # Documento HTML principal
│   ├── package.json              # Dependencias y scripts npm
│   ├── vite.config.js            # Configuración de Vite
│   └── .env.example              # Variables de entorno frontend
│
├── backend/                      # API Backend PHP MVC
│   ├── app/
│   │   ├── Controllers/          # Controladores de endpoints
│   │   ├── Models/               # Modelos y acceso a datos PDO
│   │   ├── Core/                 # Database (Singleton), Router, Response
│   │   └── Middleware/           # Control de sesión y autorización
│   ├── config/                   # Configuración de base de datos
│   ├── routes/                   # Definición de rutas API (api.php)
│   ├── public/                   # Punto de entrada público (index.php, .htaccess)
│   ├── composer.json             # Autoloading PSR-4 ("App\\": "app/")
│   ├── bootstrap.php             # Entorno y autoload
│   ├── bin/                      # Herramientas locales, fuera de public
│   ├── tests/                    # Pruebas separadas de la aplicación
│   └── .env.example              # Variables de entorno backend
│
├── database/
│   └── bd.sql                    # Script DDL oficial intacto
│
├── docs/                         # Documentación técnica
│   ├── arquitectura/
│   ├── base-datos/
│   └── despliegue/
│
├── README.md                     # Alcance y especificación institucional
└── .gitignore                    # Reglas de exclusión para Git
```

---

## 4. Estrategia de Navegación: Hash Routing SPA

Para maximizar la confiabilidad en hostings compartidos donde no siempre es posible manipular configuraciones de servidores web, se implementó un sistema de navegación por **Hash Routing (`#/ruta`)**:
- **Ventajas:**
  - No requiere redirecciones del lado del servidor para las rutas del frontend.
  - Al recargar la página (`F5`), el servidor siempre entrega `index.html` y el cliente interpreta el fragmento `#/...` en el navegador.
  - El Layout (Sidebar y Header) se carga una sola vez; al cambiar de vista, el enrutador reemplaza dinámicamente el contenido del contenedor `#app-view-container`.

---

## 5. Integración Frontend - Backend

La comunicación se gestiona exclusivamente mediante `frontend/src/services/api.js`: las peticiones `fetch()` envían cookies de sesión y el token CSRF en operaciones de escritura. No existe selector de origen de datos ni respuesta de respaldo ficticia. En desarrollo, Vite dirige `/api` hacia PHP mediante su proxy; el backend no habilita CORS abierto.

`authService.js` administra el estado recuperado de la sesión PHP y `studentService.js` agrupa las operaciones de estudiantes y apoderados. El dashboard usa el mismo cliente HTTP. Las pantallas sin endpoint permanecen señaladas como pendientes en el router, sin cargar páginas simuladas.

## 5.1 Separación de responsabilidades conservada

Se mantienen controladores, modelos y middleware porque su separación tiene utilidad: los controladores coordinan la solicitud, los modelos encapsulan SQL y transacciones, y los middleware verifican sesión y permisos. `BaseController` comparte la lectura JSON, `BaseModel` la conexión PDO. Las validaciones específicas de estudiantes siguen en `Services/StudentInput.php`. No se añadieron capas ni se mezcló la lógica del dashboard con las rutas.

## 5.2 Prototipos visuales de Figma

El prototipo React de la raíz (`src/`, `public/` y su configuración) y `Figma_GuiaVistas/` se conservan intactos como referencia visual temporal para los módulos pendientes. Su infraestructura `.figma/` y sus recursos no forman parte de la compilación operativa de `frontend/`. Los datos de demostración de esos prototipos permanecen aislados: no se conectan a MySQL ni se importan desde SIGAE. Podrán retirarse cuando termine el desarrollo de los módulos correspondientes y el usuario autorice su eliminación.

---

## 6. Consideraciones para Hosting Compartido (cPanel)

- **Límites de Recursos:** Almacenamiento limitado (500 MB) y 10 GB de transferencia mensual.
- **Sin proceso Node.js en producción:** Node.js y Vite se ejecutan exclusivamente en la máquina del desarrollador. Al ejecutar `npm run build`, se genera una carpeta `dist/` con archivos HTML, CSS y JS 100% estáticos y optimizados (~50 KB gzipped).
- **Subida a cPanel:**
  - Los archivos de `frontend/dist/` se colocan en la carpeta pública deseada (ej. `public_html/`).
  - La carpeta `backend/` se sube al hosting y se expone `backend/public/` para el consumo de la API.

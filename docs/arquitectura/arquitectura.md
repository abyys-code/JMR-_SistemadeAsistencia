# Documento de Arquitectura del Sistema SIGAE

**Sistema de Gestión de Asistencia Escolar (SIGAE)**  
**Institución Educativa:** Juan María Rejas  
**Fecha de elaboración:** Octubre 2026  
**Revisión de organización:** 16 de octubre de 2026

**Actualización de despliegue:** 16 de noviembre de 2026; Docker Compose implementado y probado localmente para una EC2, con publicación AWS pendiente.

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
- **MySQL 8.x / MariaDB:** Modelo relacional normalizado con soporte UTF8MB4 (esquema actual en `database/sigae_db_actualizada.sql`).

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
│   └── vite.config.js            # Configuración Vite; entorno central en la raíz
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
│   └── tests/                    # Pruebas separadas de la aplicación
│
├── database/
│   ├── sigae_db_actualizada.sql   # Esquema completo para una base nueva
│   └── migrations/               # Cambios separados; ejecutar solo los pendientes
│
├── docs/                         # Documentación técnica
│   ├── arquitectura/
│   ├── base-datos/
│   └── despliegue/
│
├── README.md                     # Alcance y especificación institucional
├── .env.example                  # Única plantilla; PHP, Vite y generación Docker
└── .gitignore                    # Reglas de exclusión para Git
```

---

## 4. Estrategia de Navegación: Hash Routing SPA

La aplicación conserva **Hash Routing (`#/ruta`)** al publicarse mediante Apache en el contenedor `app` de EC2:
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

## 5.2 Estructura operativa

Los prototipos Figma/React y sus configuraciones se retiraron. La raíz delega los comandos de desarrollo y compilación en frontend/. Las secciones se habilitan por periodo mediante secciones_periodos; tutorias conserva reasignaciones finalizadas. Cursos, asignaciones_docentes y horarios_clase se conservan para consulta histórica, sin gestionar permisos de asistencia. El SQL completo y la migración separada están indicados en README.md.

## 6. Despliegue definitivo: EC2 + Docker Compose

Una EC2 Linux alojará todos los servicios: `app` reúne Apache, frontend compilado y PHP MVC; `db` ejecuta MySQL; `backup` realiza copias programadas. Node y Vite se utilizan en la etapa Docker de compilación; el runtime conserva el resultado completo de `frontend/dist/`, incluidos branding, audios y recursos offline.

Cloudflare publicará `https://jmr.yumito.fun` por un túnel saliente hacia Apache en la red Docker; la interfaz y `/api` comparten dominio. `app` y `db` se comunicarán mediante `db:3306` en una red Docker interna; MySQL no publicará puertos en EC2. La configuración privada se montará como solo lectura usando el lector `.env` existente, sin modificaciones de lógica de negocio.

MySQL, sesiones, contadores de login y respaldos utilizarán volúmenes con nombres estables, externos al ciclo de vida de Compose y alojados en EBS cifrado. Verificar `DeleteOnTermination=false`, respaldos consistentes, snapshots y restauración aislada. Una sola instancia es un punto común de interrupción, por lo que persistencia y reinicio automático no equivalen a alta disponibilidad.

La capacidad se ajustará al consumo conjunto de PHP, MySQL y sistema. El [análisis principal](../../Analisis%20despliege.md) define seguridad, recursos y costos; el [plan Docker](../despliegue/plan-docker.md) y la [guía operativa](../despliegue/guia_ec2_docker.md) describen la implementación y los pasos restantes de publicación. La verificación local no certifica capacidad ni un despliegue realizado en AWS.

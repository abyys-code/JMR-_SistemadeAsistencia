# ESTRUCTURA INICIAL DEL PROYECTO SIGAE
**Sistema de Gestión de Asistencia Escolar — I.E. Juan María Rejas**

Este documento detalla la estructura física implementada, los componentes del sistema, la configuración técnica y la guía de inicio para continuar el desarrollo.

---

## 1. Árbol de Directorios del Proyecto

```text
SistemaControlDeAsistenciaJMR/
│
├── frontend/                                   # Aplicación cliente SPA
│   ├── public/
│   │   ├── images/                             # Imágenes estáticas
│   │   └── favicon.svg                         # Icono del sistema
│   │
│   ├── src/
│   │   ├── assets/
│   │   │   └── icons/                          # Iconos SVG modulares (index.js)
│   │   │
│   │   ├── components/                         # Componentes reutilizables
│   │   │   ├── layout/                         # Header, Sidebar y Layout maestro
│   │   │   ├── ui/                             # Badge, Card y elementos comunes
│   │   │   ├── estudiantes/                    # Componentes específicos de estudiantes
│   │   │   ├── asistencias/                    # Componentes específicos de asistencia
│   │   │   └── qr/                             # Componentes de escaneo / credencial QR
│   │   │
│   │   ├── pages/                              # Vistas del sistema
│   │   │   ├── auth/                           # Login y autenticación
│   │   │   ├── dashboard/                      # DashboardPage.js (métrica diaria y tabla)
│   │   │   ├── estudiantes/                    # EstudiantesPage.js (padrón y QR)
│   │   │   ├── usuarios/                       # Gestión de cuentas y roles
│   │   │   ├── docentes/                       # Asignaciones y horarios
│   │   │   ├── escolar/                        # Niveles, grados, secciones y años
│   │   │   ├── asistencias/                    # AsistenciasPage.js (toma y consulta)
│   │   │   ├── control-qr/                     # ControlQrPage.js (puerta de ingreso)
│   │   │   ├── calendario/                     # CalendarioPage.js (jornadas y feriados)
│   │   │   ├── configuracion/                  # Horarios de entrada, tolerancia y cierre
│   │   │   └── reportes/                       # ReportesPage.js (filtros y exportación)
│   │   │
│   │   ├── services/
│   │   │   ├── api.js                          # Cliente fetch con switch mock / api
│   │   │   └── authService.js                  # Manejador de sesión y usuario actual
│   │   │
│   │   ├── router/
│   │   │   ├── routes.js                       # Definición de rutas y metadatos
│   │   │   └── index.js                        # HashRouter SPA
│   │   │
│   │   ├── data/
│   │   │   └── mockData.js                     # Datos simulados con fidelidad a bd.sql
│   │   │
│   │   ├── utils/
│   │   │   ├── constants.js                    # Roles, estados de asistencia, modalidades
│   │   │   ├── formatDate.js                   # Formato de fechas y horas (Intl)
│   │   │   └── validators.js                   # Validadores de entrada
│   │   │
│   │   ├── styles/
│   │   │   └── main.css                        # Import @import "tailwindcss"
│   │   │
│   │   └── main.js                             # Punto de entrada inicial
│   │
│   ├── index.html                              # Plantilla HTML única con contenedor #app
│   ├── package.json                            # Vite 6 + Tailwind CSS v4 (@tailwindcss/vite)
│   ├── vite.config.js                          # Configurado con base relativa './'
│   └── .env.example                            # Variables de entorno frontend
│
├── backend/                                    # API PHP MVC preparada para desarrollo futuro
│   ├── app/
│   │   ├── Controllers/
│   │   │   └── BaseController.php              # Respuestas JSON estandarizadas
│   │   ├── Models/
│   │   │   └── BaseModel.php                   # Conexión PDO y consultas preparadas
│   │   ├── Core/
│   │   │   ├── Database.php                    # Singleton PDO seguro con UTF8MB4
│   │   │   ├── Router.php                      # Enrutador REST HTTP
│   │   │   └── Response.php                    # Helper de respuestas HTTP JSON
│   │   └── Middleware/
│   │       └── AuthMiddleware.php              # Verificación de cabeceras de autorización
│   ├── config/
│   │   └── database.php                        # Configuración MySQL
│   ├── routes/
│   │   └── api.php                             # Endpoint inicial /health
│   ├── public/
│   │   ├── .htaccess                           # Rewrite de Apache para index.php
│   │   └── index.php                           # Punto de entrada único con autoloader y CORS
│   ├── composer.json                           # PSR-4 ("App\\": "app/")
│   └── .env.example                            # Plantilla de conexión MySQL
│
├── database/
│   └── bd.sql                                  # DDL original íntegro sin alteraciones
│
├── docs/                                       # Documentación de ingeniería de software
│   ├── arquitectura/
│   │   └── arquitectura.md                     # Documento de arquitectura integral
│   ├── base-datos/
│   │   └── diccionario_datos.md                # Diccionario de tablas según bd.sql
│   ├── diagramas/                              # Espacio para diagramas de flujo y arquitectura
│   └── despliegue/
│       └── guia_cpanel.md                      # Instrucciones de subida a hosting compartido
│
├── README.md                                   # Requisitos y alcance oficial intacto
└── .gitignore                                  # node_modules, dist, vendor, .env
```

---

## 2. Decisiones Técnicas Implementadas

1. **Ubicación de archivos de configuración:** `index.html`, `package.json`, `vite.config.js` y `.env.example` se encuentran en la raíz de `frontend/`.
2. **Navegación mediante Hash Routing SPA:** Las rutas operan bajo `#/...` (ej. `#/dashboard`, `#/estudiantes`, `#/asistencias`, `#/control-qr`, `#/calendario`, `#/reportes`), permitiendo que el servidor web entregue siempre `index.html` sin errores 404 en hostings compartidos.
3. **Tailwind CSS v4 nativo con Vite:** Utiliza el paquete oficial `@tailwindcss/vite` y `@import "tailwindcss"` en `src/styles/main.css`, sin dependencias obsoletas ni archivos de configuración pesados.
4. **Layout Reutilizable:** `Header` y `Sidebar` se renderizan una sola vez en `#app`. Al hacer clic en un enlace del menú, se actualiza el contenedor `#app-view-container` dinámicamente y se resalta el enlace activo.
5. **Separación Limpia de Datos y Servicios:** `src/services/api.js` centraliza las peticiones HTTP y cuenta con conmutación instantánea a `mockData.js`, permitiendo avanzar en el diseño visual de todas las pantallas sin requerir MySQL activo.
6. **Integridad de Base de Datos y Documentación:** El archivo `database/bd.sql` y el `README.md` original se mantienen estrictamente sin modificaciones.

---

## 3. Instrucciones de Ejecución en Windows

### En Desarrollo:
1. Abrir una terminal en `d:\SistemaControlDeAsistenciaJMR\frontend`.
2. Ejecutar el servidor de desarrollo:
   ```bash
   npm run dev
   ```
3. Abrir en el navegador: `http://localhost:3000`

### Para Generar la Compilación de Producción:
1. En la carpeta `frontend/`:
   ```bash
   npm run build
   ```
2. La carpeta generada `dist/` contiene los archivos listos para publicarse en cualquier servidor web o hosting compartido (cPanel).

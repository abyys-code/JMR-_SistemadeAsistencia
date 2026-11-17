# Estructura histórica del proyecto SIGAE

> Referencia de la revisión del 16/10/2026. Los prototipos descritos aquí fueron retirados; para la versión actual consultar README.md y arquitectura.md.

Sistema de Gestión de Asistencia Escolar — I.E. Juan María Rejas.

Este documento, originalmente dedicado al scaffold inicial, refleja la organización operativa revisada el 16 de octubre de 2026. No se reorganizaron carpetas por su número de archivos: se conservaron las separaciones útiles y se retiraron solamente archivos sin consumidores confirmados y carpetas vacías.

## Aplicación operativa

La plantilla actual es únicamente `.env.example` en la raíz; los componentes ya no mantienen ejemplos separados. Los archivos privados existentes se conservan como alternativa compatible mientras no se configure un `.env` central.

```text
frontend/
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── public/
│   └── favicon.svg
└── src/
    ├── main.js
    ├── assets/icons/index.js
    ├── components/
    │   ├── layout/
    │   │   ├── Header.js
    │   │   ├── Sidebar.js
    │   │   └── Layout.js
    │   └── ui/
    │       ├── Card.js
    │       └── Modal.js
    ├── pages/
    │   ├── auth/LoginPage.js
    │   ├── dashboard/DashboardPage.js
    │   ├── estudiantes/
    │       ├── EstudiantesPage.js
    │       └── StudentForm.js
    │   └── usuarios/
    │       ├── UsuariosPage.js
    │       └── UserForm.js
    ├── router/
    │   ├── index.js
    │   └── routes.js
    ├── services/
    │   ├── api.js
    │   ├── authService.js
    │   ├── studentService.js
    │   └── userService.js
    ├── styles/main.css
    └── utils/
        ├── constants.js
        ├── escapeHtml.js
        └── validators.js

backend/
├── bootstrap.php
├── composer.json
├── config/database.php
├── public/
│   ├── .htaccess
│   └── index.php
├── routes/api.php
├── app/
│   ├── Controllers/
│   │   ├── BaseController.php
│   │   ├── AuthController.php
│   │   ├── DashboardController.php
│   │   ├── StudentController.php
│   │   └── UserController.php
│   ├── Models/
│   │   ├── BaseModel.php
│   │   ├── User.php
│   │   ├── Dashboard.php
│   │   └── Student.php
│   ├── Middleware/
│   │   ├── AuthMiddleware.php
│   │   └── RoleMiddleware.php
│   ├── Services/StudentInput.php
│   └── Core/
│       ├── Database.php
│       ├── Router.php
│       ├── Response.php
│       ├── Session.php
│       ├── LoginLimiter.php
│       └── HttpException.php
├── bin/
│   ├── check-database.php
│   └── create-test-user.php
└── tests/
    ├── http-security.mjs
    ├── students-mysql.php
    ├── students-http.mjs
    ├── students-edge.php
    ├── student-worker.php
    ├── serve-fixture.php
    ├── close-fixture.php
    ├── users-mysql.php
    ├── users-http.mjs
    └── users-concurrency.php

database/bd.sql
docs/
├── arquitectura/
├── base-datos/
└── despliegue/
README.md
```

Los archivos locales `.env`, las dependencias instaladas, `dist/` y `.temp/` no se incluyen en el árbol de código versionable. No se modificaron los contratos HTTP, las reglas de seguridad ni el esquema SQL.

## Navegación y datos

HashRouter conserva la navegación SPA y el layout persistente. `routes.js` centraliza las rutas, permisos y metadatos reutilizados por el sidebar. No se añadieron páginas vacías: las opciones todavía sin implementación muestran el aviso de próxima fase ya existente.

`api.js` centraliza peticiones reales con cookies y CSRF; los servicios de autenticación y estudiantes lo utilizan. No hay selector de datos ni fallback simulado. El formulario de estudiantes reutiliza los validadores de DNI y texto obligatorio. Las constantes y los componentes necesarios se conservan.

## Referencias visuales independientes

Se mantienen sin modificaciones el prototipo React de la raíz y `Figma_GuiaVistas/`, así como sus configuraciones, dependencias declaradas, estilos, recursos e infraestructura `.figma/`. No pertenecen al frontend operativo ni se conectan a MySQL. Sus datos de demostración se conservan temporalmente para consultar el diseño de asistencia, QR, reportes, calendario y otros módulos. Su retirada requiere autorización cuando esas referencias dejen de ser necesarias.

## Ejecución

Desde la raíz, inicia PHP si todavía no está ejecutándose:

```powershell
& C:\xampp\php\php.exe -S 127.0.0.1:8000 -t backend/public backend/public/index.php
```

Desde `frontend/`, ejecuta `npm run dev` o `npm run build` para desarrollo. La publicación definitiva utilizará una EC2 con Docker Compose: frontend/PHP en `app`, MySQL en `db` y volúmenes persistentes sobre EBS. La estructura inicial descrita arriba es histórica; el frontend operativo sigue siendo JavaScript/Vite. Consulta la [guía EC2 + Docker](../despliegue/guia_ec2_docker.md) para la implementación pendiente y los informes funcionales para sus evidencias locales.

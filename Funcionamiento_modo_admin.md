# Funcionamiento del modo Administrador de SIGAE

**Fecha de revisión:** 16 de noviembre de 2026.  
**Proyecto:** Sistema de Gestión y Control de Asistencia Escolar de la I. E. Juan María Rejas.  
**Rama consultada:** `mejoras-noviembre`.  
**Naturaleza del trabajo:** análisis del código existente, comprobaciones de solo lectura y documentación. No es una implementación ni una certificación de producción.

## 1. Objetivo, alcance y grado de comprobación

Este documento reconstruye el recorrido del Administrador: acceso, sesión, resumen general, estudiantes, usuarios y docentes, estructura escolar, calendario y horarios, consulta de asistencias, reportes y cierre de sesión. Explica qué hace realmente cada capa y qué operaciones están restringidas, aunque el nombre del perfil pudiera sugerir acceso total.

Se revisaron las rutas, páginas, servicios de comunicación, controladores, middleware, modelos, servicios de importación/exportación y esquema SQL involucrados. Se siguieron las llamadas desde la interfaz hasta las consultas. Las propuestas de despliegue y las observaciones del diagnóstico son recomendaciones; no se aplicaron.

### 1.1. Diferencia entre implementación y prueba

En este documento se distinguen dos cuestiones:

- **Implementado según código:** existe un recorrido concreto desde la interfaz o API hasta su validación y consulta. Esto no demuestra por sí solo que se haya ejecutado satisfactoriamente.
- **Resultado funcional:** se utiliza exclusivamente **Verificado**, **No verificado**, **Fallido** o **No aplica**, según las pruebas efectivamente realizadas en esta revisión.

No se reutilizan resultados de conversaciones o pruebas anteriores como si fueran ejecuciones de esta fase.

### 1.2. Alcance autorizado de las pruebas autenticadas

El requerimiento prohíbe modificar registros de la base de datos. Un inicio de sesión correcto **sí realiza una escritura**: `AuthController::login()` llama a `User::recordLogin()`, que actualiza `usuarios.ultimo_acceso_en`. El usuario autorizó expresamente la excepción **«Autorizar login de prueba»**, limitada a la cuenta sintética de una base independiente.

Con esa autorización se ejecutó un login normal de Administrador, consultas, apertura de formularios sin guardar, respuestas de descarga, restricciones de rol y cierre de sesión. No se guardaron altas, ediciones, activaciones, configuraciones ni asistencias. La revisión automática había rechazado recuperar identificadores de sesiones almacenadas en PHP; no se utilizó ese procedimiento. El acceso de esta ampliación se obtuvo exclusivamente mediante el formulario normal y las credenciales sintéticas ya previstas para pruebas.

Las capturas disponibles son reales y proceden del frontend y backend ejecutándose localmente. No se construyeron maquetas, respuestas simuladas ni pantallas administrativas con datos inventados. Los nombres orientativos de las imágenes se adaptaron a lo que realmente pudo comprobarse.

### 1.3. Entorno utilizado sin modificar su configuración

| Elemento | Evidencia de esta revisión |
|---|---|
| Frontend | Vite 6.4.4, ejecutado temporalmente en `http://127.0.0.1:5176` |
| Backend | Servidor de desarrollo PHP 8.2.12 en `http://127.0.0.1:8010`, expuesto al frontend por el proxy de Vite |
| Base consultada | Base de pruebas independiente y preexistente de la familia `sigae_test_updates_*`; no se utilizó la base institucional para las pruebas |
| Motor efectivo de esa base | `10.4.32-MariaDB`, comprobado con `SELECT VERSION()` |
| Zona de la sesión PDO | `-05:00`, comprobada con `SELECT @@session.time_zone` |
| Estructura efectiva | 22 tablas; metadatos consultados en `information_schema` |
| Campos comprobados | `apoderados.direccion` existe; `tutorias.vigente` es `STORED GENERATED` en esta base de pruebas |
| Navegación | Google Chrome sin interfaz gráfica mediante CDP, resolución 1440 × 1000; sin instalar dependencias |
| Cambios de configuración | Ninguno; los destinos locales se proporcionaron como variables de entorno de los procesos temporales |

Los archivos de sesión y contadores temporales propios de la ejecución no equivalen a cambios de código o registros escolares. La escritura de negocio autorizada fue el último acceso de la cuenta sintética al iniciar sesión. No se ejecutaron migraciones, importaciones confirmadas, altas, ediciones, activaciones ni eliminaciones. Las direcciones anteriores describen el entorno de verificación, no una publicación ni servicios permanentes.

## 2. Tecnologías y organización del proyecto

| Tecnología o recurso | Uso concreto en SIGAE | Fuente principal |
|---|---|---|
| JavaScript con ES Modules | Construcción de páginas, eventos y servicios; no es una aplicación React | `frontend/src/main.js`, `frontend/src/pages/` |
| HashRouter propio | Navegación `#/ruta`, restauración de sesión y comprobación del rol | `frontend/src/router/index.js`, `routes.js` |
| Vite | Servidor local, proxy `/api` y compilación de los recursos estáticos | `frontend/vite.config.js` |
| Tailwind CSS 4 | Estilos, puntos de adaptación responsive y clases visuales | `frontend/package.json`, `frontend/src/styles/main.css` |
| HTML, CSS y SVG locales | Formularios, tarjetas, tablas, iconos y logotipo | `frontend/src/components/`, `frontend/src/assets/` |
| PHP MVC propio | Punto de entrada, enrutamiento HTTP, controladores, servicios y modelos | `backend/public/index.php`, `backend/routes/api.php`, `backend/app/` |
| PDO con consultas preparadas | Acceso a MySQL/MariaDB, transacciones y bloqueos | `backend/app/Core/Database.php`, `backend/config/database.php` |
| MySQL/MariaDB e InnoDB | Persistencia relacional e integridad entre personas, estudiantes, secciones y asistencias | `database/sigae_db_actualizada.sql`, modelos |
| Sesiones PHP | Autenticación mediante cookie y estado privado del servidor | `backend/app/Core/Session.php` |
| Composer/autocarga PSR-4 | Autocarga `App\\`; existe una alternativa de autocarga si no está `vendor/autoload.php` | `backend/composer.json`, `backend/bootstrap.php` |
| `@zxing/browser` | Lectura de QR con cámara en la estación del Auxiliar | `frontend/src/pages/control-qr/ControlQrPage.js` |
| `qrcode` y `jspdf` | Renderizado y documentos descargables de códigos QR en el navegador | `frontend/src/utils/qrDocument.js`, componentes QR |
| `ZipArchive`, SimpleXML, zlib e iconv | Lectura de XLSX y construcción de exportaciones; no requieren un servicio externo de hojas de cálculo | `StudentImport.php`, `ReportWorkbook.php`, `backend/composer.json` |
| Generadores PDF PHP propios | Fichas, directorios y reportes desde datos autorizados | `DirectoryPdf.php`, `ReportPdf.php` |
| IndexedDB/localStorage | Soporte offline específico de asistencia docente y cola QR del Auxiliar | `frontend/src/services/attendanceOffline.js`, servicios QR |

Las dependencias instaladas y el manifiesto no son equivalentes: el manifiesto usa rangos en varias bibliotecas y el archivo de bloqueo fija la resolución. Para reproducir un despliegue debe respetarse el bloqueo existente. PHP declara `>=8.1`, pero ese mínimo sintáctico no significa que cualquier versión antigua sea apropiada para producción.

No se encontró en los flujos administrativos revisados una dependencia de Firebase, autenticación social, un proveedor de pagos, SMTP, un SaaS de reportes o un servidor WebSocket. La comunicación operativa es HTTP con el backend propio. Las bibliotecas QR, fuentes y recursos de interfaz no constituyen por sí mismos servicios externos. Esta conclusión se limita a las rutas y dependencias revisadas, no a infraestructura que pudiera existir fuera del repositorio.

### 2.1. Directorios relevantes

```text
frontend/
  src/main.js                    Inicio del navegador y utilidades globales
  src/router/                    Rutas, navegación y permisos de interfaz
  src/pages/                     Páginas por módulo
  src/components/                Layout, formularios y componentes reutilizados
  src/services/                  API, autenticación y servicios de cada módulo
  src/utils/                     Fechas, descargas, escape y utilidades
backend/
  public/index.php               Entrada HTTP de la API
  routes/api.php                 Registro de endpoints
  app/Core/                     Router, sesión, respuesta, conexión y errores
  app/Middleware/               Autenticación y autorización
  app/Controllers/              Orquestación de las solicitudes
  app/Models/                   Consultas, persistencia y reglas transaccionales
  app/Services/                 Importación, exportación y reglas compartidas
  storage/sessions/             Sesiones privadas; nunca debe publicarse
database/
  sigae_db_actualizada.sql        Esquema de referencia para instalaciones nuevas
  migrations/                    Evolución del esquema; no ejecutada en esta fase
```

## 3. Arquitectura y comunicación

```mermaid
flowchart LR
    U[Administrador en el navegador] --> R[HashRouter y páginas JavaScript]
    R --> S[Servicios frontend y api.js]
    S -->|HTTP JSON o descarga; cookie y CSRF| P[public/index.php y routes/api.php]
    P --> A[AuthMiddleware y RoleMiddleware]
    A --> C[Controladores]
    C --> M[Modelos y servicios PHP]
    M -->|PDO; SQL preparado; sesión -05:00| D[(Base relacional)]
    C -->|JSON, PDF o XLSX| S
```

El fragmento `#/usuarios` lo interpreta el navegador; no es un endpoint PHP. La página llama, por ejemplo, a `/api/usuarios`. En desarrollo Vite reenvía `/api` al servidor PHP. En producción se necesita que el servidor web sirva los recursos compilados y dirija `/api` al punto de entrada PHP.

`api.js` utiliza `fetch`, `credentials: 'include'` y `cache: 'no-store'`. Añade `X-CSRF-Token` a las operaciones de escritura. Los controladores responden con `{success, message, data}` o con un error y, cuando corresponde, detalles. Los archivos PDF/XLSX se entregan como respuestas binarias con su tipo MIME y disposición de descarga.

Una respuesta `401` desencadena la limpieza de la identidad frontend y el retorno al login, salvo el tratamiento específico de errores del propio login. `403` significa que el perfil autenticado no tiene permiso. `409` representa conflictos como una revisión obsoleta; `419`, un fallo CSRF; `422`, datos o condiciones inválidas en las operaciones que usan ese código; `423`, bloqueo de estación QR; `429`, limitación de intentos. También existen validaciones que usan el `400` predeterminado de `HttpException`; no todos los errores de formulario retornan `422`.

## 4. Base de datos y relación entre operaciones

El sistema gestiona **registros de estudiantes y asistencia**. Se conservan aquí los nombres técnicos reales, incluido `matriculas`, porque documentan el esquema existente y no describen un módulo institucional de procesos de matrícula.

| Grupo | Tablas | Función real |
|---|---|---|
| Identidad y acceso | `personas`, `usuarios`, `roles` | Datos personales, credenciales, estado y perfil de acceso |
| Estructura escolar | `niveles`, `grados`, `secciones`, `anios_escolares`, `secciones_periodos` | Catálogo base y habilitación de secciones por año |
| Estudiantes y familia | `estudiantes`, `apoderados`, `estudiante_apoderado` | Código propio del estudiante y relación de varios estudiantes/apoderados, con indicador de principal |
| Ubicación académica | `matriculas` | Vinculación del estudiante con sección y año, inicio y fin de vigencia; sirve como referencia histórica de asistencia |
| Organización docente | `tutorias`, `cursos`, `asignaciones_docentes`, `horarios_clase` | Tutorías operativas y relaciones docentes conservadas; la existencia de tablas de cursos no implica un CRUD vigente |
| Jornada | `calendario_escolar`, `configuracion_horarios` | Modalidad por fecha y horarios de ingreso/tolerancia/cierre por nivel y vigencia |
| Asistencia | `asistencias`, `justificaciones` | Estado por vinculación y jornada, autor, método y justificación relacionada |
| QR | `codigos_qr`, `operaciones_qr` | Credenciales QR del estudiante y trazabilidad/idempotencia de operaciones de captura |

```mermaid
erDiagram
    PERSONAS ||--o| USUARIOS : identifica
    ROLES ||--o{ USUARIOS : autoriza
    PERSONAS ||--o| ESTUDIANTES : identifica
    PERSONAS ||--o| APODERADOS : identifica
    ESTUDIANTES ||--o{ ESTUDIANTE_APODERADO : relaciona
    APODERADOS ||--o{ ESTUDIANTE_APODERADO : representa
    NIVELES ||--o{ GRADOS : contiene
    GRADOS ||--o{ SECCIONES : contiene
    SECCIONES ||--o{ SECCIONES_PERIODOS : habilita
    ANIOS_ESCOLARES ||--o{ SECCIONES_PERIODOS : organiza
    ESTUDIANTES ||--o{ MATRICULAS : vincula
    SECCIONES_PERIODOS ||--o{ MATRICULAS : ubica
    MATRICULAS ||--o{ ASISTENCIAS : conserva
    CALENDARIO_ESCOLAR ||--o{ ASISTENCIAS : fecha
    ASISTENCIAS ||--o| JUSTIFICACIONES : justifica
    USUARIOS ||--o{ TUTORIAS : asume
    ESTUDIANTES ||--o{ CODIGOS_QR : dispone
```

El diagrama resume relaciones; los nombres aparecen en mayúsculas para legibilidad. El DDL y sus migraciones son la referencia de las claves y restricciones concretas. No se ejecutó una comparación integral de todas las claves y registros entre una base institucional y el esquema nuevo.

### 4.1. Identidad, unicidad e historial

`personas.numero_documento` es único en el esquema: no permite dos personas con el mismo número aunque se propongan tipos de documento diferentes. `usuarios.username`, la relación de usuario con persona y `estudiantes.codigo_estudiante` también tienen restricciones de unicidad. El código del estudiante es independiente del DNI.

Una sección base se identifica por `secciones.id`; su nombre es único **dentro de su grado** mediante la combinación correspondiente. `A` de primero y `A` de segundo son registros diferentes. La misma sección base puede habilitarse en años distintos con `secciones_periodos`, cuya clave es `(seccion_id, anio_escolar_id)`.

En el esquema con historial, `matriculas.fecha_fin` cierra una vinculación. Una columna generada y su índice limitan las vinculaciones abiertas del mismo estudiante y año. `asistencias` apunta al identificador de esa vinculación, no a una sección deducida de la ubicación actual. Esto permite conservar la sección correspondiente al día de cada asistencia. La unicidad de asistencia por vinculación y jornada, las transacciones y la idempotencia QR cumplen funciones complementarias, no intercambiables.

## 5. Requerimientos de despliegue

### 5.1. Qué exige realmente esta aplicación

El frontend compilado son archivos estáticos; no necesita un proceso Node atendiendo usuarios. PHP necesita PDO MySQL, mbstring, zip, SimpleXML, zlib e iconv. Los reportes e importaciones se construyen en PHP y consumen memoria/CPU durante la solicitud. El importador limita el archivo a 5 MB y sus filas utilizables; los reportes limitan registros y tamaño de matriz. Esas protecciones reducen trabajo excesivo, pero no sustituyen una medición de concurrencia.

El almacenamiento debe contemplar aplicación, base de datos, índices, logs, sesiones, respaldos y margen de crecimiento. Los XLSX se procesan como archivos temporales de carga; no se identificó un repositorio permanente de todos los Excel subidos que justifique dimensionar su almacenamiento indefinidamente.

Las sesiones y el limitador de login usan archivos locales. Una única instancia web simplifica su funcionamiento; escalar horizontalmente requeriría revisar almacenamiento/afinidad de sesiones y limitación de intentos. No se propone introducir esa infraestructura en esta fase.

### 5.2. Alternativa A: VPS, como comparación técnica

Esta alternativa responde a la comparación solicitada; no reemplaza la arquitectura de producción EC2 + RDS establecida previamente.

| Recurso | Mínimo orientativo para demostración | Recomendación inicial para operación pequeña |
|---|---|---|
| CPU | 2 vCPU compartidas | 2 vCPU con margen y medición de uso |
| RAM | 2 GiB si web y base comparten VPS, con baja concurrencia | 4 GiB si web y base comparten equipo; separar base si crecen carga o requisitos |
| Disco | 20–30 GiB SSD, sujeto al tamaño real del respaldo | 40 GiB SSD iniciales, crecimiento supervisado y respaldo fuera del equipo |
| Sistema | Linux LTS mantenido | Linux LTS mantenido con actualizaciones y acceso administrativo restringido |
| Web | Apache con reescritura y PHP | Apache + PHP-FPM/OPcache, límites de procesos según memoria |
| PHP | El código declara 8.1 o superior; no usar ese mínimo como recomendación de seguridad | PHP 8.4 con parches vigentes, previa prueba de compatibilidad |
| Node | Solo para instalar dependencias existentes y compilar | Node 24 LTS o una línea LTS compatible con el bloqueo; puede compilarse fuera del VPS |
| Base | MySQL candidato, después de validar el esquema | MySQL 8.4 candidato; no dar por probada la migración desde MariaDB |
| HTTPS | Certificado válido y renovación | HTTPS obligatorio, redirección HTTP y cookie segura |
| Operación | Logs, almacenamiento temporal y sesiones escribibles por PHP | Backups externos, restauración ensayada, monitoreo y alertas de capacidad |

Son estimaciones de dimensionamiento, **no resultados de una prueba de carga**. Un reporte de decenas de miles de filas o varias importaciones simultáneas puede requerir más recursos. El navegador utiliza su propia cámara y decodifica QR; no hace falta una GPU en el servidor.

PHP 8.2 tiene soporte de seguridad hasta diciembre de 2026 según el calendario oficial; la instalación local 8.2.12 no debe copiarse a producción como versión recomendada. Node recomienda líneas LTS para producción. Fuentes: [versiones soportadas de PHP](https://www.php.net/supported-versions.php), [versiones de Node.js](https://nodejs.org/en/about/previous-releases).

### 5.3. Alternativa B: AWS EC2 + RDS MySQL

La arquitectura objetivo mantiene **aplicación y base íntegramente en AWS**. La computadora local solo puede ser origen de una migración inicial; no será parte del funcionamiento publicado.

```mermaid
flowchart TB
    B[Navegadores] -->|HTTPS 443| E
    subgraph VPC[VPC de SIGAE]
        subgraph PUBLICA[Subred pública]
            E[EC2: Apache, frontend compilado y PHP]
        end
        subgraph PRIVADAS[Grupo de subredes privadas en dos AZ]
            D[(RDS for MySQL; acceso público desactivado)]
        end
        E -->|3306 privado; origen SG de EC2| D
    end
    I[Internet Gateway] --- PUBLICA
```

| Componente | Demostración económica | Inicio recomendado, sujeto a medición |
|---|---|---|
| EC2 | `t3.micro`: 2 vCPU, 1 GiB; compilar fuera y limitar concurrencia PHP | `t3.small`: 2 vCPU, 2 GiB para mayor margen de aplicación |
| EBS | 20 GiB gp3 | 20–30 GiB gp3 y supervisión de ocupación |
| RDS | MySQL 8.4 candidato, `db.t4g.micro`, Single-AZ, almacenamiento inicial compatible | Evaluar `db.t4g.small` si memoria/conexiones/reportes lo requieren |
| Alta disponibilidad | Single-AZ para economía; no equivale a tolerancia a caída de AZ | Multi-AZ solo con presupuesto y necesidad institucional justificados |
| Red | EC2 pública; RDS privada; grupo de subredes en dos zonas | Mismo aislamiento, DNS y reglas mínimas |
| Respaldo | Retención corta y restauración validada antes de usar información real | Política institucional de retención y copia/recuperación probada |

El grupo de subredes de RDS debe cubrir al menos dos zonas en la configuración ordinaria de una VPC, incluso si la instancia es Single-AZ. Esto no convierte la instancia en Multi-AZ. Fuente: [RDS dentro de una VPC](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_VPC.WorkingWithRDSInstanceinaVPC.html).

Reglas propuestas: SG de EC2 con `443` público, `80` solo para redirección/renovación cuando corresponda y administración restringida; SG de RDS con `3306` **exclusivamente desde el SG de EC2**. RDS sin IP pública. No se necesitan NAT Gateway ni balanceador para esta configuración inicial. La base privada no necesita salir a Internet a través de NAT para aceptar conexiones de EC2 dentro de la VPC.

Publicar únicamente los directorios públicos pertinentes: nunca `.env`, `.git`, respaldos SQL, sesiones, fixtures de pruebas ni la raíz completa del repositorio. Configurar HTTPS en EC2, permisos de archivos, usuario de base con privilegios mínimos y protección de secretos fuera de Git. La conexión actual usa PDO con zona explícita `-05:00`, pero no declara opciones de certificado TLS de RDS; esa integración debe validarse y prepararse en una futura fase autorizada, no asumirse ya implementada.

### 5.4. Costos y nivel gratuito

No se accedió a la cuenta AWS: se desconocen fecha de alta, créditos, elegibilidad, región y consumos previos. No se afirma que EC2 o RDS sean gratuitos para esta cuenta.

AWS anuncia para nuevas cuentas elegibles USD 100 iniciales y hasta USD 100 adicionales, con un plan gratuito de hasta seis meses sujeto a sus condiciones. Deben revisarse el plan real y las condiciones de uso antes de crear recursos. Fuentes: [anuncio del programa](https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan/), [condiciones oficiales](https://aws.amazon.com/free/terms/).

Como referencia de presupuesto, una `t3.micro` Linux cuesta USD 0.0104/h en la tabla pública consultada: unas **USD 7.59 por 730 horas**, solo cómputo. Una IPv4 pública a USD 0.005/h añade unas **USD 3.65**. EBS gp3 de 20 GiB, usando la referencia regional de USD 0.08/GiB-mes, añade **USD 1.60**. El subtotal es aproximadamente **USD 12.84 al mes antes de RDS, respaldos, dominio, transferencia, impuestos y otros cargos**. No es el costo total de SIGAE. Fuentes: [EC2 T3](https://aws.amazon.com/ec2/instance-types/t3/), [IPv4 pública](https://aws.amazon.com/vpc/pricing/), [EBS](https://aws.amazon.com/ebs/pricing/).

Para completar la referencia con la base obligatoria, el análisis de despliegue existente verificó en el [catálogo público de RDS para us-east-1](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRDS/current/us-east-1/index.json), publicación `2026-11-13T21:52:33Z`, `db.t4g.micro` MySQL Single-AZ a USD 0.016/h y almacenamiento gp3 a USD 0.115/GB-mes. Son tarifas públicas documentadas, no una cotización personalizada ni un consumo comprobado en la cuenta.

| Escenario sin promociones, región de referencia us-east-1 | Base mensual aproximada | No incluido |
|---|---|---|
| Continuo, 730 h: EC2 t3.micro + RDS t4g.micro + EBS 20 GiB + RDS 20 GB + IPv4 | **USD 26.82** | Backups facturables, transferencia, DNS, impuestos y otros consumos |
| Demostración, 176 h de ambas instancias e IPv4 automática; almacenamiento todo el mes | **USD 9.43** | Mismos extras; detener cómputo no elimina almacenamiento |

El presupuesto ampliado, condiciones y escenarios están desarrollados en `Analisis despliege.md`; no se reescribió ese archivo en esta fase. No extrapolar tarifas entre regiones ni descontar créditos desconocidos. Debe revisarse también la modalidad de créditos CPU de las instancias burstable y confirmar las tarifas vigentes al contratar.

Para demostraciones puede reducirse el tiempo encendido, pero detener RDS no elimina cargos de almacenamiento y tiene límites de duración. No dejar recursos encendidos sin presupuesto/alertas. No se crearon recursos, YAML ni despliegues.

### 5.5. Compatibilidad y condiciones antes de publicar

La base efectiva de pruebas es MariaDB 10.4.32; RDS MySQL 8.4 es un destino candidato, no una compatibilidad ya certificada. Deben validarse importación del respaldo, columnas generadas, índices únicos con valores `NULL`, claves foráneas compuestas, collations, modos SQL y funciones como `DATE_FORMAT`, `GROUP_CONCAT`, `CURRENT_DATE` y `NOW()`.

La restauración debe hacerse primero en una instancia independiente. Revisar cantidades, restricciones, contraseñas hash, identidad/códigos QR y fechas antes del corte. No convertir masivamente horas históricas. PHP usa `America/Lima`, las sesiones PDO `-05:00`; los `TIMESTAMP` y `DATETIME` exigen tratamientos diferentes. El campo de último acceso se guarda expresamente en UTC y se presenta con `America/Lima`. No se ejecutó una restauración MySQL 8.4 ni una prueba remota desde EC2 en esta fase.

## 6. Inicio de sesión: recorrido real

### 6.1. Pantalla pública

El usuario abre la aplicación. `main.js` crea el router, que intenta restaurar sesión con `GET /api/auth/me`. Si no está autenticado, presenta `#/auth/login`. Se solicitan **usuario y contraseña**; no se pide seleccionar un rol. El rol proviene del registro del servidor.

![Pantalla pública de inicio de sesión](img-modo-admin/01-login.png)

**Evidencia 01:** frontend real ejecutado localmente, sin sesión ni credenciales visibles. Se comprobó que carga el formulario y que el backend responde al intento de restauración anónimo con `401`. Esta imagen no demuestra un login válido.

El formulario permite mostrar/ocultar la contraseña y valida campos vacíos. No contiene un flujo público de autorregistro, recuperación por correo ni cambio libre de rol.

![Validación real de campos vacíos en el inicio de sesión](img-modo-admin/14-login-validacion.png)

**Evidencia 14:** se envió el formulario vacío mediante su evento real. Apareció «Completa el usuario y la contraseña.». No se enviaron credenciales y no se actualizó una cuenta.

### 6.2. Envío y validación de credenciales

1. `authService.login()` solicita `GET /api/auth/csrf` y conserva el token en memoria.
2. Envía `POST /api/auth/login` con JSON y cabecera CSRF, manteniendo la cookie.
3. `AuthController::login()` comprueba CSRF, tipos, presencia y longitud de los datos. El usuario se recorta; la contraseña se comprueba con su valor recibido.
4. `LoginLimiter::attempt()` limita intentos por IP y cuenta mediante archivos con bloqueo: 30 por IP y 10 por cuenta durante una ventana de 900 segundos.
5. `User::byUsername()` consulta `usuarios`, `personas` y `roles` con parámetro preparado.
6. `password_verify()` compara contra el hash almacenado. La cuenta debe tener `estado=1` y uno de los tres roles admitidos.
7. Un fallo produce `401` con un mensaje genérico para usuario/contraseña/cuenta no habilitada. No se revela cuál condición falló.
8. Si es válido, se regenera el identificador de sesión, se actualiza el último acceso y se guardan identidad, fecha de autenticación y versión de credenciales en la sesión del servidor.
9. Se devuelve identidad pública y token CSRF, nunca el hash. El frontend mantiene el usuario actual en memoria y navega al inicio correspondiente.

Para Administrador y Auxiliar el inicio es `#/dashboard`; para Docente es `#/mis-secciones`. Una misma pantalla de login sirve a los tres.

```mermaid
sequenceDiagram
    actor A as Administrador
    participant F as LoginPage / authService
    participant P as AuthController
    participant S as Sesión PHP
    participant D as PDO / base
    A->>F: Usuario y contraseña
    F->>P: GET /auth/csrf
    P->>S: Crear o recuperar token
    P-->>F: Token y cookie
    F->>P: POST /auth/login + CSRF
    P->>D: Consultar cuenta, persona y rol
    P->>P: password_verify, estado y limitador
    alt Credenciales válidas
        P->>S: Regenerar identificador y guardar versión
        P->>D: Actualizar ultimo_acceso_en
        P-->>F: Identidad pública + CSRF
        F-->>A: Dashboard de su rol
    else No autorizado
        P-->>F: 401 o validación correspondiente
        F-->>A: Mensaje sin revelar la contraseña
    end
```

![Acceso exitoso con la cuenta sintética de Administrador](img-modo-admin/02-login-admin.png)

**Evidencia 02:** se completó el formulario con la cuenta sintética, sin fotografiar la contraseña. La aplicación abrió el panel y `GET /api/auth/me` devolvió `200` con rol `ADMINISTRADOR`. No se eligió ni alteró el rol para la prueba.

**Estado funcional de esta fase:** formulario, validación vacía, autenticación correcta e identificación de Administrador verificados. Credenciales incorrectas, límite `429` y comparación del identificador de cookie antes/después no se ensayaron; la regeneración de sesión se confirmó por código. No se provocó un bloqueo de cuentas para probar el limitador.

Fuentes: `frontend/src/pages/auth/LoginPage.js`, `frontend/src/services/authService.js`, `backend/app/Controllers/AuthController.php:11`, `backend/app/Models/User.php:28`, `backend/app/Core/LoginLimiter.php`.

## 7. Sesión, identidad y autorización

### 7.1. Cómo se mantiene y revoca el acceso

La autenticación usa una cookie `SIGAE_SESSION` y sesiones PHP en un directorio privado; no se encontró un JWT persistido como mecanismo principal. La cookie es de sesión, `HttpOnly` y `SameSite=Lax`; `Secure` depende de HTTPS o de `SESSION_SECURE=true`. El modo estricto y solo cookies están activados.

En cada petición protegida `AuthMiddleware`:

1. Exige `user_id` en sesión.
2. Aplica el límite ordinario de **8 horas desde `authenticated_at`**, no ocho horas deslizantes desde el último clic.
3. Vuelve a consultar la cuenta: habilitación y rol admitido.
4. Compara `credential_version`, calculada con hash de contraseña, rol y `version_acceso`.
5. Actualiza la actividad de sesión y exige CSRF para métodos de escritura.
6. Aplica el bloqueo de estación cuando corresponde.

Una cuenta deshabilitada/archivada, un cambio de contraseña o rol, o el incremento de `version_acceso` invalida accesos anteriores en su siguiente petición. Volver a activar una cuenta no revive sesiones antiguas porque la versión cambia. Los siete días de retención de archivos de sesión no sustituyen las ocho horas de vigencia ordinaria. Existe una excepción específica para estaciones QR bloqueadas del Auxiliar; no es una ampliación general del acceso administrativo.

### 7.2. Dos capas de autorización

El menú filtra rutas por rol y `HashRouter` rechaza rutas no permitidas. Además, los controladores llaman a `RoleMiddleware`, que primero ejecuta autenticación y después compara el rol con su lista permitida. Varias operaciones sensibles vuelven a validar al actor dentro de una transacción con bloqueo.

Por tanto, **la autorización no depende exclusivamente de ocultar botones**. Una URL o petición construida manualmente atraviesa las validaciones PHP. Se comprobó la falta de autenticación y, con sesión administrativa válida, los rechazos `403` a lector QR, guardado de asistencias y dashboard del Auxiliar. No se inició sesión como Auxiliar/Docente para probar la dirección inversa de los permisos; esa parte sigue fundamentada en código.

| Funcionalidad | Administrador | Auxiliar | Docente |
|---|---|---|---|
| Resumen de su perfil | Sí | Sí | Sí, acotado por tutorías |
| Lista de estudiantes | Sí | Sí, consulta | No como listado general |
| Ficha individual | Sí | Sí | Solo estudiante autorizado de su ámbito; lectura |
| Crear/editar/archivar estudiantes | Sí | No | No |
| Importar estudiantes | Sí | No | No |
| Usuarios/roles/tutorías desde formulario | Sí | No | No |
| Estructura, años, calendario y horarios | Sí | No | No |
| Consulta de asistencias | Sí | Sí | Ámbito docente |
| Guardar asistencias | **No** | Según jornada/reglas | Según jornada, tutorías y reglas |
| Operar lector QR | **No** | Sí | No |
| Administrar credenciales QR del estudiante | Sí | No | No |
| Consultar credencial QR | Sí | Sí | No |
| Reporte general | Sí | No | No |
| Reporte detallado/exportaciones | Sí | Sí | Ámbito docente y filtros limitados |
| PDF de ficha/directorio | Sí | No en esos endpoints | No en esos endpoints |

No existe actualmente un rol operativo `SECRETARIA` en las listas admitidas por autenticación y rutas. Las referencias de requerimientos anteriores a ese perfil no equivalen a un permiso implementado. Los roles efectivos son `ADMINISTRADOR`, `AUXILIAR` y `DOCENTE`.

### 7.3. Protección frente al acceso directo comprobada

![Respuesta real del endpoint de usuarios sin autenticación](img-modo-admin/10-validacion-permisos.png)

**Evidencia 10:** navegación real a `/api/usuarios` sin cookie autenticada. El backend devolvió `401` y «Inicia sesión para continuar.». El estado HTTP se comprobó además con una solicitud independiente; no se infiere solo de la imagen. Esta prueba demuestra protección de autenticación, no un `403` entre perfiles.

Fuentes: `backend/app/Middleware/AuthMiddleware.php`, `RoleMiddleware.php`, `backend/app/Core/Session.php`, `frontend/src/router/index.js`, `frontend/src/router/routes.js`.

## 8. Acceso al panel administrativo y módulos disponibles

El backend devuelve el rol de la cuenta; el frontend lo utiliza para construir layout y navegación. El Administrador dispone de **siete vistas principales**:

| Ruta frontend | Vista | Página principal |
|---|---|---|
| `#/dashboard` | Resumen general | `pages/dashboard/DashboardPage.js` |
| `#/estudiantes` | Registro de estudiantes | `pages/estudiantes/EstudiantesPage.js` |
| `#/usuarios` | Usuarios y docentes | `pages/usuarios/UsuariosPage.js` |
| `#/estructura` | Estructura escolar | `pages/academico/EstructuraPage.js` |
| `#/calendario` | Calendario escolar | `pages/academico/CalendarioPage.js` |
| `#/asistencias` | Asistencias | `pages/asistencias/AsistenciasPage.js` |
| `#/reportes` | Reportes | `pages/reportes/ReportesPage.js` |

Los formularios de usuarios, fichas, importación, QR, configuración de años y horarios son funcionalidades secundarias dentro de estas vistas; no se contabilizan como módulos independientes inexistentes. `#/control-qr` pertenece únicamente al Auxiliar y `#/mis-secciones` al Docente.

![Menú real con los siete módulos habilitados al Administrador](img-modo-admin/04-modulos-admin.png)

**Evidencia 04:** el menú de la sesión sintética contiene exactamente las siete rutas indicadas. Se comprobó su inventario desde los enlaces reales y se recorrieron todas las vistas. La imagen comparte la vista de inicio con las capturas 02/03; permite identificar el menú sin inventar una pantalla de módulos independiente.

## 9. Resumen general del Administrador

### 9.1. Información que calcula

`DashboardPage` solicita `GET /api/dashboard/administrador`; la ruta exige exactamente `ADMINISTRADOR` y `DashboardController` llama a `Dashboard::summary()`.

El panel administrativo presenta:

- **Estudiantes registrados:** cuenta estudiantes con estado diferente de `ELIMINADO`; incluye inactivos. No debe explicarse como cantidad exclusiva de estudiantes activos de hoy.
- **Docentes habilitados:** cuentas con rol Docente y `usuarios.estado=1`.
- **Año escolar vigente:** obtenido de los periodos activos cuyas fechas contienen el día actual; requiere coincidencia única.
- **Asistencia de hoy:** presentes, tardanzas, faltas, justificados y sin registro, cuando la jornada permite calcularlos.
- **Estudiantes por nivel:** Primaria/Secundaria según vinculaciones activas, vigencia y estado del estudiante.
- **Últimos registros:** hasta seis asistencias recientes de la jornada, con identidad académica, estado y método.

El denominador operativo se calcula sobre vinculaciones con estado técnico `MATRICULADO`, estudiante `ACTIVO`, año y vigencia correspondientes. `SIN_REGISTRO = max(0, total operativo − registros existentes)`. No crea asistencias ni convierte una ausencia de registro en `FALTA`.

Sin año único vigente se informa la configuración pendiente. Sin jornada se indica que falta configurarla. Con `SIN_CLASES` no corresponde calcular pendientes de asistencia. La tarjeta global de estudiantes y el resumen de asistencia usan universos diferentes por diseño de sus consultas.

### 9.2. Dependencias y alcance

Tablas: `estudiantes`, `usuarios`, `roles`, `anios_escolares`, `matriculas`, `niveles`, `grados`, `secciones`, `calendario_escolar`, `asistencias`, `personas`; `tutorias` participa en los otros perfiles.

El panel es de consulta; no se identificó en su recorrido una escritura de estadísticas ni un proceso que genere automáticamente faltas por mostrarlo. Fuente: `backend/app/Models/Dashboard.php:12`.

![Panel de Administración con cantidades de la base sintética](img-modo-admin/03-panel-admin.png)

**Evidencia 03:** el endpoint administrativo devolvió `200`: 18 estudiantes registrados globales, 2 docentes habilitados y año 2026. La jornada mostró 2 presentes, 1 tardanza, 1 falta, 2 justificados y 6 sin registro. La interfaz coincidió con la respuesta del backend; 6 registros existentes más 6 sin registro completan el universo operativo de 12, mostrado también como 10 de Primaria y 2 de Secundaria. Son cantidades del fixture, no de la institución. No se realizó una auditoría independiente de cada fila SQL para certificar todos los agregados.

## 10. Registro y gestión de estudiantes

### 10.1. Consulta y filtros

`EstudiantesPage` consume `studentService`, catálogos y listado. Combina búsqueda por nombre/documento/código con año escolar, nivel, grado, sección y discapacidad. Los selectores dependientes se ajustan a la estructura y el listado pagina por bloques de 20.

`Student::listing()` prepara los filtros y une estudiantes, personas y ubicación académica; no basta con que el navegador muestre un selector válido. Los eliminados de la gestión operativa se excluyen. La ficha recoge datos personales, código independiente, discapacidad, apoderados y relaciones académicas conservadas.

### 10.2. Alta manual

El Administrador abre «Registrar estudiante», completa identidad/código y, según formulario, apoderado y ubicación. `POST /api/estudiantes` llega a `StudentController::write('create')`. Se valida el contenido con `StudentInput`, se revisa la coherencia nivel/grado/sección/año y se usa una transacción.

Se rechaza un documento de estudiante ya asociado a una persona y un código duplicado; no se crea una identidad duplicada silenciosamente. La ubicación requiere un año abierto/admisible y una sección habilitada para ese periodo. El apoderado es opcional según la entrada admitida; cuando se proporciona se aplica su validación específica. El alta no genera por sí sola una asistencia de hoy ni implica regenerar códigos QR existentes.

### 10.3. Apoderados

La identidad está en `personas`, el registro de apoderado en `apoderados` y el vínculo en `estudiante_apoderado`. La estructura permite compartir un apoderado entre estudiantes y conservar varias relaciones con indicador de principal.

La búsqueda por documento es administrativa. Si ya existe una persona, se comprueba compatibilidad y se reutiliza cuando corresponde. No se sobreescriben automáticamente datos personales compartidos incompatibles. Para un apoderado manual nuevo se exige teléfono en la resolución correspondiente; no se debe trasladar esa exigencia sin matices a las filas incompletas del importador, que tienen reglas propias.

`apoderados.direccion` es nullable. El backend consulta si existe la columna para compatibilidad con instalaciones anteriores. Un valor vacío no borra una dirección previa y cambiar una dirección compartida requiere comprobar su valor anterior. La ficha, búsqueda y formulario contemplan ese dato en el código actual.

### 10.4. Edición y cambio de sección

`PUT /api/estudiantes?id=...` exige revisión de los datos abiertos y bloquea las filas relevantes. Se conservan los códigos del estudiante durante la edición personal. Si la persona se comparte con usuario o apoderado y se intenta alterar su identidad, se exige revisión, en lugar de modificar otros ámbitos inadvertidamente.

El cambio de sección explícito utiliza `Student::changeSection()`. Requiere soporte de historial, año vigente, vinculación abierta inequívoca y destino habilitado. La fecha efectiva debe ser posterior al inicio, no futura y sin solapamientos. Si ya hay asistencias en la vinculación anterior desde la fecha propuesta, se rechaza el cambio; no se reasignan esas asistencias.

Si es admisible, se cierra la vinculación anterior el día previo y se abre otra. Ejemplo conceptual: un estudiante pasa de `1.º A` a `1.º B` el 10 de junio; las asistencias hasta el 9 continúan referenciando la vinculación de `A`. No se cambia el `seccion_id` histórico para reinterpretarlas todas como `B`.

### 10.5. Desactivación y eliminación lógica

Existen operaciones diferenciadas: desactivar convierte `ACTIVO` en `INACTIVO`; «Eliminar» archiva de la gestión operativa con las protecciones del modelo. No se describen como borrado físico de identidad o historial. Las operaciones exigen revisión y algunas vuelven a validar al Administrador dentro de la transacción. El efecto exacto sobre disponibilidad QR y listados depende de las comprobaciones de estado en los modelos; no se probó una baja en vivo.

### 10.6. Ficha y descargas

La ficha muestra identidad, contacto, apoderados y ubicación/historial académico. El PDF individual se obtiene en `/api/estudiantes/pdf?id=...`, solo Administrador, mediante `DirectoryPdf::student()`. Su existencia no implica que incluya toda la bitácora de asistencias: la base de la ficha es `Student::sheet()`, que agrega información QR al detalle del estudiante.

La consulta docente usa `teacherDetail()` con ámbito validado por tutorías y elimina la revisión de edición; el permiso docente no habilita altas o modificaciones. El Auxiliar consulta estudiantes, pero no puede llamar a endpoints administrativos de escritura o al PDF individual protegido para Administrador.

### 10.7. Credenciales QR y descarga colectiva

El Administrador puede consultar, generar y desactivar credenciales QR desde el estudiante. `QrController::student()` permite lectura a Administrador/Auxiliar y escritura solo al Administrador; `StudentQr` aplica comprobaciones de revisión, estado y actor.

El renderizado/descarga PNG y documentos QR emplea bibliotecas locales del navegador. La descarga colectiva consulta los datos autorizados; no debe confundirse con el permiso para escanear. Gestionar la credencial no habilita `/api/control-qr`, que sigue reservado al Auxiliar.

**Archivos centrales:** `EstudiantesPage.js`, `StudentForm.js`, `StudentDetail.js`, `StudentQrSection.js`, `studentService.js`, `qrDocument.js`, `StudentController.php`, `Student.php`, `StudentInput.php`, `StudentQr.php`, `DirectoryPdf.php`.

![Listado real de estudiantes sintéticos](img-modo-admin/09-otros-modulos.png)

**Evidencia 09:** se abrió el módulo administrativo y su listado autenticado respondió `200`. La consulta general API devolvió 15 estudiantes con sus filtros predeterminados; no se equipara ese universo a los 18 globales del panel.

![Ficha del estudiante de prueba y sus apoderados](img-modo-admin/19-ficha-estudiante.png)

**Evidencia 19:** se abrió «Detalle» sobre un estudiante ficticio y se mostraron datos y apoderados mediante la interfaz real. No se editó la ficha ni se generó/desactivó QR. El PDF de ficha respondió `200`, 10 754 bytes y firma `%PDF-`; se verificó entrega binaria, no su renderizado integral en un visor.

**Estado funcional:** listado, apertura de ficha y respuesta PDF verificados. No se ejecutaron altas, ediciones, cambios de sección, bajas ni gestión QR. Los filtros académicos/discapacidad no se ensayaron exhaustivamente en todas sus combinaciones. No se generaron capturas de datos escolares reales.

## 11. Importador de estudiantes y apoderados

Es una función secundaria del módulo de estudiantes, restringida al Administrador. El recorrido es selección del año → carga XLSX → validación/vista previa → confirmación. La confirmación no debe confundirse con la validación inicial.

`StudentController::import()` comprueba extensión, carga HTTP y máximo de 5 MB, valida el modo y calcula el hash del archivo. `StudentImport` lee el libro con `ZipArchive`/SimpleXML, reconoce formato anterior y nuevo y normaliza las columnas previstas. El nuevo formato interpreta apellidos/nombres separados por coma, sexo `M/F`, documento y código como texto y nivel/grado/sección mediante registros existentes. Hay límites al contenido descomprimido y al número de estudiantes; las columnas no utilizadas no se convierten en nuevas obligaciones.

`StudentImportPlan` distingue crear, reutilizar/conservar, advertir y rechazar. Revisa duplicados dentro del archivo, códigos/documentos incompatibles y apoderados compartidos. Un estudiante nuevo necesita código propio del Excel; no se inventa a partir de DNI. En estudiantes existentes se conserva el código de la base y una diferencia se advierte. La ausencia de apoderado no impide por sí misma importar al estudiante; información incompleta no autoriza crear una identidad por nombres solamente.

Si ya hay principal, se conserva; situaciones ambiguas se muestran para revisión. Un cambio de sección dentro del mismo año produce conflicto en importación, no un traslado automático. La continuidad en otro año conserva identidad, QR e historial.

### 11.1. Vista previa realmente de solo lectura

`Student::importBatch()` abre `START TRANSACTION READ ONLY` en vista previa, construye el plan con consultas y cierra esa transacción. No inserta registros para luego revertirlos. El plan utiliza representaciones internas para simular las acciones pendientes.

El comprobante guardado en sesión vincula actor, archivo, año, revisión y vencimiento de 15 minutos. Confirmar exige ese comprobante. Se vuelve a construir y comparar el plan bajo bloqueos dentro de una transacción; cambios posteriores de identidad, código, apoderados, relaciones o estructura producen conflicto y requieren validar de nuevo. No debe confirmar acciones distintas a las previamente presentadas.

La confirmación es la operación de escritura. No se ejecutó esta fase ni se subieron los Excel institucionales durante esta revisión. La prueba automatizada existente `backend/tests/import-preview-http.mjs` también contiene una edición y una confirmación; **no se ejecutó** como si fuera una prueba inocua de lectura.

![Diálogo del importador abierto sin cargar un archivo](img-modo-admin/20-importador-sin-carga.png)

**Evidencia 20:** el Administrador pudo abrir el diálogo de carga y consultar las instrucciones/selección de año. No se seleccionó un archivo, no se generó vista previa ni se confirmó una importación. Esta captura verifica la apertura del diálogo, no las reglas de procesamiento del Excel.

Fuentes: `StudentController.php:16`, `Student.php:198`, `StudentImport.php`, `StudentImportPlan.php`, `frontend/src/pages/estudiantes/EstudiantesPage.js`.

## 12. Usuarios, docentes, roles y tutorías

### 12.1. Consulta y filtros combinados

La vista `#/usuarios` es exclusiva del Administrador. `GET /api/usuarios/roles` devuelve los tres roles permitidos; `GET /api/usuarios` combina búsqueda, rol, estado y página. La búsqueda considera nombre, usuario, documento y correo. Usa parámetros preparados y escapa comodines SQL para una búsqueda literal.

El filtro predeterminado es **Habilitados**. Su semántica actual es:

| Selección | Consulta efectiva | Presentación |
|---|---|---|
| Habilitados | `u.estado=1` | Cuentas con acceso habilitado |
| Deshabilitados | `u.estado IN (0,2)` | Conserva la distinción «Deshabilitado» / «Archivado» |
| Todos | `u.estado IN (0,1,2)` | Incluye ambos grupos y habilitados |

El backend cuenta los resultados filtrados y limita la página al rango disponible, con 20 filas por página. Las tarjetas superiores de total de cuentas, habilitados y docentes son resúmenes globales del conjunto de estados admitidos; no son el conteo de cada búsqueda filtrada.

El último acceso se devuelve como ISO UTC y `lastAccess()` lo muestra en `America/Lima`. Se conserva «Sin acceso registrado» si no existe. No se solicitó un nuevo login para poblarlo en esta fase.

### 12.2. Creación

El formulario pide identidad personal, usuario, rol, contraseña y confirmación. Puede buscar persona por documento y reutilizarla cuando sea compatible, sin duplicarla ni sobrescribir información compartida contradictoria.

`User::create()` valida el rol permitido, documento, datos personales y contraseña. Utiliza una transacción InnoDB y vuelve a validar al actor Administrador. Los índices de documento/usuario/persona complementan las validaciones. Se almacena `password_hash(..., PASSWORD_DEFAULT)`, no la contraseña en texto plano. La cuenta se crea habilitada.

### 12.3. Edición y contraseña

El detalle incluye identidad, rol, asignaciones, tutorías y una revisión opaca. `PUT /api/usuarios?id=...` bloquea las filas y compara la revisión antes de guardar. Una modificación simultánea produce conflicto.

La contraseña nueva es opcional al editar: campos vacíos conservan el hash. Cuando se cambia, se exige coincidencia, al menos 6 caracteres, máximo 72 bytes y sin byte nulo. Cambiar la propia contraseña exige además la actual y aplica el limitador. El frontend comprueba también bytes, no solo la longitud HTML. No se devuelve el hash al formulario.

Cambiar la propia contraseña destruye la sesión actual y exige volver a entrar. Los demás accesos se invalidan al comprobar la versión de credenciales. No existe recuperación de la contraseña original: únicamente sustitución por una nueva.

Un docente con asignaciones o tutorías conservadas no puede cambiar de rol sin revisar esas relaciones. Si su persona también se comparte con estudiante/apoderado, la modificación personal incompatible queda bloqueada para evitar efectos colaterales.

### 12.4. Activación, desactivación y archivo

El estado `0` deshabilita; `2` archiva mediante «Eliminar»; `1` habilita. No son el mismo valor ni se borran físicamente las relaciones, pero el filtro «Deshabilitados» permite ver ambos y la acción directa «Activar» admite los dos.

El flujo actual de activación es listado → Activar → confirmación → `POST /api/usuarios/activar?id=...` con revisión. `User::activate()` acepta exclusivamente la revisión como contenido, exige estado `0/2` y actualiza **solo** estado y `version_acceso`. Conserva DNI, nombre, contraseña, usuario, rol, tutorías, identificadores e historial. El listado se vuelve a consultar y la cuenta sale del conjunto deshabilitado.

La API conserva un procedimiento anterior `/api/usuarios/reactivar`, que pide otros datos y cambia credenciales/rol/usuario bajo sus validaciones. **No es el endpoint usado por el botón directo actual**. Su permanencia se documenta como superficie de compatibilidad y observación, no como una función nueva que deba implementarse.

La operación `/estado` recibe un booleano y revisión y permite la deshabilitación/habilitación por API. No debe afirmarse que existe un botón independiente visible para cada endpoint: el listado actual usa «Eliminar» para archivar y «Activar» para recuperar. El control mostrado debe diferenciarse de las capacidades de la API.

### 12.5. Protección administrativa y concurrencia

`protectAdmin()` impide desactivar la propia cuenta o retirar el propio rol administrativo. También impide retirar/deshabilitar al último administrador habilitado. Las filas de roles y actores se bloquean en orden dentro de la transacción para serializar cambios; las restricciones no se basan únicamente en un botón desactivado.

El archivado es lógico e incrementa `version_acceso`; la activación también la incrementa, de modo que no devuelve validez a sesiones viejas. Su integridad se fundamenta en el código; no se activó, archivó ni cambió ninguna cuenta en esta fase.

### 12.6. Asignación de roles y tutorías

**No existe un CRUD independiente de roles o permisos.** El catálogo devuelve Administrador, Auxiliar y Docente; el Administrador elige uno en el formulario de cuenta. No se identificaron endpoints para crear roles arbitrarios o editar una matriz de permisos desde la interfaz. La captura 08 corresponde al selector real del formulario, no a un módulo independiente.

Cuando el rol es Docente, el formulario admite configurar tutoría por nivel y año. `syncTutoria()` exige año abierto y no finalizado, sección de Primaria/Secundaria habilitada, coherencia del nivel y ausencia de otro tutor vigente en la sección. También detecta múltiples tutorías activas ambiguas del mismo docente/nivel.

Reasignar finaliza la tutoría anterior con fecha y crea otra; no elimina el historial. Estas tutorías definen el ámbito operativo docente. Las asignaciones por curso aparecen en el detalle/directorio como relaciones conservadas; no existe una página vigente que permita administrar todos los cursos y horarios de clase como un módulo CRUD completo.

### 12.7. Directorio PDF

`GET /api/usuarios/pdf` y el alias `/api/docentes/pdf` exigen Administrador. `User::directory()` aplica búsqueda/estado/rol y obtiene datos de contacto y tutoría vigente para el documento. Limita el directorio a 10 000 registros. `DirectoryPdf::users()` genera la descarga; no precisa un servicio externo de PDF.

Tablas del módulo: `personas`, `usuarios`, `roles`, `tutorias`, `asignaciones_docentes`, `cursos`, `anios_escolares`, `secciones`, `grados`, `niveles`, `secciones_periodos`; se consultan estudiantes/apoderados para proteger identidades compartidas.

Fuentes: `UsuariosPage.js`, `UserForm.js`, `userService.js`, `UserController.php`, `User.php:63`, `User.php:104`, `User.php:144`, `User.php:175`, `User.php:205`, `User.php:296`.

### 12.8. Evidencias funcionales sin guardar modificaciones

![Listado administrativo de cuentas sintéticas y filtro predeterminado](img-modo-admin/05-gestion-usuarios.png)

**Evidencia 05:** la entrada al módulo conservó «Habilitados». Las consultas reales devolvieron 7 habilitados, 20 deshabilitados/archivados y 27 en «Todos». Se comprobó `27 = 7 + 20` y los estados de cada conjunto. Una búsqueda combinada con rol y estado devolvió la cuenta esperada; solicitar página 999 se ajustó a la página 1 del único resultado. Esto verifica filtros y ajuste de página para ese caso, no todas las combinaciones posibles ni navegación de un padrón mayor.

![Formulario real de registro de usuario sin completar ni guardar](img-modo-admin/06-crear-usuario.png)

**Evidencia 06:** se abrió «Registrar usuario» y se cerró sin enviar el formulario. Se comprobó disponibilidad del formulario; no se creó una cuenta.

![Formulario real de edición con contraseña vacía](img-modo-admin/07-editar-usuario.png)

**Evidencia 07:** se abrió la edición de una cuenta sintética y se comprobó que el campo de nueva contraseña estaba vacío. No se guardaron cambios ni se cambió su contraseña.

![Selector de rol Docente y campos opcionales de tutoría](img-modo-admin/08-gestion-roles.png)

**Evidencia 08:** se comprobaron las tres opciones del selector y se eligió Docente en un formulario nuevo sin guardar. Aparecieron los campos de tutoría. La imagen se obtuvo desplazando normalmente el formulario hasta el selector; no se alteró el diseño ni el rol de una cuenta.

![Filtro deshabilitados con acciones de activación](img-modo-admin/17-usuarios-deshabilitados.png)

**Evidencia 17:** el filtro «Deshabilitados» mostró 20 resultados con 20 botones «Activar». El backend excluyó estados habilitados en esa respuesta.

![Confirmación real de activación abierta y cancelada](img-modo-admin/18-confirmacion-activar.png)

**Evidencia 18:** se abrió la confirmación directa para una cuenta sintética y se cerró sin confirmar. No se solicitó nuevamente DNI/nombre y no se reactivó ninguna cuenta. La escritura y la salida posterior del filtro deshabilitados permanecen sin probar.

El directorio PDF respondió `200`, tipo `application/pdf`, 6 102 bytes y firma `%PDF-`. La revisión comprobó generación/entrega HTTP, no abrió visualmente cada página del PDF.

## 13. Estructura escolar y años

El objetivo de `#/estructura` es organizar la oferta de secciones por año sin reconstruir las identidades históricas. `AcademicController` exige Administrador en lectura y escritura. `Academic` usa una lista cerrada de recursos, validaciones de IDs y transacciones.

### 13.1. Niveles, grados y secciones

La interfaz utiliza la estructura institucional de Primaria y Secundaria, con seis y cinco grados respectivamente. No es un editor libre de cualquier catálogo académico. La configuración principal permite A/B o Única por grado, con exclusión entre Única y A/B.

Se consulta el año y su configuración. Copiar desde un año anterior prepara una propuesta en el formulario; necesita guardarse para persistir. Al guardar, `configureSections()` valida la revisión y la estructura de once grados, crea o reutiliza la sección base y habilita/deshabilita `secciones_periodos`. La misma `A` del mismo grado se reutiliza entre años; no se crea una nueva identidad de sección para cada año.

Se bloquea retirar configuraciones con relaciones históricas relevantes. La pantalla no elimina el grado o la sección base para resolver un cambio visual. Los nombres legados que estén fuera de A/B/Única requieren análisis de datos; no se deben renombrar automáticamente por esta documentación.

### 13.2. Años escolares

El Administrador consulta/crea/edita periodos mediante `/api/academico/anios_escolares`. El modelo valida año, fechas ordenadas y estado, y protege relaciones históricas al intentar reinterpretar periodos con información utilizada. Crear un año no copia automáticamente todos los estudiantes, no genera el calendario completo ni garantiza un periodo vigente único.

Los módulos usan la configuración de vigencia; no basta el número del año mostrado en un selector. `CurrentSchoolYear` exige un único periodo activo que contenga hoy y cuyo número coincida con el año calendario actual para los procesos que lo utilizan.

### 13.3. Recursos que no se deben prometer

Aunque el modelo conserva nombres de recursos y tablas como cursos/asignaciones, las rutas actuales de gestión académica registran secciones, años, calendario y configuración de horarios. La existencia de métodos internos o tablas no demuestra una API ni una interfaz habilitada. No existe actualmente un módulo administrativo completo de carga académica por cursos en la navegación revisada.

Fuentes: `EstructuraPage.js`, `academicService.js`, `AcademicController.php`, `Academic.php:95`, `Academic.php:143`, `Academic.php:201`, `Academic.php:242`; tablas `niveles`, `grados`, `secciones`, `secciones_periodos`, `anios_escolares` y sus dependencias históricas.

![Configuración de los once grados de la estructura escolar](img-modo-admin/15-estructura-escolar.png)

**Evidencia 15:** la vista autenticada cargó tablas de Primaria/Secundaria con 11 filas de grados. No se cambiaron casillas ni se guardó configuración.

![Consulta de años escolares existentes en la base de pruebas](img-modo-admin/21-anios-escolares.png)

**Evidencia 21:** se abrió la pestaña de años y se consultó su listado real. No se creó, cerró ni modificó un periodo.

## 14. Calendario escolar y horarios de ingreso

Son dos vistas dentro de `#/calendario`, no dos permisos nuevos. Ambas exigen Administrador.

### 14.1. Calendario

El Administrador elige año/mes, consulta jornadas y configura fecha, modalidad y motivo. Las modalidades admitidas son `PRESENCIAL`, `VIRTUAL` y `SIN_CLASES`. El backend exige que la fecha pertenezca al periodo; la fecha tiene unicidad global en el esquema y no puede pertenecer simultáneamente a dos años.

«Generar calendario» agrega fechas faltantes del intervalo: lunes a viernes presenciales y fines de semana sin clases. Conserva fechas ya configuradas, incluidos cambios por feriados/suspensiones. No identifica feriados oficiales desde una integración externa ni supone que todos los días existentes deban sobreescribirse.

Una jornada con asistencias está protegida frente a cambios que reinterpretarían fecha/año/modalidad. Sin clases no implica generar faltas. La consulta muestra solo las fechas configuradas y sus cantidades; el mes se compone visualmente también con días «Sin configurar».

### 14.2. Horarios

Permite nivel, fecha inicial/final de vigencia y horas de entrada, tolerancia y cierre. El modelo valida `entrada <= tolerancia < cierre`, fechas dentro del año y ausencia de solapamiento para el nivel. Protege configuraciones utilizadas al intentar cambios históricos incompatibles.

La interfaz explica el efecto conceptual del horario. **Este módulo configura el cierre; no ejecuta un cierre automático ni un cron de faltas.** No se encontró un proceso administrativo de planificación que justifique afirmar que las faltas se generan automáticamente a esa hora.

Tablas: `calendario_escolar`, `configuracion_horarios`, `anios_escolares`, `niveles`, `asistencias` y vínculos usados al evaluar historial. Fuentes: `CalendarioPage.js`, `Academic::generateCalendar()`, `Academic::dayRules()`, validación/guardado de `Academic`.

![Consulta real del calendario escolar de pruebas](img-modo-admin/16-calendario-escolar.png)

**Evidencia 16:** la vista seleccionó un año y mostró su calendario configurado. No se abrió una jornada para guardarla ni se ejecutó «Generar calendario».

![Consulta de horarios de ingreso por nivel](img-modo-admin/22-horarios-ingreso.png)

**Evidencia 22:** la pestaña cargó «Horarios configurados» con la información existente. Se verificó consulta, no guardado, detección de solapamientos en ejecución ni cierre automático.

## 15. Consulta de asistencias desde Administración

El Administrador puede consultar listas de Primaria y Secundaria mediante filtros por año, fecha, nivel, grado, sección, estado y estudiante. El backend resuelve el contexto de jornada, estructura y ámbito y obtiene información del registro y su autor. El detalle muestra estado, método, hora de ingreso, creación, actualización y justificación, cuando existen.

El dato «Sin registro» procede de la ausencia de asistencia, no es una falta guardada. El estado técnico `PENDIENTE` usado en presentación/filtro no debe confundirse con una operación QR offline todavía en la cola local. Esa cola aún no constituye un registro confirmado del backend.

### 15.1. Límite real del Administrador

`AttendanceController::read()` admite Administrador, Auxiliar y Docente. **`save()` admite únicamente Auxiliar y Docente.** Además, `Attendance::permissions()` devuelve las condiciones de edición según rol, modalidad, sección, fecha y horarios. El Administrador ve consulta, no botones de marcación autorizada.

Justificar una falta forma parte de los flujos de asistencia permitidos a otros perfiles y de sus reglas; no se identificó un endpoint que otorgue al Administrador una facultad de justificar por ser administrador. Consultar la justificación sí forma parte del detalle.

No se registró ni corrigió asistencia para probar esta pantalla. La lectura administrativa se abrió sin error y se comprobó que los controles de guardado no estaban visibles. Un `POST /api/asistencias` autenticado como Administrador, con CSRF válido, respondió `403` antes de procesar una escritura.

![Vista de asistencias del Administrador en modo consulta](img-modo-admin/23-asistencias-consulta.png)

**Evidencia 23:** se muestran filtros y datos de consulta con la sesión sintética. No se marcaron alumnos ni se modificaron estados.

![Restricción de acceso del Administrador al lector QR](img-modo-admin/24-permiso-rol-admin.png)

**Evidencia 24:** al navegar a `#/control-qr`, el router mostró «Acceso denegado». Se verificó también que `GET /api/control-qr` devolvió `403`, al igual que el intento de consultar `/api/dashboard/auxiliar`. Esta evidencia sí comprueba autorización con una sesión válida, además de la prueba anónima de la captura 10.

Tablas: `asistencias`, `justificaciones`, `matriculas`, `calendario_escolar`, `configuracion_horarios`, `estudiantes`, `personas`, `usuarios`, `roles`, `secciones`, `grados`, `niveles`, `anios_escolares`, `tutorias`. Fuentes: `AsistenciasPage.js`, `attendanceService.js`, `AttendanceController.php`, `Attendance.php:61`, `Attendance.php:79`, `Attendance.php:123`.

## 16. Reportes y exportaciones

### 16.1. Consulta

El Administrador usa formato **general o detallado**. Auxiliar y Docente están limitados al detallado por el backend; el Docente además se acota por tutorías y no puede añadir filtros de estudiantes/secciones arbitrarios.

El código actual ofrece periodos **diario, mensual y rango de fechas**. No hay un selector bimestral con calendario bimestral institucional implementado; un rango de dos meses no equivale a esa funcionalidad. Para Administrador se conservan filtros de nivel, grado, sección, estado y búsqueda por nombre/DNI/código.

`AttendanceReport::filters()` valida año vigente, intervalo, máximo de 366 días y pertenencia al periodo escolar, así como coherencia entre nivel/grado/sección. El mensual ajusta límites al mes y al año escolar. **Los reportes están restringidos actualmente al año vigente**, incluso para el Administrador; no debe prometerse consulta libre de todos los años cerrados.

### 16.2. Información y fórmulas

El reporte general muestra resumen, distribución por estados, barras por fecha, agrupación académica y detalle. Utiliza `PRESENTE`, `TARDANZA`, `FALTA`, `JUSTIFICADO`; normaliza alias históricos como `PUNTUAL`/`AUSENTE` al leer sin reescribirlos.

Los registros se relacionan por `asistencias.matricula_id` y su jornada. El filtro respeta inicio/fin de vinculación, de modo que un cambio de sección no reasigna las asistencias anteriores. La matriz detallada usa ese identificador para ubicar estados por día y sección. Una celda vacía no es `F`; un día no lectivo puede aparecer como `SC`.

El porcentaje por grupo implementado es:

```text
100 × (cantidad PRESENTE + cantidad TARDANZA) / cantidad de registros existentes del grupo
```

Con denominador cero se devuelve `null`. No es un porcentaje de puntualidad: incluye tardanzas como asistencia. Tampoco es cobertura sobre asistencias esperadas. Un filtro por estado cambia el conjunto de registros y, por tanto, la interpretación del porcentaje. Los estados históricos no reconocidos pueden permanecer en el total y producir avisos; no se debe presentar el resultado como una normalización perfecta de cualquier dato legado.

Un porcentaje sobre asistencias esperadas necesitaría definir calendario lectivo, vigencias, estudiantes considerados y tratamiento institucional de justificaciones/ausencias de registro. No se cambió ninguna fórmula ni se dedujo que falta de registro equivalga a falta.

Hay límites de 30 000 registros, 3 000 filas de padrón y extensión de matriz. El resumen puede deduplicar estudiantes por identidad mientras que el padrón contiene vinculaciones históricas; no confundir «estudiantes únicos» con cantidad de filas de sección.

### 16.3. Descargas Excel/PDF

`GET /api/reportes/excel` y `/api/reportes/pdf` reconstruyen el reporte con los mismos filtros y rol. Exigen que la revisión coincida con la consulta previa y rechazan datos cambiados o ausencia de registros. El frontend deshabilita descargas si cambian los filtros hasta volver a consultar.

`ReportWorkbook` construye XLSX con ZIP/XML y `ReportPdf` produce PDF. `ReportMatrix` comparte la organización del detalle. Las descargas no insertan estadísticas ni cambian asistencias.

![Filtros reales de reportes con el rol Administrador](img-modo-admin/25-reportes-admin.png)

**Evidencia 25:** se abrió el módulo y se consultó su catálogo autenticado. Se comprobó la disponibilidad del formato administrativo y filtros; no se guardó configuración.

![Resultado de un reporte general sobre el año del fixture](img-modo-admin/26-reportes-resultados.png)

**Evidencia 26:** se consultó el rango del año 2026 de la base de pruebas. El backend devolvió 8 registros y la interfaz mostró el consolidado. Se recibieron PDF de 6 252 bytes y XLSX de 3 368 bytes, ambos `200`, con los tipos MIME y firmas iniciales correctos (`%PDF-` / ZIP `PK`). Se enviaron los mismos filtros y revisión que en la consulta. Una solicitud de PDF con revisión inválida devolvió `409`. No se abrieron los binarios en visores externos ni se auditó cada celda/página; esa validación visual y de contenido queda pendiente. Tampoco se ensayó el formato detallado en esta ampliación.

Tablas: `asistencias`, `matriculas`, `calendario_escolar`, `estudiantes`, `personas`, `secciones`, `grados`, `niveles`, `anios_escolares`, `justificaciones`; `tutorias` al restringir Docente. Fuentes: `ReportesPage.js`, `reportService.js`, `ReportController.php`, `AttendanceReport.php`, `ReportWorkbook.php`, `ReportPdf.php`, `ReportMatrix.php`.

## 17. Seguridad transversal, validaciones y errores

| Control | Implementación observada | Límite de la comprobación |
|---|---|---|
| Autenticación | Sesión PHP; identidad validada por cuenta en cada petición | `401` anónimo comprobado en vivo |
| Autorización | Listas de rol en controladores y comprobaciones de actor en operaciones sensibles | Verificados `403` con sesión Administrador; no se iniciaron otros perfiles |
| CSRF | Token de sesión y cabecera para escritura, incluido login/logout | Login y logout válidos verificados; no se ensayó rechazo por token inválido |
| Contraseñas | `password_hash`/`password_verify`; nunca recuperables como texto | Revisión de código; no se sustituyeron contraseñas |
| SQL | Parámetros preparados; listas cerradas para recursos dinámicos; escape de comodines de búsqueda | No equivale a auditoría completa de inyección de todo el producto |
| XSS | `escapeHtml`, `textContent` y adaptación de mensajes antes de mostrarlos | No se hizo campaña de payloads persistentes |
| Concurrencia | Revisiones, transacciones, `FOR UPDATE` y conflictos `409` | No se hicieron dos escrituras concurrentes en esta fase |
| Integridad histórica | Bajas lógicas, vínculos con vigencia y referencias de asistencia | No se ejecutaron cambios históricos ni comparación de todas sus filas |
| Sesión segura | Cookie HttpOnly/SameSite y Secure en HTTPS; regeneración; versión de credenciales | Restauración tras recarga y logout verificados; no se validó HTTPS, expiración de 8 h ni cambio de versión |
| Errores | Excepciones HTTP controladas; error inesperado genérico y registro servidor | No se provocaron fallos deliberados de base |
| Cargas | Límites y validaciones XLSX; vista previa separada de confirmación | No se subieron archivos reales ni maliciosos |

`backend/public/index.php` agrega `Cache-Control: no-store` y `X-Content-Type-Options: nosniff`. Las excepciones inesperadas no devuelven el stack al usuario. Esto no demuestra que ya estén configurados CSP, HSTS, políticas del servidor web, auditoría centralizada o una prueba de penetración: deben comprobarse en el entorno publicado.

La clave QR y las credenciales se obtienen de configuración privada; no se incluyen valores en este documento. Cualquier publicación debe conservar la separación entre directorio público y archivos privados. No se debe usar una cuenta `root` remota como usuario operativo por el hecho de que exista localmente.

## 18. Cierre de sesión y regreso mediante el navegador

El Administrador abre el menú de perfil del encabezado y pulsa «Cerrar sesión». `Header.js` llama a `authService.logout()`, que envía `POST /api/auth/logout` con cookie y CSRF.

`AuthController::logout()` valida la sesión, llama a `Session::destroy()` y responde confirmación. `Session::destroy()` vacía el estado, expira la cookie y destruye la sesión del servidor. El frontend solo después de la respuesta limpia el usuario y CSRF de memoria y dispara `sigae:logged-out`; el router cierra la página y muestra login. Si la petición falla, muestra el error en el encabezado: no se debe declarar que el servidor cerró sesión sin confirmación.

Una petición protegida posterior ya no tiene una sesión válida y debe devolver `401`. Volver por el historial del navegador no sustituye esa comprobación: el router exige identidad y los endpoints autentican de nuevo. El uso de `no-store` ayuda a evitar datos almacenados, pero no constituye prueba de que cada navegador jamás muestre una imagen transitoria de una página anterior.

![Sesión administrativa restaurada tras recargar la aplicación](img-modo-admin/11-sesion-admin.png)

**Evidencia 11:** se recargó la página autenticada. El layout se recuperó y `GET /api/auth/me` devolvió `200` con Administrador. Se comprobó persistencia a través de recarga, no la duración máxima de ocho horas.

![Pantalla de acceso después del cierre de sesión real](img-modo-admin/12-cierre-sesion.png)

**Evidencia 12:** se pulsó «Cerrar sesión» en el menú real. La aplicación volvió al login y las consultas posteriores a `/api/auth/me` y `/api/usuarios` devolvieron `401`. No se utilizó una redirección manual como sustituto del logout.

![Intento anónimo real de entrar al módulo de usuarios](img-modo-admin/13-acceso-restringido.png)

**Evidencia 13:** después del logout real se navegó directamente a `#/usuarios`. Se comprobó que el hash terminó en `#/auth/login` y apareció el formulario. Se sustituyó la evidencia anónima inicial por esta captura del recorrido posterior al cierre. No se pulsó el botón Atrás del navegador para ensayar un caso separado de historial/BFCache.

## 19. Inventario de endpoints principales y responsables

Los permisos se resumen para Administración; una fila no implica que todos sus métodos estén permitidos a los demás perfiles. El archivo de registro es `backend/routes/api.php`.

| Método y ruta | Responsable | Uso y restricción relevante |
|---|---|---|
| `GET /api/health` y `/health` | Cierre en rutas | Estado HTTP público; no comprueba todas las consultas de negocio |
| `GET /api/auth/csrf` | `Session` | Token de sesión para solicitudes protegidas |
| `POST /api/auth/login` | `AuthController` | Verifica cuenta/contraseña, actualiza último acceso y crea sesión |
| `GET /api/auth/me` | `AuthController`, `AuthMiddleware` | Restaura identidad y comprueba vigencia |
| `POST /api/auth/logout` | `AuthController`, `Session` | Invalida sesión con CSRF |
| `GET /api/dashboard/administrador` | `DashboardController`, `Dashboard` | Resumen exclusivo del perfil |
| `GET /api/usuarios/roles` | `UserController`, `User` | Catálogo fijo; no CRUD de roles |
| `GET /api/usuarios` | `UserController`, `User` | Listado filtrado y paginado |
| `GET /api/usuarios/detalle`, `/persona`, `/recuperacion` | `UserController`, `User` | Detalle por ID, búsqueda de persona y detalle que admite archivo |
| `POST/PUT /api/usuarios` | `UserController`, `User` | Crear/editar con validaciones, rol y revisión |
| `POST /api/usuarios/estado`, `/eliminar`, `/activar` | `UserController`, `User` | Estado, archivo y activación directa; no borrado físico |
| `POST /api/usuarios/reactivar` | `UserController`, `User` | Flujo anterior conservado; diferente de activación directa |
| `GET /api/usuarios/pdf` | `UserController`, `DirectoryPdf` | Directorio filtrado |
| Rutas homólogas `/api/docentes` | `UserController`, `User` | API de compatibilidad acotada a Docente, no un nuevo menú separado |
| `GET /api/estudiantes`, `/catalogos`, `/detalle` | `StudentController`, `Student` | Listado, dependencias y ficha autorizada |
| `POST/PUT /api/estudiantes` | `StudentController`, `StudentInput`, `Student` | Alta/edición administrativa |
| `POST /api/estudiantes/desactivar`, `/eliminar` | `StudentController`, `Student` | Estado o baja lógica con revisión |
| `GET /api/apoderados/buscar` | `StudentController`, `Student` | Resolución de identidad compatible por documento |
| `POST /api/estudiantes/importar` | `StudentController`, `StudentImport`, `StudentImportPlan` | Validar o confirmar; solo Administrador |
| `GET /api/estudiantes/pdf` | `StudentController`, `DirectoryPdf` | Ficha individual, solo Administrador |
| `GET /api/estudiantes/qr` | `QrController`, `StudentQr` | Consulta de credencial |
| `POST /api/estudiantes/qr/generar`, `/desactivar` | `QrController`, `StudentQr` | Administración QR, solo Administrador |
| `GET /api/academico/catalogos` | `AcademicController`, `Academic` | Catálogos y revisiones de estructura |
| `GET/POST/PUT /api/academico/secciones` | `AcademicController`, `Academic` | Ruta académica genérica; revisar alcance frente al configurador principal |
| `POST /api/academico/secciones/configurar` | `AcademicController`, `Academic` | Configuración completa por año/grados |
| `GET/POST/PUT /api/academico/anios_escolares` | `AcademicController`, `Academic` | Gestión de periodos |
| `GET/POST/PUT /api/academico/calendario_escolar` | `AcademicController`, `Academic` | Jornadas |
| `POST /api/academico/calendario_escolar/generar` | `AcademicController`, `Academic` | Fechas faltantes; conserva existentes |
| `GET/POST/PUT /api/academico/configuracion_horarios` | `AcademicController`, `Academic` | Horario por nivel/vigencia |
| `GET /api/academico/{recurso}/detalle` | `AcademicController`, `Academic` | Detalle de cada recurso registrado |
| `GET /api/academico/jornada` | `AcademicController`, `Academic` | Reglas de una fecha y nivel |
| `GET /api/asistencias`, `/catalogos` | `AttendanceController`, `Attendance` | Consulta administrativa |
| `POST /api/asistencias` | `AttendanceController`, `Attendance` | **No permitido al Administrador** |
| `GET /api/reportes/catalogos`, `/api/reportes` | `ReportController`, `AttendanceReport` | Filtros, permisos, resumen/detalle |
| `GET /api/reportes/excel`, `/pdf` | `ReportController`, generadores | Mismos datos/ámbito y revisión vigente |
| `GET/POST /api/control-qr` | `QrController`, `Attendance` | **Solo Auxiliar**; no módulo operativo del Administrador |
| `POST /api/auth/qr-station`, `/qr-unlock` | `AuthController` | **Solo Auxiliar**; bloqueo/desbloqueo de estación |

Los parámetros `id` se reciben en query en las operaciones indicadas; las revisiones y datos se reciben en el cuerpo JSON, salvo el formulario multipart de importación. Los nombres de rutas son contratos reales; no se renombraron por terminología de interfaz.

## 20. Pruebas realizadas y evidencias

### 20.1. Procedimiento real

Se levantaron procesos temporales del frontend y backend con sus dependencias ya instaladas, conservando configuración y código. La conexión PDO se dirigió por variable de proceso a una base aislada existente. Se consultaron metadatos y, tras autorizarse el login de prueba, registros sintéticos mediante las páginas y API reales. No se consultó la base institucional para producir capturas.

Las solicitudes anónimas y autenticadas se hicieron contra el mismo proxy `/api` que usa la aplicación. Chrome se ejecutó con un perfil temporal nuevo. El login se realizó mediante el formulario normal; no se recuperaron cookies ajenas. Las interacciones de interfaz utilizaron los eventos del formulario y navegación reales; no se alteraron HTML, estilos ni respuestas de la API para producir evidencia. El recorrido incluyó aserciones sobre estados HTTP, valores, opciones y condiciones de interfaz, además de capturas.

### 20.2. Registro de resultados

| Prueba | Captura | Resultado | Observaciones |
|---|---|---|---|
| Inicio de frontend y backend | `01-login.png` | **Verificado** | Vite y PHP atendieron localmente; no implica pruebas de todos los módulos |
| `GET /api/health` | — | **Verificado** | HTTP `200`; endpoint público de estado |
| Conexión PDO a base aislada | — | **Verificado** | `SELECT VERSION()`, zona y metadatos respondieron; 22 tablas |
| Zona de conexión PDO | — | **Verificado** | `@@session.time_zone = -05:00` |
| Mostrar pantalla de acceso | `01-login.png` | **Verificado** | Formulario real, sin datos sensibles |
| Validación del login vacío | `14-login-validacion.png` | **Verificado** | Mensaje «Completa el usuario y la contraseña.» |
| Inicio de sesión correcto de Administrador | `02-login-admin.png` | **Verificado** | Login sintético autorizado; `/auth/me` respondió `200`, rol Administrador |
| Login incorrecto y límite de intentos | — | **No verificado** | No se enviaron credenciales incorrectas ni se provocó bloqueo |
| Identificación real del rol autenticado | `02-login-admin.png` | **Verificado** | El servidor identificó `ADMINISTRADOR`; no se eligió el rol desde el login |
| Panel y cantidades administrativas | `03-panel-admin.png` | **Verificado** | API `200` y valores coincidentes con interfaz; no auditoría independiente de todas las filas SQL |
| Menú y navegación de los siete módulos | `04-modulos-admin.png` | **Verificado** | Se comprobó inventario de enlaces y se abrió cada vista |
| Rutas anónimas de usuarios | `13-acceso-restringido.png` | **Verificado** | `#/usuarios` redirige a `#/auth/login` |
| `GET /api/auth/me` sin sesión | — | **Verificado** | HTTP `401` |
| `GET /api/usuarios` sin sesión | `10-validacion-permisos.png` | **Verificado** | HTTP `401` y mensaje de autenticación |
| `GET /api/academico/catalogos` sin sesión | — | **Verificado** | HTTP `401` |
| `GET /api/estudiantes` sin sesión | — | **Verificado** | HTTP `401` |
| `GET /api/reportes` sin sesión | — | **Verificado** | HTTP `401` |
| `GET /api/control-qr` sin sesión | — | **Verificado** | HTTP `401`; no demuestra todavía rechazo por rol autenticado |
| Auxiliar/Docente intentan administrar usuarios | — | **No verificado** | Listas de roles PHP revisadas; falta prueba `403` con sesiones válidas |
| Administrador intenta lector QR o guardar asistencia | `24-permiso-rol-admin.png` | **Verificado** | API `403` para QR, POST de asistencia y dashboard Auxiliar; router deniega QR |
| Listado, estados y filtros combinados de usuarios | `05-gestion-usuarios.png`, `17-usuarios-deshabilitados.png` | **Verificado** | 7 habilitados, 20 deshabilitados/archivados, 27 total; caso combinado por rol/búsqueda y ajuste de página |
| Apertura de formulario de alta/edición | `06-crear-usuario.png`, `07-editar-usuario.png` | **Verificado** | Se abrieron y cerraron sin guardar; contraseña de edición vacía |
| Selector de rol y campos de tutoría | `08-gestion-roles.png` | **Verificado** | Tres roles; Docente revela campos en borrador, sin asignar un rol persistente |
| Confirmación de activación directa | `18-confirmacion-activar.png` | **Verificado** | Abierta y cancelada, sin volver a pedir identidad |
| Guardar altas/ediciones/activaciones de cuentas | — | **No verificado** | La autorización cubre login, no cambios de cuentas |
| Directorio PDF de usuarios | — | **Verificado** | HTTP `200`, MIME y firma PDF, 6 102 bytes; sin inspección visual de páginas |
| Protección del último administrador | — | **No verificado** | Código y bloqueos revisados; no se ensayó escritura de estado |
| CRUD independiente de roles/permisos | — | **No aplica** | No existe; sí asignación de los tres roles en formulario |
| Listado de estudiantes y apertura de ficha | `09-otros-modulos.png`, `19-ficha-estudiante.png` | **Verificado** | API `200` y modal con datos ficticios; combinaciones de filtros no ensayadas exhaustivamente |
| Respuesta PDF de ficha de estudiante | — | **Verificado** | HTTP `200`, firma PDF y 10 754 bytes; no renderizado integral |
| Apertura del diálogo de importación | `20-importador-sin-carga.png` | **Verificado** | Sin archivo seleccionado ni subido |
| Importación XLSX y vista previa | — | **No verificado** | Simulación de solo lectura analizada; no se subieron archivos ni confirmó importación |
| Consulta de estructura y años | `15-estructura-escolar.png`, `21-anios-escolares.png` | **Verificado** | 11 filas de grados y listado de años, sin guardar |
| Consulta de calendario y horarios | `16-calendario-escolar.png`, `22-horarios-ingreso.png` | **Verificado** | Ambas pestañas cargaron datos existentes, sin configurar ni generar fechas |
| Consulta de asistencias administrativa | `23-asistencias-consulta.png` | **Verificado** | Sin error y controles de guardado ocultos; POST denegado por backend |
| Reporte general y respuestas PDF/XLSX | `25-reportes-admin.png`, `26-reportes-resultados.png` | **Verificado** | 8 registros; PDF/XLSX `200`, MIME y firmas; revisión inválida rechazada con `409` |
| Contenido integral y renderizado de exportaciones | — | **No verificado** | No se abrieron en Excel/visor PDF ni se auditó cada celda/página |
| Formato detallado y todas las combinaciones de reportes | — | **No verificado** | Ampliación centrada en reporte general del fixture |
| Cierre automático de asistencia desde calendario | — | **No aplica** | Se configura la hora; el cierre automático no está implementado en ese módulo |
| Restauración de sesión tras recargar | `11-sesion-admin.png` | **Verificado** | Conserva identidad administrativa y `/auth/me` `200` |
| Expiración 8 h y revocación por cambio de cuenta | — | **No verificado** | No se esperaron 8 h ni se cambió una cuenta |
| Logout y acceso después de logout | `12-cierre-sesion.png`, `13-acceso-restringido.png` | **Verificado** | Logout real; `/auth/me` y `/usuarios` pasan a `401`; ruta protegida vuelve al login |
| Regreso por botón Atrás/BFCache | — | **No verificado** | Se probó acceso directo después de salir, no ese caso de navegador separado |
| Excepciones JavaScript de los recorridos ejecutados | — | **Verificado** | CDP no notificó excepciones de ejecución en el recorrido público ni autenticado; `401`/`403` esperados no son fallos |
| Compatibilidad MySQL 8.4 / AWS | — | **No verificado** | No se restauró en RDS ni se desplegó |

**Fallidos funcionales:** no fallaron las aserciones de los casos públicos y autenticados ejecutados. Esto no permite extrapolar que todas las operaciones no ejecutadas sean correctas. El bloqueo previo de una herramienta de revisión fue una limitación del procedimiento de acceso, no un error funcional de SIGAE; el login normal autorizado permitió completar este recorrido.

### 20.3. Qué no se ejecutó y por qué

No se ejecutó `npm test`: el test del proyecto requiere crear y poblar una base aislada, contrario a la prohibición de modificar tablas/registros en esta fase. Tampoco los scripts HTTP de cambios, que crean/actualizan cuentas, asistencias o importaciones. No se compiló para regenerar `dist`, no se instalaron bibliotecas ni se crearon archivos de pruebas en el repositorio.

El login sintético y las capturas autenticadas ya se completaron con la autorización recibida. Lo pendiente incluye guardados de negocio, sesiones de otros perfiles, expiración/revocación, rechazo CSRF, formato detallado y revisión integral de exportaciones. Probar las escrituras de negocio requeriría un alcance adicional autorizado sobre una base independiente. No se extiende el permiso de login para activar usuarios, importar estudiantes ni cambiar asistencias.

### 20.4. Consultas de diagnóstico utilizadas

Consultas de solo lectura sobre la base aislada y su esquema, sin valores personales:

```sql
SELECT VERSION();
SELECT @@session.time_zone;

SELECT TABLE_NAME
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
ORDER BY TABLE_NAME;

SELECT COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'apoderados'
  AND COLUMN_NAME = 'direccion';

SELECT COLUMN_NAME, EXTRA, GENERATION_EXPRESSION
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'tutorias'
  AND COLUMN_NAME = 'vigente';
```

No se ejecutó un hash de todos los registros ni un contraste completo del historial antes/después. La afirmación de preservación se limita al procedimiento: aparte de la actualización autorizada de último acceso durante el login sintético, no se ejecutaron operaciones de escritura de negocio ni migraciones. El intento de guardar asistencia fue rechazado por rol antes de alcanzar su persistencia; no se certifica una igualdad de filas históricas que no se midió.

## 21. Diagnóstico: hallazgos y recomendaciones conceptuales

Los siguientes puntos no se corrigieron. Se separan limitaciones intencionales, inconsistencias verificables por código y riesgos pendientes de confirmar en un entorno publicado.

| Hallazgo | Ubicación y evidencia | Consecuencia o riesgo | Recomendación conceptual |
|---|---|---|---|
| El login correcto escribe último acceso | `AuthController::login()`, `User::recordLogin()` | Impide un ensayo de login estrictamente sin escrituras; no es por sí mismo un defecto de autenticación | La excepción sintética fue autorizada y se ejecutó; conservar esa distinción en pruebas de solo lectura |
| Selección de año vigente no totalmente uniforme | `Dashboard::summary()` frente a `CurrentSchoolYear::find()` | El dashboard exige intervalo activo único, mientras el servicio compartido exige además coincidencia del número de año; una configuración anómala podría dar panel y reportes discordantes | Definir criterio institucional único y reutilizarlo tras evaluación; no cambiar años ni fechas históricas automáticamente |
| Retiro de secciones tiene recorridos con protección distinta | `Academic::configureSections()` y `Academic::saveSectionPeriod()` | La configuración completa comprueba vínculos históricos más amplios; la ruta genérica tiene alcance y reglas diferentes. Una llamada directa puede no seguir la misma política de la pantalla principal | Revisar contrato y converger validaciones históricas en una futura corrección acotada; no retirar secciones para probarlo ahora |
| API anterior de reactivación sigue publicada | `User::reactivate()` y `/api/usuarios/reactivar` | Tiene un contrato que cambia contraseña/usuario/rol, distinto del botón «Activar» que los conserva; confundirlos alteraría el alcance esperado | Documentar compatibilidad y valorar retirada/aislamiento del flujo anterior solo con análisis de consumidores |
| El reporte no permite años cerrados | `AttendanceReport::filters()`, `CurrentSchoolYear` | Puede confundirse «historial conservado» con «interfaz de reportes interanual disponible» | Explicar la restricción actual; autorizar un alcance histórico separado si se necesita |
| No hay selector bimestral institucional | `ReportesPage.js`, `AttendanceReport::filters()` | Un requerimiento anterior no está implementado literalmente; el rango libre no define bimestres oficiales | Acordar calendario bimestral antes de incorporarlo; no documentarlo como existente |
| Calendario no ejecuta cierre automático | `CalendarioPage.js`, configuración de horarios y rutas | Esperar generación automática de faltas produciría una expectativa incorrecta | Mantener distinción configuración/ejecución; analizar proceso de cierre aparte si se solicita |
| Fecha inicial en calendario depende del reloj local del navegador | `CalendarioPage.js`, función `localToday()` | Con dispositivo en otra zona o reloj incorrecto, la selección inicial de mes/año podría diferir del servidor | Tomar fecha institucional del backend para la inicialización en una futura mejora; no modificar ahora |
| Versiones locales no equivalen a plataforma de producción mantenida | PHP local 8.2.12, MariaDB 10.4.32; requisito Composer `>=8.1` | Copiar XAMPP a Internet trasladaría versiones antiguas y una compatibilidad MySQL aún no probada | PHP mantenido con parches y ensayo de restauración MySQL 8.4 antes de publicar |
| Conexión remota cifrada RDS aún por preparar | `Core/Database.php`, `config/database.php` | Configurar host/puerto no demuestra verificación de certificado TLS del destino | Preparar CA/opciones PDO y comprobar cifrado remoto bajo una fase autorizada |
| Sesiones y limitador almacenados en disco local | `Session.php`, `LoginLimiter.php` | Varias EC2 sin estrategia compartida podrían perder sesión o aplicar límites separados | Mantener una EC2 inicial; revisar coordinación antes de escalar |
| Estadísticas generales y de jornada tienen bases distintas | `Dashboard.php`, `User::listing()` | Interpretar tarjetas globales como filtros activos o asistencia esperada genera explicaciones incorrectas | Mantener etiquetas/explicación precisa; validar cantidades en próxima prueba autenticada |

### 21.1. Fortalezas identificadas

El código combina autenticación y autorización backend, CSRF, consultas preparadas, hash de contraseñas, revocación por versión, revisiones contra cambios simultáneos, transacciones y bajas lógicas. Las vinculaciones históricas y exportaciones basadas en el mismo conjunto de datos muestran una preocupación explícita por la integridad. Estos controles están implementados en el código, pero varios aún requieren prueba funcional específica en esta fase.

### 21.2. Aspectos no auditados completamente

No se hizo prueba de carga, pentest, revisión exhaustiva de todos los datos legados, validación en Android/iPhone, ensayo HTTPS en producción, restauración RDS, recuperación de respaldos o comparación integral de históricos. Tampoco se comprobó que una instancia institucional distinta tenga todas las migraciones aplicadas por el hecho de que la base de pruebas sí las tenga.

La consulta efectiva confirmó `tutorias.vigente` generado en la base aislada; no se afirma que exista una discrepancia en ella. Cualquier observación anterior sobre otra instalación necesita una nueva verificación de esa instalación para darse como hallazgo actual.

## 22. Guía para exposición y conclusiones

### 22.1. Qué puede explicar con respaldo del código

El Administrador organiza los registros de estudiantes, sus apoderados y ubicación escolar; administra cuentas y tutorías; configura años, secciones, calendario y horarios; consulta asistencias y genera reportes. También gestiona credenciales QR de estudiantes, sin operar la estación lectora. No puede marcar asistencia desde su rol actual ni crear roles arbitrarios desde un panel de permisos.

El acceso comienza con usuario y contraseña. PHP valida el hash, estado y rol, crea una sesión privada y controla cada nueva solicitud. El frontend adapta el menú y las rutas, pero el backend decide la autorización real. Los modelos validan relaciones y ejecutan transacciones mediante PDO. La información histórica se conserva con identificadores y vínculos de vigencia, en lugar de reasignar indiscriminadamente asistencias.

El cierre de sesión está implementado para destruir la sesión del servidor y limpiar la identidad en el navegador. Se comprobaron login administrativo, restauración tras recarga, consulta de los módulos, respuestas de exportación, restricciones backend y logout con una cuenta sintética autorizada. Los guardados de negocio y la revisión integral de archivos exportados siguen pendientes; no se equiparan a abrir un formulario o recibir un binario.

### 22.2. Síntesis oral sugerida

> «SIGAE administra registros de estudiantes y controla su asistencia. El Administrador entra con sus credenciales; el servidor comprueba la cuenta, la contraseña y el rol y mantiene una sesión protegida. Desde su panel puede consultar el resumen general, gestionar estudiantes y apoderados, administrar usuarios y tutorías y configurar la estructura y el calendario escolar. Las asistencias se consultan desde este perfil; la marcación pertenece a los perfiles autorizados por las reglas del sistema. Los reportes usan registros reales y conservan la sección histórica de cada asistencia. Los permisos se validan también en PHP, por lo que no basta escribir una dirección para acceder. Al cerrar sesión se invalida el acceso en el servidor. En esta revisión se comprobaron login, consultas, descargas y cierre con una cuenta ficticia; los ensayos que requieren guardar cambios de negocio se dejaron pendientes para conservar el alcance aprobado».

### 22.3. Evaluación final del alcance funcional

Existe una implementación conectada de los siete módulos administrativos y sus operaciones secundarias descritas. No se presenta como una lista de pantallas futuras. Sin embargo, una implementación identificada no equivale a una aprobación funcional completa: esta fase aporta análisis técnico detallado y evidencia pública real, con límites explícitos para las pruebas autenticadas.

No hay evidencia suficiente para afirmar que todas las operaciones administrativas funcionaron en vivo durante esta revisión. Sí hay evidencia autenticada de acceso, siete vistas, filtros de usuarios, aperturas de formulario/ficha, entrega de PDF/XLSX, restricciones y logout. La siguiente comprobación debe centrarse en los casos expresamente pendientes de la tabla; las escrituras necesitan permiso específico en base independiente. Los problemas descritos son diagnóstico, sin correcciones aplicadas.

## 23. Entregables y control de alcance

Entregables de esta fase: `Funcionamiento_modo_admin.md`, en la raíz del proyecto, y **26 capturas reales** dentro de `img-modo-admin/`.

| Capturas | Recorrido documentado |
|---|---|
| 01, 02, 03, 04 | Login público, login válido, panel y menú administrativo |
| 05, 06, 07, 08 | Usuarios, apertura de alta/edición y selector real de roles |
| 09, 19, 20 | Estudiantes, ficha y diálogo de importación sin carga |
| 10, 24 | Rechazo anónimo `401` y restricción de rol `403` |
| 11, 12, 13, 14 | Recarga autenticada, logout, acceso posterior y validación de campos vacíos |
| 15, 16, 21, 22 | Estructura, calendario, años y horarios en consulta |
| 17, 18 | Filtro deshabilitados y confirmación de activación cancelada |
| 23, 25, 26 | Asistencias en consulta, filtros de reportes y resultado general |

Las 26 capturas están integradas en las etapas correspondientes mediante rutas relativas. No se generaron imágenes para guardados que no se ejecutaron ni documentación adicional. Los archivos fuente, configuración, permisos y esquema existentes se conservaron. No se ejecutaron migraciones ni se modificaron registros escolares; la excepción autorizada fue el último acceso de la cuenta sintética durante el login.

### 23.1. Mapa de consulta del código

| Pregunta para estudiar el sistema | Archivos/funciones a consultar |
|---|---|
| ¿Cómo arranca y navega? | `frontend/src/main.js`, `router/index.js`, `router/routes.js` |
| ¿Cómo envía una solicitud? | `frontend/src/services/api.js` y servicio de cada módulo |
| ¿Cómo entra y sale? | `LoginPage.js`, `authService.js`, `Header.js`, `AuthController.php`, `Session.php` |
| ¿Quién autoriza? | `AuthMiddleware.php`, `RoleMiddleware.php`, validación de actor en modelos |
| ¿Qué cuenta el panel? | `DashboardPage.js`, `DashboardController.php`, `Dashboard::summary()` |
| ¿Cómo administra estudiantes? | `EstudiantesPage.js`, `StudentForm.js`, `StudentDetail.js`, `StudentController.php`, `Student.php`, `StudentInput.php` |
| ¿Cómo funciona el nuevo Excel? | `StudentImport.php`, `StudentImportPlan.php`, `Student::importBatch()` |
| ¿Cómo protege usuarios y administradores? | `UsuariosPage.js`, `UserForm.js`, `UserController.php`, `User.php` |
| ¿Qué se puede configurar de estructura? | `EstructuraPage.js`, `Academic::configureSections()`, `Academic::save()` |
| ¿Cómo configura jornadas y horarios? | `CalendarioPage.js`, `Academic::generateCalendar()`, `Academic::dayRules()` |
| ¿Por qué Administración no marca? | `AttendanceController::save()`, `Attendance::permissions()` |
| ¿Cómo se generan reportes? | `ReportController.php`, `AttendanceReport.php`, `ReportMatrix.php`, `ReportWorkbook.php`, `ReportPdf.php` |
| ¿Qué hay realmente en la base? | `database/sigae_db_actualizada.sql`, migraciones aplicables y metadatos de la instalación consultada |
| ¿Qué cambia al publicar? | `frontend/vite.config.js`, `backend/public/.htaccess`, configuración privada y `Analisis despliege.md` |

Las ubicaciones son referencias al código observado en esta revisión. No se renombraron tablas, endpoints, componentes ni identificadores para producir el documento.

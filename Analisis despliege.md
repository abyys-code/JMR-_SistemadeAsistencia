# Análisis de despliegue de SIGAE en AWS — fase 1 corregida

Revisión: 16 de noviembre de 2026. Rama `mejoras-noviembre`, incluido su árbol de trabajo. Alcance de esta revisión: únicamente actualizar este documento, sin código, migración, YAML ni recursos AWS.

## 1. Resumen y requisito obligatorio

**Producción utilizará EC2 para frontend/backend PHP y Amazon RDS for MySQL como única base operativa.** Ambos componentes estarán en AWS. MariaDB instalada en EC2 queda descartada como arquitectura de producción. XAMPP es únicamente el origen de una migración inicial; la aplicación publicada no necesitará la computadora ni la red local.

SIGAE registra estudiantes/apoderados, organiza secciones/tutorías y controla asistencia manual/QR con reportes. La cámara, decodificación y audios se ejecutan en el navegador; no requieren streaming ni GPU. El servidor requiere Apache/PHP, persistencia de sesiones y conexión a RDS.

Recomendación inicial económica: una EC2 Linux pequeña y una RDS MySQL Single-AZ pequeña, almacenamiento independiente en ambos servicios y backups RDS. Una VPC con una pública y dos privadas en zonas distintas; RDS sin acceso público. No NAT Gateway, balanceador ni servidor DB dentro de EC2. Dos subredes de RDS no significan dos instancias ni alta disponibilidad.

## 2. Arquitectura tecnológica actual

| Componente | Evidencia examinada | Necesidad real |
|---|---|---|
| Frontend | `frontend/src/main.js`, `router/index.js`, `router/routes.js`, `pages/`, `components/`, `styles/` | ES Modules y HashRouter; publicación de archivos estáticos. No React ni servidor de renderizado. |
| Compilación | `frontend/package.json`, `frontend/package-lock.json`, `frontend/vite.config.js` | Vite 6.4.4 resuelto; Tailwind y plugin 4.3.3. `npm run build` desde raíz produce `frontend/dist`. |
| Librerías del navegador | Lockfile y utilidades QR/PDF/audio | `@zxing/browser` 0.2.1, `qrcode` 1.5.4, `jspdf` 4.2.1; fuentes, SVG, escudo y tres MP3 son archivos locales. |
| Backend | `backend/public/index.php`, `bootstrap.php`, `app/Core`, `Controllers`, `Models`, `Services`, `routes/api.php` | PHP MVC propio, API JSON, PDO/MySQL y sesiones de archivos. Sin framework PHP de terceros requerido en Composer. |
| Runtime local observado | Comandos de versión de solo lectura | PHP CLI 8.2.12 en XAMPP, Node 24.19.0. Son las versiones observadas, no versiones seguras recomendadas para copiar sin actualizaciones. |
| Base local observada | `SELECT VERSION()`, `SHOW TABLES`, metadatos | MariaDB 10.4.32, 22 tablas. Esquema académico, historial de vinculaciones y campo de dirección presentes al revisar. No se asume que coincida con otra instalación. |
| Comunicación | `frontend/src/services/api.js`, `attendanceSync.js`, `attendanceOffline.js` | `/api` relativo, cookies `credentials: include`, CSRF y mismo origen exigido explícitamente para sincronización docente. |

Vite utiliza `base: './'`, puerto 3000 y un proxy de desarrollo hacia PHP. Ese proxy **no existe dentro de los archivos compilados**. Producción debe dirigir `/api/*` al backend real mediante el servidor web. Las rutas `#/...` se resuelven en el navegador y no justifican un servidor SPA separado.

### Funciones por lugar de ejecución

| En el navegador | En PHP/MySQL |
|---|---|
| Cámara y decodificación QR, lector USB como entrada, reproducción MP3 | Validación de identidad QR, permisos, horario, captura y clasificación de puntualidad |
| Interfaz, filtros y tablas; PNG/PDF QR con bibliotecas y fuentes locales | Consultas y reportes de asistencia, ficha PDF y Excel generado por servicios propios |
| IndexedDB para borradores/cola docente, localStorage para cola QR | Persistencia relacional, idempotencia QR y distinción captura/recepción |
| Service Worker y reintentos cuando el navegador lo permite | Login, hash de contraseña, versiones de acceso, CSRF y sesiones |
| Descarga del resultado y selección de Excel | Lectura ZIP/XML del Excel, vista previa de solo lectura y confirmación transaccional |

## 3. Dependencias y requisitos detectados

`backend/composer.json` exige PHP >=8.1 y extensiones `pdo`, `pdo_mysql`, `mbstring`, `zip`, `simplexml`, `zlib` e `iconv`. El autoload tiene alternativa local en `bootstrap.php`; Composer declara autoload PSR-4, sin dependencias de aplicación de terceros. Producción debe usar una rama PHP mantenida, con parches al día y validación previa de compatibilidad; 8.3 es una candidata, no un runtime ya probado aquí en Linux.

Se necesita Apache con reglas equivalentes a `backend/public/.htaccess` y PHP-FPM o módulo PHP, o Nginx con configuración equivalente. Se recomienda Apache por cercanía al despliegue actual. En ambos casos la raíz pública debe exponer solamente `frontend/dist` y el punto de entrada de `backend/public`, nunca la raíz del repositorio.

Dependencias de sistema: PDO/MySQL con TLS verificable hacia RDS, certificado HTTPS, DNS, reloj sincronizado y espacio temporal escribible. El motor MySQL se instala únicamente como servicio RDS, no en EC2. Linux ARM64 es técnicamente compatible con PHP y los archivos frontend: no se detectaron binarios nativos propios de la aplicación. Debe verificarse la AMI y sus paquetes en ARM antes de aprobar el despliegue. No copiar XAMPP, `node_modules` de Windows ni sesiones locales a Linux.

Node/npm solo son necesarios al compilar, preferentemente en el entorno actual o en una estación de construcción. Fijar la versión de construcción y utilizar el lockfile con `npm ci` en fase 2. No instalar ni compilar dependencias en esta fase ni ejecutar pruebas de base sobre producción: `npm test` crea una base aislada y requiere privilegios que la cuenta web de producción no debe tener.

### Sesiones, archivos y tareas

- `backend/app/Core/Session.php`: `backend/storage/sessions`, cookie HttpOnly/SameSite=Lax, Secure si HTTPS o `SESSION_SECURE=true`; sesiones privadas con retención de archivos de siete días. `AuthMiddleware.php` aplica ocho horas para sesiones ordinarias y una excepción de estación QR. Se comprueba el estado y `version_acceso` en base. Un contenedor efímero o varios nodos romperían esta afinidad si no se rediseña el almacenamiento de sesiones.
- `Core/LoginLimiter.php`: contadores en archivos del directorio temporal y bloqueos `flock`. Mantener una ruta estable, permisos restringidos y limpieza; no asumir que un directorio temporal reiniciado conserva el límite.
- `StudentController.php` y `StudentImport.php`: carga hasta 5 MB, expansión ZIP limitada a 20 MB, primera hoja, XML sin entidades externas y hasta 1000 filas. Configurar `upload_max_filesize` al menos 5 MB y `post_max_size` con margen, por ejemplo 8 MB; límites HTTP equivalentes y tiempo de ejecución acotado.
- `StudentImportPlan.php`: consulta catálogos, personas, estudiantes, apoderados, relaciones y vinculaciones; confirma bajo transacción/bloqueos y revisión. Un lote puede competir con lectores QR: debe probarse en horario representativo, sin aumentar procesos PHP indiscriminadamente.
- `ReportPdf.php`, `DirectoryPdf.php` y `ReportWorkbook.php`: generación propia en memoria/respuesta HTTP. No requieren LibreOffice, Chromium ni servicios PDF externos en el servidor. Los límites de reportes y matrices en `AttendanceReport.php` deben conservarse; medir picos de memoria.
- No se detectó una dependencia de cron, colas de servidor, SMTP, pagos, IA o almacenamiento de vídeo. Los XML con URL de namespaces no son integraciones externas. No se encontró infraestructura de ejecución como Docker/CloudFormation en la aplicación inspeccionada. Los scripts `backend/scripts` y `backend/bin` son herramientas manuales, no tareas que deban arrancar automáticamente.
- `ControlQrPage.js` consulta estadísticas aproximadamente cada 2 segundos cuando está visible, estado cada 30 segundos y procesa cola local. Diez estaciones abiertas durante ocho horas implican hasta 144 000 consultas de estadísticas diarias; es una estimación de frecuencia, no una medición de usuarios. Servir PHP sin API Gateway evita añadir cobro por petición, pero el costo de CPU/SQL existe.
- El Service Worker docente registra Background Sync si el navegador lo soporta y tiene recuperación en primer plano. Esto no implica que toda la aplicación pueda arrancar desde cero sin red. El QR tiene una ventana de captura de cinco minutos: apagar el backend durante una jornada puede producir incidencias al volver. No programar detenciones durante el uso real ni confiar en la cola como sustituto de disponibilidad.

## 4. Recursos obligatorios, opcionales y prescindibles

| Recurso | Alcance |
|---|---|
| EC2 Linux con Apache/PHP y frontend compilado | Obligatorio; único origen HTTPS para interfaz, API y cookies. |
| Amazon RDS for MySQL | Obligatorio; base SIGAE, tablas, índices, registros y relaciones. |
| VPC, una pública, dos privadas y DB subnet group | Obligatorio; privadas distribuidas en al menos dos AZ. |
| SG-EC2 y SG-RDS | Obligatorio; 3306 autorizado solo desde SG-EC2. |
| EBS EC2 cifrado y almacenamiento RDS cifrado | Obligatorios, separados y presupuestados por separado. |
| Respaldos automatizados RDS | Obligatorios para datos reales; retención inicial de 7 días propuesta y restauración por probar. |
| DNS estable y HTTPS confiable | Obligatorios para el uso escolar; puede utilizarse DNS existente. |
| SSM, rol de instancia, IMDSv2 | Recomendados para gestión sin SSH público. |
| S3 privado para dump inicial/copias adicionales | Opcional; no es la base activa ni reemplaza RDS. |
| Route 53, Secrets Manager, Multi-AZ | Opcionales; evaluar sus costos y necesidad. |
| NAT, ALB, Redis, RDS Proxy, EKS, réplicas y DMS continuo | Prescindibles en esta primera publicación. |

## 5. Plan gratuito y estado de la cuenta

**No se verificó la cuenta AWS.** AWS CLI está instalada, pero `aws configure list-profiles` no devolvió perfiles y no se detectó selección de perfil ni credenciales AWS por variables de entorno. No se hizo login ni se consultaron inventarios, saldo, facturas o cuotas en AWS. No se leyeron ni publicaron claves. El CLI instalado no demuestra elegibilidad ni región contratada.

Las condiciones públicas actuales distinguen Free y Paid: clientes nuevos pueden recibir USD 100 y obtener hasta USD 100 adicionales mediante actividades; el Free plan termina a los seis meses o al agotarse créditos. El Paid plan puede generar facturación fuera de beneficios. No se debe crear actividad de pago solo para buscar créditos. Véanse [planes oficiales](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) y [preguntas del Free Tier](https://aws.amazon.com/free/free-tier-faqs/).

Las cuentas anteriores al 15/07/2025 siguen reglas heredadas, con beneficios de duración limitada, no una nueva bolsa automática de créditos. Debe revisarse fecha real de alta y condiciones: [transición oficial](https://repost.aws/knowledge-center/aws-free-tier-account-start-expire). Las páginas actuales también distinguen experiencias de alta desde octubre de 2026; la fecha de vencimiento mostrada en la cuenta tiene prioridad para este análisis.

Existe una oportunidad temporal relevante: AWS anuncia `t4g.small` con hasta 750 horas mensuales agregadas entre regiones hasta el 31/12/2026 UTC. No cubre automáticamente disco, IPv4, respaldos, CPU excedente ni instancias db.t4g de RDS. Confirmar elegibilidad, horas ya usadas, acceso a la familia y región antes de lanzarla; después del vencimiento se aplica la tarifa correspondiente. Fuente: [FAQ EC2, prueba T4g](https://aws.amazon.com/ec2/faqs/).

RDS MySQL es obligatorio y su presupuesto es independiente de EC2. No se presume gratuidad de RDS, EBS, S3 o CloudFront por pertenecer a AWS. Tampoco se recomienda incorporar AWS Organizations o Control Tower: puede cambiar el plan, además de ser innecesario aquí. La suspensión del Free plan puede impedir acceso a recursos al vencer; respaldar/exportar antes, sin confundir retención temporal de AWS con continuidad operativa.

## 6. Arquitectura de producción EC2 + RDS MySQL

Región candidata: **us-east-1**, pendiente de cuotas, latencia desde el colegio, elegibilidad y aceptación de residencia de datos. No se afirma que sea la región ya configurada en la cuenta.

| Elemento | Configuración propuesta |
|---|---|
| VPC | `10.40.0.0/16`, resolución DNS y nombres DNS habilitados; comprobar solapamientos. |
| Pública EC2 | `10.40.1.0/24`, AZ A; ruta local y `0.0.0.0/0` al Internet Gateway. |
| Privada RDS-A | `10.40.11.0/24`, AZ A; solo ruta local VPC. |
| Privada RDS-B | `10.40.12.0/24`, AZ B distinta; solo ruta local VPC. |
| DB subnet group | Incluye exclusivamente ambas privadas; obligatorio aun para Single-AZ. |
| EC2 | Linux mantenido, Apache/PHP; t3.micro (1 GiB) candidata para demo, o t4g.small (2 GiB) si oferta/cuota confirmadas. Compilar fuera de EC2. |
| EBS EC2 | 20 GiB gp3 cifrado inicial; código, assets y sesiones, sin datos activos de MySQL. |
| RDS | Motor `mysql`, versión candidata 8.4, revisión menor disponible por verificar; db.t4g.micro (1 GiB) para ensayo. |
| Alternativa RDS | db.t4g.small (2 GiB) si carga/conexiones/memoria lo requieren; db.t3.micro para comparación x86/disponibilidad. |
| Storage RDS | 20 GiB gp3 cifrado inicial, rendimiento base; autoscaling con máximo presupuestado, no ilimitado. |
| Disponibilidad | Single-AZ inicialmente en AZ A, cerca de EC2 para evitar transferencia inter-AZ; Multi-AZ requiere otro presupuesto. |
| Exposición RDS | `PubliclyAccessible=false`; endpoint DNS privado, sin IPv4 pública. |
| HTTPS | En Apache, mismo dominio para frontend y `/api/*`. |

AZ A/B son referencias lógicas: seleccionar dos AZ reales disponibles, sin suponer equivalencia de letras entre cuentas. El endpoint DNS de RDS debe utilizarse en PHP en vez de fijar su IP privada. La segunda privada no aloja una standby en Single-AZ.

Para demo, IPv4 automática en EC2 permite liberarla al detener; puede cambiar al iniciar y exige actualizar DNS. Para operación estable, Elastic IP presupuestada, facturable aun detenida. Conservar dominio para no abandonar cookies, IndexedDB y colas en otro origen.

Las clases son candidatas, no capacidad certificada. RDS separado libera memoria de EC2, pero importaciones/reportes PHP y polling siguen necesitando pruebas de CPU, RAM, conexiones y locks. No afirmar que una micro soporta toda la jornada sin medir.

Fuentes: [VPC y DB subnet groups](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_VPC.WorkingWithRDSInstanceinaVPC.html), [clases compatibles con MySQL 8.4](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.DBInstanceClass.Support.html).

## 7. Diagrama corregido

```mermaid
flowchart TD
  U[Computadoras y móviles] -->|HTTPS 443| IGW[Internet Gateway]
  ADM[Administrador con MFA] -->|Session Manager| APP
  DNS[Dominio y certificado TLS] -.-> APP
  subgraph AWS[AWS - región candidata us-east-1]
    subgraph VPC[VPC 10.40.0.0/16]
      subgraph AZA[Zona A]
        subgraph PUB[Pública 10.40.1.0/24]
          APP[EC2 / SG-EC2: Apache, frontend Vite y PHP]
          EBS[EBS cifrado: aplicación y sesiones]
          APP --- EBS
        end
        subgraph PRIV1[Privada 10.40.11.0/24]
          DB[(RDS MySQL 8.4 candidato / SG-RDS / Single-AZ)]
        end
      end
      subgraph AZB[Zona B]
        PRIV2[Privada 10.40.12.0/24]
      end
      GROUP[DB subnet group: privadas A y B]
      GROUP -.-> DB
      GROUP -.-> PRIV2
      APP -->|PDO + TLS / TCP 3306 privado| DB
    end
    BACKUP[Respaldos automatizados RDS]
    DB -.-> BACKUP
  end
  IGW --> APP
  LOCAL[XAMPP: origen inicial] -.->|Dump cifrado: transferencia única autorizada| APP
```

La línea de XAMPP representa solo la migración inicial. No existe conexión local permanente. Las privadas no tienen ruta pública; backups y mantenimiento administrado de RDS no requieren NAT en ellas. SSM y actualizaciones de EC2 utilizan su salida HTTPS por IGW, sin abrir SSH.

## 8. Justificación de servicios y roles

EC2 reúne interfaz, API y sesiones. RDS MySQL cumple el motor de la tesis, separa datos y backups del servidor PHP y gestiona mantenimiento. EBS de EC2 y almacenamiento RDS son recursos diferentes: ninguno debe omitirse del presupuesto.

IAM: humano con MFA; rol EC2 con permisos mínimos SSM y solo el prefijo S3 del dump si se utiliza. El rol no reemplaza la cuenta SQL de PDO. No introducir IAM DB Authentication ni RDS Proxy sin necesidad. Secrets Manager es opcional y facturable; usarlo requeriría integración segura posterior. No poner claves AWS o SQL en Git, user-data, YAML o variables VITE.

Cifrado RDS/EBS con claves administradas cuando aplique; una CMK propia añade cargos/gestión. Proponer retención automática RDS de 7 días, protección de borrado y snapshot final con retención/costo explícitos. Restaurar genera otra instancia que cobra: ensayar y retirarla al terminar. S3 privado puede conservar una copia lógica adicional; no es requisito para ejecutar cada consulta de la aplicación. [SSM pricing](https://aws.amazon.com/systems-manager/pricing/).

## 9. Alternativas económicas que mantienen RDS

| Alternativa | Evaluación |
|---|---|
| EC2 t3.micro + RDS db.t4g.micro Single-AZ | Línea base numérica para demo de baja concurrencia. |
| EC2 t4g.small con promoción + mismo RDS | Mayor RAM y posible menor consumo temporal; no cubre RDS. |
| Mismo EC2 + RDS db.t4g.small | Más memoria DB, mayor costo; seleccionar con evidencia de carga. |
| RDS db.t3.micro | Alternativa MySQL x86 disponible para comparar cuota/precio; arquitectura DB no obliga a cambiar el frontend. |
| RDS MySQL Multi-AZ | Mejor disponibilidad; cotizar standby y storage, no confundirlo con DB subnet group de dos AZ. |
| gp3 frente a gp2 RDS | Elegir tras comparar ofertas; inicialmente gp3 base sin IOPS extra. |
| MariaDB/MySQL dentro de EC2, RDS MariaDB o Lightsail con DB local | Descartados como producción por requisito del usuario. |
| Aurora, DynamoDB, Lambda/API Gateway, ECS/EKS | No sustituyen EC2 + RDS for MySQL acordados. |
| NAT, ALB, RDS Proxy, réplicas, DMS permanente | Sin necesidad demostrada para el despliegue inicial. |

## 10. Presupuesto completo: EC2 y RDS obligatorios

USD, us-east-1, On-Demand, Linux y RDS MySQL **Single-AZ**, sin impuestos ni créditos supuestos. Tarifas RDS obtenidas del [catálogo público oficial AWS Price List](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRDS/current/us-east-1/index.json), publicación `2026-11-13T21:52:33Z`, filtrando horas normales de instancia, no reservas de capacidad sin utilizar. No se consultó la cuenta.

| Concepto | Tarifa o hipótesis | 730 h / mes completo |
|---|---:|---:|
| EC2 t3.micro | 0.0104/h | 7.59 |
| RDS db.t4g.micro MySQL | 0.016/h | 11.68 |
| RDS db.t4g.small, alternativa | 0.032/h | 23.36 |
| RDS db.t3.micro, alternativa | 0.017/h | 12.41 |
| EBS EC2 gp3 20 GiB | Referencia 0.08/GiB-mes | 1.60 |
| RDS MySQL gp3 20 GiB | 0.115/GB-mes | 2.30 |
| Una IPv4 EC2 | 0.005/h asignada | 3.65 |
| IPv4 pública RDS | Ninguna: acceso público desactivado | 0 por ese concepto |
| Backup RDS facturable sobre asignación aplicable | 0.095/GB-mes adicional | B según volumen y retención |
| SG, subredes, rutas y DB subnet group | Sin cargo propio por definir esos objetos | No se añaden NAT ni endpoints de interfaz pagados. |
| Transferencia EC2↔RDS | Privada; colocación inicial misma AZ | Recalcular si cruzan AZ; privado no significa siempre gratis. |
| Salida a Internet | Cuota agregada elegible y excesos | T variable, incluye otros usos de la cuenta. |
| DNS/dominio, S3 opcional, snapshots EBS, logs o Secrets Manager | Según contratación, volumen y retención | O variable |

Fuentes adicionales: [EC2 T3](https://aws.amazon.com/ec2/instance-types/t3/), [EBS](https://aws.amazon.com/ebs/pricing/), [IPv4](https://aws.amazon.com/vpc/pricing/), [RDS MySQL pricing](https://aws.amazon.com/rds/mysql/pricing/) y [transferencia EC2](https://aws.amazon.com/ec2/pricing/on-demand/). La franquicia de salida de servicios elegibles es agregada en la cuenta, no por instancia. Backups automatizados pueden tener asignación incluida condicionada al storage activo; no se presume cobertura de cualquier tamaño, snapshots o retención tras borrado.

### Escenarios comparables

Supuestos: ambos almacenamientos persisten todo el mes; demo con **176 horas efectivas** de cada cómputo (8 h × 22 días). 730 h es convención, no todos los meses tienen igual duración. Para mostrar un total ilustrativo, se añaden **5 GB-mes de backup adicional facturable**: USD 0.475. Esa cantidad es una hipótesis presupuestaria, no una medición de datos ni el tamaño total de backups.

| Escenario | Subtotal cómputos + discos + IPv4 | Con ejemplo backup extra, antes de T/O | Promedio diario ilustrativo (30 días) |
|---|---:|---:|---:|
| Demo: EC2 y RDS micro 176 h, IP automática 176 h | 9.43 | 9.90 | 0.33 |
| Demo: ambos 176 h, Elastic IP retenida 730 h | 12.20 | 12.67 | 0.42 |
| EC2 176 h, RDS micro 730 h, IP automática | 18.29 | 18.77 | 0.63 |
| Continuo: EC2 t3.micro + RDS t4g.micro, 730 h | 26.82 | 27.30 | 0.91 |
| Continuo: mismo EC2 + RDS t4g.small, 730 h | 38.50 | 38.98 | 1.30 |
| Oferta EC2 t4g.small confirmada: cómputo EC2 cubierto; RDS micro, discos e IPv4 730 h | 19.23 | 19.71 | 0.66 |

Fórmula base sin beneficios: `H_EC2×0.0104 + H_RDS×0.016 + 1.60 + 2.30 + H_IP×0.005 + B + T + O`. Los almacenamientos equivalen a USD 3.90/mes aunque pare el cómputo; Elastic IP y copias retenidas añaden costo. No es válido omitir RDS para alcanzar una cifra deseada.

RDS detenido **se reinicia automáticamente después de 7 días**; por eso 176 h solo se consigue controlando efectivamente ambos recursos y sus arranques. No se presupone una DB parada indefinidamente. Durante detención se cobran almacenamiento/backups. [Detención de RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_StopInstance.html).

Beneficios deben verificarse por separado para EC2, RDS y almacenamiento: no descontar USD 200 supuestos ni aplicar horas gratuitas EC2 a RDS. Si se demuestra beneficio RDS, recalcular solo conceptos cubiertos. Después de la promoción T4g de EC2 cotizar esa familia de nuevo; la tabla t3.micro ya da una referencia completa sin ella. No contratar reservas, soporte o compromisos para esta demostración.

## 11. Riesgos de consumo y disponibilidad

Detener EC2 no detiene RDS; cerrar navegadores tampoco. Backups, EBS, RDS storage, Elastic IP y snapshots pueden cobrar sin usuarios. Multi-AZ, réplicas, autoscaling de storage, monitoreo avanzado, logs sin retención y recursos de ensayo olvidados incrementan consumo. No planear reducir fácilmente el storage RDS después de crecer.

RDS T4g funciona en Unlimited y CPU excedente puede generar cargo; no asumir que puede configurarse como el modo Standard de EC2. Vigilar créditos CPU, conexiones, RAM y locks. [Clases RDS](https://aws.amazon.com/rds/instance-types/). Revisar también créditos EC2 y latencia entre máquinas.

Preferir misma AZ para EC2/RDS Single-AZ; el grupo de dos privadas no garantiza ubicación. Si se separan, presupuestar tráfico inter-AZ con la tarifa de cada extremo. Single-AZ tiene interrupciones de mantenimiento/fallo; RDS administrado y dos subredes no proporcionan por sí solos alta disponibilidad para toda SIGAE. Aprobar RPO/RTO y ventanas fuera del ingreso escolar. No utilizar offline QR, de ventana limitada, como sustituto de disponibilidad.

## 12. Red, TLS y seguridad

| Recurso | Regla |
|---|---|
| SG-EC2 entrada | TCP 443 para usuarios; 80 solo para redirección/ACME si corresponde. Sin 3306, SSH, phpMyAdmin ni puertos Vite/PHP de desarrollo públicos. |
| SG-EC2 salida SQL | TCP 3306 destino SG-RDS; además HTTPS saliente para SSM/actualizaciones y DNS/reloj necesarios. |
| SG-RDS entrada | TCP 3306 con **origen exclusivo SG-EC2**; nunca 0.0.0.0/0, CIDR de toda la VPC ni IP escolar. |
| RDS | PubliclyAccessible=false, subredes privadas sin salida por IGW/NAT. |
| Administración | SSM hacia EC2; consultas SQL administrativas desde EC2 o túnel por ella bajo autorización. No otra regla de ingreso a RDS. |

Asociar SG-EC2 solo a la instancia autorizada y restringir permisos IAM para adjuntarlo a terceros. Los grupos son stateful; no hace falta abrir 3306 de retorno desde Internet. NACL restrictivas deben contemplar puertos efímeros. La conectividad privada EC2↔RDS y gestión interna RDS no necesitan NAT Gateway.

HTTPS navegador→Apache y TLS PHP→RDS son conexiones distintas. Proponer parameter group MySQL 8.4 con `require_secure_transport=ON`, sin depender de defaults ni confundir RDS con Aurora. PDO debe usar CA oficial RDS y verificar certificado/hostname, conectando por endpoint DNS. **El código actual no configura SSL remoto** en `backend/config/database.php` y `app/Core/Database.php`: habrá que preparar y probar esa adaptación en fase autorizada; generar YAML por sí solo no la implementa. CA errónea o hostname incorrecto deben fallar sin fallback inseguro. [TLS RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html) y [transporte obligatorio](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/mysql-ssl-connections.require-ssl.html).

Usuario SQL limitado para PHP y otro para migración; no root de XAMPP ni privilegios CREATE DATABASE para ejecutar tests. Sesiones Secure, secretos fuera de web, sin .env/Git/dumps/tests públicos. Mantener el secreto QR existente cifrado; no generar otro por cambiar de alojamiento. No exponer DNI/tokens en logs.

Budgets debe contemplar gasto bruto/uso, crédito y vencimiento de ambos servicios. Monitorización/notificaciones de presupuesto no tienen cargo propio; acciones e informes tienen condiciones adicionales. Las alertas no son límites duros ni garantizan detención inmediata, y pueden llegar con retraso. [Budgets pricing](https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/). Inventariar recursos en todas las regiones y snapshots finales retenidos.

## 13. Compatibilidad del esquema y consultas con MySQL 8.4

### Qué se comprobó y qué falta

Revisión estática de SQL/migraciones y consultas en Academic, Student, StudentImportPlan, Attendance, AttendanceReport, Dashboard, User, StudentQr, SchemaVersion y conexión PDO. Metadatos locales confirmaron MariaDB 10.4.32, 22 tablas base, cero triggers y cero rutinas. No se ejecutó MySQL 8.4 ni se restauró un dump: **la compatibilidad se evaluó, pero no está certificada por ejecución**.

La sesión local reporta -05:00, `sql_mode=NO_ZERO_IN_DATE,NO_ZERO_DATE,NO_ENGINE_SUBSTITUTION` y `lower_case_table_names=1`. El destino puede imponer modos más estrictos y sensibilidad de nombres. No desactivar reglas para esconder errores.

RDS soporta MySQL 8.4 en db.t4g.micro; la versión menor y opción ordenable región/clase se verificarán al aprobar la fase posterior, sin inventar número de revisión. [Soporte por clase](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.DBInstanceClass.Support.html) y [versiones RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/MySQL.Concepts.VersionMgmt.html).

| Elemento real | Evaluación y resolución conceptual |
|---|---|
| InnoDB, INT AUTO_INCREMENT, VARCHAR/TEXT, DATE/TIME/DATETIME | Tipos disponibles; conservar longitudes, signedness, NULL y defaults. Comprobar valores inválidos con strict mode. |
| BOOLEAN/TINYINT | Usuarios usa 0/1/2 para deshabilitado/habilitado/archivado; no reducirlo a solo dos estados. |
| `matriculas.abierta` STORED por CASE de fecha_fin NULL | Candidata compatible. Índice `(estudiante_id, anio_escolar_id, abierta)` debe conservar varias cerradas NULL y una abierta. Omitir columna generada en INSERT de datos. |
| `tutorias.vigente` | **Diferencia confirmada:** SQL del repositorio define columna generada desde finalizado_en; base local tiene TINYINT ordinario DEFAULT 1. No convertirla ni recalcular sus valores silenciosamente. Auditar filas/índice tutor_seccion_vigente y aprobar reconciliación sobre copia. |
| CHECK de fecha_fin contra DATE(fecha_matricula) | MySQL 8.4 impone restricciones de funciones/expresiones CHECK. fecha_matricula es TIMESTAMP y su DATE involucra contexto horario: ensayar DDL exacto y datos bajo -05:00. Si es rechazado, diseñar protección equivalente aprobada, sin borrar restricciones ni convertir horas históricas. No se afirma que ya haya fallado. |
| CHECK de discapacidad/estado de sección | Comparar existencia real con SQL y validar filas. Tener las columnas no demuestra que existan todos los CHECK. |
| FKs y PK compuesta secciones_periodos | Diseño usa referencias a PK/UNIQUE; MySQL 8.4 restringe claves referenciadas no estándar. Auditar orden/tipos de índices y relaciones reales; no relajar globalmente esa protección. |
| Migraciones DROP INDEX seccion_id/estudiante_id | Dependen de nombres/estado anterior. No ejecutar todas nuevamente sobre esquema ya restaurado. |
| Colaciones | Mantener utf8mb4_unicode_ci y ascii_bin de operaciones QR. No sustituir por defaults 0900 sin analizar unicidad/comparaciones. |
| Windows frente a RDS/Linux | lower_case_table_names local=1; auditar casing de objetos/dump. Consultas inspeccionadas usan minúsculas. Resolver antes de crear/restaurar, no después. |
| TIMESTAMP / DATETIME / DATETIME(3) | Conservar tipos y milisegundos; TIMESTAMP convierte por sesión y DATETIME no. No desplazar todos cinco horas. |
| NOW, CURRENT_DATE, DATE_FORMAT, CONCAT, GROUP_CONCAT, COALESCE, CASE, UPPER/LOWER, EXISTS, UNION | Disponibles en MySQL; verificar resultados, agrupación ONLY_FULL_GROUP_BY y group_concat_max_len. No se detectó dependencia evidente de RETURNING o secuencias MariaDB en runtime revisado. |
| ON DUPLICATE KEY UPDATE estado=VALUES(estado) | Forma admitida en 8.4, VALUES deprecado en ese contexto. Evaluar alias de fila en futura adaptación y regresión, no declarar incompatibilidad fatal sin ensayo. |
| SELECT FOR UPDATE / START TRANSACTION READ ONLY / PDO | Disponibles; probar locks, rollback y consistencia de preview con latencia remota. DDL tiene commit implícito; no es rollback ordinario. |
| information_schema / SHOW CREATE TABLE | Disponibles, pero formato y representación de metadatos pueden variar. Validar detecciones de SchemaVersion y permisos mínimos. |
| Autenticación SQL | MySQL 8.4 utiliza caching_sha2_password y restringe mysql_native_password; usar cliente PHP/mysqlnd actualizado y TLS, no reactivar plugins antiguos sin motivo. |
| Restricciones administradas RDS | No hay SSH al host DB ni SUPER pleno. Excluir cuentas/tablas mysql, DEFINER ajenos y SET/GTID administrativos según dump. No restaurar archivos físicos MariaDB ni privilegios de XAMPP. |

Referencias: [generadas MySQL](https://dev.mysql.com/doc/refman/8.4/en/create-table-generated-columns.html), [CHECK](https://dev.mysql.com/doc/refman/8.4/en/create-table-check-constraints.html), [FK](https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html), [cambios 8.4](https://dev.mysql.com/doc/refman/8.4/en/mysql-nutshell.html), [upsert](https://dev.mysql.com/doc/refman/8.4/en/insert-on-duplicate.html), [características RDS MySQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/MySQL.Concepts.FeatureSupport.html). No sustituyen el ensayo pendiente.

### Variables y configuración futura de PHP

DB_HOST será el **endpoint DNS de RDS**, DB_PORT=3306; nunca localhost, IP de XAMPP ni computadora escolar. DB_NAME/DB_USER/DB_PASS serán propios de RDS y privados. Preservar QR_TOKEN_KEY existente; SESSION_SECURE=true y VITE_API_URL=/api. Si se añaden variables DB_SSL_CA/DB_SSL_VERIFY_SERVER_CERT, son propuestas: el backend todavía no las interpreta. Preparar opciones PDO de CA/verificación y procedimiento de rotación del bundle, sin cambiar código en esta revisión.

Conservar America/Lima de PHP y el INIT_COMMAND PDO -05:00 en toda conexión, incluida recreación. Una política explícita de time_zone en RDS complementa pero no reemplaza esa sesión. Los hashes de SIGAE en usuarios.password_hash son distintos de las credenciales SQL y deben preservarse exactamente. SQL de instalación nueva no se ejecutará encima de tablas restauradas.

## 14. Migración inicial y despliegue propuestos — no ejecutados

1. Aprobar versión revisada, presupuesto EC2+RDS, región/AZ, cuota, motor 8.4 menor disponible, disponibilidad, dominio, RPO/RTO y datos que se transferirán. La fase 2 genera YAML para revisión; no implica ejecutar stack o migración.
2. Inventariar SHOW CREATE TABLE, columnas generadas, índices, FKs, CHECK, objetos y conteos del origen. Confrontar SQL/migraciones y resolver diferencias como tutorias.vigente con propuesta y evidencia. No reconstruir historia ni asumir equivalencia de esquema.
3. Generar un **dump lógico consistente** desde copia autorizada: herramienta compatible con MariaDB, snapshot transaccional InnoDB, UTF-8 y política horaria explícita, sin DDL concurrente. No backup físico MariaDB ni herramienta de upgrade MySQL presentada como validador directo de MariaDB.
4. Para corte final, detener escrituras del origen, generar dump definitivo con checksum, conservar copia cifrada restaurable. Exportar datos de aplicación, no las tablas del sistema mysql ni cuentas root. Controlar columnas generadas para que no reciban valores INSERT explícitos.
5. Transferir dump cifrado a EC2 por canal administrativo/SSM o S3 privado temporal. Restaurar desde EC2 al **endpoint privado RDS con TLS**. No publicar 3306 ni conectar RDS permanentemente a la red del colegio.
6. Probar DDL y carga primero en RDS MySQL de ensayo autorizado. Ajustes de compatibilidad solo en artefacto de migración revisado, sin modificar origen automáticamente. Si se desactiva FOREIGN_KEY_CHECKS durante carga, reactivarlo no valida filas previas: auditar huérfanos y rechazar diferencias. No ignorar fallos y continuar como si la restauración estuviera completa.
7. Comparar 22 tablas esperadas, tipos/defaults/colaciones, CHECK, índices, FKs y expresiones. Validar conteos y agregados deterministas por PK; conservar IDs, AUTO_INCREMENT apropiado, códigos y relaciones. No reproducir múltiples veces migraciones ya aplicadas.
8. Validar fechas de Perú: PHP America/Lima y PDO -05:00. Si el dump normaliza TIMESTAMP a UTC, restaurarlo con contexto UTC explícito; si contiene hora civil, usar -05:00 coherente en exportación/restauración. No aplicar ambas conversiones. Contrastar TIMESTAMP, DATETIME y DATETIME(3), ingreso puntual 07:55 y captura/recepción offline.
9. Crear usuario SQL mínimo de aplicación separado del de migración. Probar desde PHP en EC2 conexión, caching_sha2_password, CA/hostname TLS, cipher, SELECT y transacciones sintéticas. Una CA equivocada debe fallar. Confirmar acceso solo por SG-EC2 y ausencia de ruta pública a RDS.
10. Preservar usuarios.password_hash, version_acceso, códigos e IDs QR. Transferir QR_TOKEN_KEY por canal privado separado y recuperar el mismo token existente. No regenerar claves ni importar usuarios SQL de XAMPP.
11. Probar roles/CSRF, filtros, tutorías, reportes/Excel/PDF, preview de importación sin escrituras, confirmación obsoleta, QR online/offline, idempotencia y rollback. Ejecutar carga sintética y comparar historial exacto; npm test no debe apuntar a producción.
12. Publicar frontend y PHP en EC2 con HTTPS, conectados exclusivamente a RDS. **Comprobar funcionamiento con XAMPP y la computadora de origen apagados**. Evitar dos bases aceptando escrituras reales y resolver colas del dominio anterior antes del cambio DNS.
13. Habilitar backups RDS, retención/ventanas y protección de borrado; ensayar restauración privada a otro recurso temporal. Controlar y retirar recursos de ensayo. Si se revierte la publicación después de recibir datos en RDS, conciliar antes: no volver a una copia local antigua descartando asistencias.

No se generó respaldo ni se ejecutó ninguno de estos pasos. [AWS: importación a RDS MySQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/MySQL.Procedural.Importing.Other.html).

## 15. Optimización del consumo sin eliminar RDS

Para demo, coordinar arranque/parada de ambos servicios y supervisar el reinicio RDS a siete días. La app necesita RDS disponible durante jornada/sincronización. Preferir inicialmente control manual antes de añadir automatización; una alerta no garantiza apagado inmediato.

Single-AZ en AZ de EC2, gp3 base, sin réplica/Proxy, retención acotada y monitoreo básico reducen consumo manteniendo el requisito MySQL. Medir antes de escalar; no importar lotes durante ingreso QR si compiten por locks. Limitar crecimiento de storage/logs y limpiar snapshots/AMIs/copias innecesarias. Ni terminar EC2 ni cerrar navegador elimina costos RDS. No reducir la cifra sustituyendo RDS por una DB dentro de EC2.

## 16. Limitaciones y pendientes

No se accedió a la cuenta AWS ni se crearon recursos. Los precios RDS provienen del catálogo público, no de una cotización privada; saldo, elegibilidad EC2/RDS, cuotas y fecha de vencimiento quedan pendientes. No se ejecutó MySQL 8.4 ni se restauró una copia. Esta es una evaluación estática con metadatos locales de solo lectura, sin consulta de filas personales para esta revisión.

Antes del YAML, confirmar disponibilidad región/versión/clase, memoria/carga, usuarios/estaciones, volumen de datos/backups, dominio, CA, secretos, RPO/RTO, residencia de datos y presupuesto Single-AZ o Multi-AZ. La adaptación PDO TLS aún debe prepararse en fase autorizada; el YAML por sí solo no modifica PHP.

Aceptar compatibilidad exige ejecutar DDL/copia/consultas en MySQL 8.4: tutorias.vigente, CHECK temporal, SQL_MODE y casing son puntos explícitos de revisión. Si algo falla, presentar una solución equivalente con evidencia y autorización, sin sustituir motor por MariaDB ni retirar restricciones para aparentar éxito.

## 17. Conclusión y arquitectura definitiva corregida

**EC2: frontend compilado Vite, backend PHP MVC, Apache y HTTPS. RDS for MySQL: única base SIGAE. VPC: una subred pública EC2 y dos privadas RDS en AZ distintas. SG-RDS: 3306 exclusivamente desde SG-EC2. RDS: PubliclyAccessible=false.** Sin NAT Gateway, ALB, DB instalada en EC2 ni dependencia operativa de XAMPP.

MySQL 8.4 es candidato sujeto a ensayo y versión menor regional. Con EC2 t3.micro y RDS db.t4g.micro continuos, la referencia sin promociones es **USD 26.82/mes más backups facturables, transferencia, DNS y extras**; el ejemplo explícito de 5 GB-mes adicionales de backup lleva a USD 27.30 antes de T/O. Beneficios se aplicarán únicamente tras verificarse por servicio en la cuenta.

**Fase 1 corregida:** solo se actualizó `Analisis despliege.md`. No se modificaron código, configuración, esquema ni registros; no se generó dump, no se migró ni se desplegó infraestructura y no se generó YAML. Se espera revisión y aprobación para la fase 2 de generación de YAML; ejecutar recursos/migración requerirá su autorización correspondiente.

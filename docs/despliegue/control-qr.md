# Control de ingreso independiente y QR del estudiante — SIGACE

Entrega: 20/10/2026. Se conserva la aplicación operativa Vanilla JS/Vite/Tailwind v4 y el backend PHP MVC/PDO/sesiones.

## Análisis inicial

Se revisaron README, SQL, rutas, autenticación, roles, estudiantes, calendario, horarios y la implementación real de asistencia. Se inspeccionaron en MySQL las definiciones de `codigos_qr` y `asistencias`, sus restricciones, motores y conteos, sin consultar ni publicar tokens institucionales.

`codigos_qr` ya pertenece al estudiante, no a la matrícula. Tiene `codigo_hash` único, estado activo y fechas de emisión/desactivación. No había generación, descarga o lectura operativa. `#/control-qr` era una ruta pendiente para Administrador/Auxiliar. La ficha del estudiante ya utilizaba un modal con datos personales, apoderados y matrículas. La asistencia por listas y su control de calendario/horarios ya funcionaban.

Se reutiliza ese modelo: no hay migraciones ni tablas nuevas. Los prototipos de Figma y su infraestructura permanecen intactos. La imagen facilitada se usó como referencia visual; no se copiaron sus estadísticas, hora editable, botón de simulación ni datos de ejemplo.

## Dos experiencias independientes

### Ficha del estudiante

En Estudiantes → Detalle aparece una sección QR que consulta exclusivamente al estudiante seleccionado. Permite visualizar el código vigente, descargar PNG y preparar impresión con el nombre completo debajo. El PNG no incluye documento, código estudiantil ni otros datos de la ficha.

El administrador puede emitir el primer QR, desactivar o regenerar. La regeneración/desactivación exige confirmación y motivo, invalida los códigos activos anteriores y conserva las filas históricas. Una revisión opaca impide que una ficha desactualizada regenere silenciosamente otro código más reciente. La auxiliar puede consultar, descargar e imprimir; no gestionar códigos.

Abrir la ficha no genera ni cambia el código. Actualizar datos personales tampoco lo regenera. La descarga e impresión vuelven a consultar el backend para utilizar los nombres actuales y el código realmente vigente. Cada componente/canvas está asociado al identificador seleccionado; se comprueba la correspondencia de la respuesta.

La imagen tiene fondo blanco, QR negro, margen silencioso de cuatro módulos y escala entera de 16 píxeles por módulo; el lienzo tiene al menos 960 píxeles de ancho. Los nombres largos se distribuyen en líneas debajo. La impresión utiliza una tarjeta de 80 mm de ancho, sin estirar el QR de forma independiente del nombre.

### Pantalla de ingreso

`#/control-qr` es una vista dedicada sin sidebar ni navbar del panel habitual. Tiene sus propios controles de regreso/logout, cámara, entrada de lector físico, estado de jornada, contadores reales y resultado de la lectura. Se puede abrir directamente, sin pasar por Asistencias, pero exige la sesión existente y rol Administrador o Auxiliar. Un docente recibe acceso denegado.

El router conserva el layout habitual al navegar entre módulos normales. Al entrar/salir del control QR ejecuta su limpieza de recursos y reconstruye el panel cuando corresponde. No se creó otro login ni una sesión diferente.

La cámara se inicia por una acción explícita y utiliza, si existe, la cámara orientada al entorno. Puede detenerse sin cerrar la pantalla. Los controles del decodificador y las pistas del MediaStream se detienen al salir de la ruta, cerrar sesión, ocultar la página o abandonar el documento. Una respuesta tardía al permiso de cámara comprueba si la vista ya fue cerrada/cancelada antes de conservar el flujo. Se retiran intervalos y escuchadores al disponer la vista.

El lector físico compatible debe funcionar como teclado, entregar el contenido literal del QR y terminar con Enter. Se utiliza el campo dedicado; también se puede pegar el token. No acepta el DNI como sustituto. Las lecturas de teclado entran en una cola acotada y se procesan consecutivamente. La cámara evita reenvíos continuos del mismo fotograma, pero el backend sigue siendo responsable de la unicidad.

Se muestra inmediatamente ingreso registrado, lectura duplicada, código inválido/desactivado, estudiante inactivo, falta de matrícula, jornada incompatible o error. No se abren modales por cada estudiante ni se recarga la página.

## Contenido y persistencia del QR

El texto codificado tiene formato `SIGACE1.` seguido de un valor opaco de 256 bits. Se deriva mediante HMAC-SHA256 con una clave privada y los identificadores internos estables de la fila QR y del estudiante. Los identificadores no aparecen en claro en el token. No se utiliza ni se codifica DNI, documento extranjero, nombre o correo.

En `codigo_hash` se almacena SHA-256 del token, no su texto. El backend puede recuperar el mismo token para reimpresión utilizando la clave persistente; una regeneración crea otra fila y otro token. El servidor busca el hash, valida estado y asociación, y no ofrece consulta pública por token.

Se permite preparar el identificador de un estudiante activo independientemente de una matrícula específica. Su uso para ingreso se valida contra la matrícula actual de Secundaria. Por tanto, emitir una tarjeta no habilita QR como mecanismo de asistencia de Primaria.

**Configuración privada necesaria:**

```powershell
C:/xampp/php/php.exe backend/scripts/init-qr-key.php
```

El script añade una clave aleatoria `QR_TOKEN_KEY` únicamente al `backend/.env` local cuando falta. Nunca la muestra, no modifica credenciales MySQL y conserva una clave válida existente. Ya fue ejecutado en el entorno local. No se debe incluir la clave en Git, en el frontend ni en archivos públicos.

En EC2 + Docker conservar **la misma clave junto con una copia protegida del respaldo de MySQL**. Se suministrará en el `.env` privado montado como solo lectura en `app`, independiente de la imagen. No ejecutar una rotación rutinaria al actualizar/desplegar. Una clave distinta impide recuperar las tarjetas anteriores; el sistema lo informa, en vez de inventar una nueva. Los códigos emitidos que sigan activos conservan su validación por hash hasta que se desactiven/regeneren explícitamente.

Hay tres códigos institucionales anteriores a esta implementación. Si su hash no corresponde al mecanismo recuperable, la ficha informa esa situación. No se sustituyen automáticamente. El administrador puede regenerarlos explícitamente cuando esté autorizado a distribuir nuevas tarjetas. Las copias anteriores deberán retirarse.

## Reglas compartidas con asistencia

La recepción QR vive en el modelo `Attendance`, no en un sistema paralelo. Se extrajeron una transacción común y la clasificación del ingreso para reutilizarlas en lista/manual/QR, manteniendo el comportamiento de los endpoints anteriores.

En cada lectura se vuelve a validar:

1. Sesión, CSRF y permiso del operador en el middleware existente; cuenta/rol revalidados en la transacción.
2. Un único año activo vigente para la fecha del servidor y una jornada PRESENCIAL configurada.
3. Token con formato válido, hash existente, QR activo y una única configuración activa por estudiante.
4. Estudiante ACTIVO, una matrícula MATRICULADO del año, fecha de matrícula válida y sección de Secundaria.
5. Ausencia de asistencia previa para la matrícula/jornada.
6. Un único horario aplicable, inicio ≤ hora actual < cierre y clasificación Presente/Tardanza según la tolerancia existente.

No se aceptan fecha, hora ni estado suministrados desde el lector. Se utiliza exclusivamente la hora PHP del servidor (America/Lima). Una fecha que cambia durante la transacción exige volver a escanear, evitando asociar una hora nueva al día anterior.

VIRTUAL y SIN_CLASES bloquean el ingreso QR. Primaria presencial y ambos niveles virtuales siguen utilizando listas docentes. No se genera ninguna falta automáticamente. No se permite un nuevo ingreso después del cierre ni se inventa un procedimiento de llegada tardía extraordinaria.

Se conservan las restricciones únicas existentes y se utilizan transacciones/bloqueos compatibles con los módulos anteriores. Dos lecturas simultáneas producen una inserción y una respuesta de duplicado. Una lectura duplicada no modifica estado, hora ni método, aunque el registro anterior sea MANUAL o DOCENTE. Si el código fue desactivado/regenerado, el anterior se rechaza incluso cuando ya existía asistencia.

Los permisos de escritura del endpoint general de Asistencias no cambian: el administrador conserva la consulta allí. Su acceso al registro QR corresponde a la ruta de control de entrada que ya estaba autorizada para Administrador/Auxiliar.

## Dependencias

Se añadieron solo al frontend operativo:

- [qrcode](https://github.com/soldair/node-qrcode), para codificar y dibujar QR reales.
- [@zxing/browser](https://github.com/zxing-js/browser), para lectura continua con cámara y control del flujo de vídeo.

Se cargan de forma diferida cuando se necesita generar la imagen o iniciar la cámara. No se envían códigos, imágenes ni nombres a servicios externos. La instalación reportó cero vulnerabilidades en su auditoría; no se cambiaron las dependencias de los prototipos. La compilación final separa el decodificador de cámara en su propio archivo JS.

## Archivos

| Creado | Propósito |
| --- | --- |
| `backend/app/Models/StudentQr.php` | Emisión, recuperación estable, regeneración y desactivación |
| `backend/app/Controllers/QrController.php` | API protegida de ficha y lector |
| `backend/scripts/init-qr-key.php` | Configuración local segura de la clave persistente |
| `frontend/src/services/qrService.js` | Comunicación con API existente |
| `frontend/src/utils/qrImage.js` | Imagen PNG con nombre e impresión |
| `frontend/src/components/ui/StudentQrSection.js` | Sección reutilizable dentro de la ficha |
| `frontend/src/pages/control-qr/ControlQrPage.js` | Vista independiente, cámara y lector de teclado |
| `backend/tests/qr-mysql.php` | Reglas de QR y asistencia en base aislada |
| `backend/tests/qr-concurrency.php` | Lecturas y regeneraciones simultáneas |
| `backend/tests/qr-http.mjs` | Autenticación, permisos, CSRF y operaciones reales |
| `backend/tests/qr-image.mjs` | Decodificación del PNG y comprobación de su contenido |
| `docs/capturas/control-qr-pruebas.png` | Evidencia de escritorio con datos aislados |
| `docs/capturas/control-qr-movil.png` | Evidencia adaptable |
| `docs/capturas/qr-estudiante-prueba.png` | PNG descargado realmente desde una ficha de prueba |
| Este documento | Instalación, auditoría, resultados y pendientes |

| Modificado | Motivo |
| --- | --- |
| `backend/app/Models/Attendance.php` | Reutilizar transacción/clasificación y añadir ingreso/estado QR |
| `backend/routes/api.php` | Rutas protegidas QR sin cambiar las anteriores |
| `.env.example` de la raíz | Única plantilla: instrucción de clave privada, sin incluir una clave real |
| `backend/tests/serve-fixture.php` | Clave temporal independiente cuando la proporciona el fixture |
| `frontend/src/pages/estudiantes/EstudiantesPage.js` | Montar la sección QR en el detalle existente |
| `frontend/src/router/index.js` | Vista independiente y limpieza al navegar/logout |
| `frontend/src/router/routes.js` | Conectar la ruta existente `#/control-qr` |
| `frontend/package.json`, `frontend/package-lock.json` | Bibliotecas específicas de QR |
| `backend/.env` local, no versionado | Añadir la clave privada; conserva las demás variables |

No se eliminaron archivos de aplicación ni se modificaron README, esquema SQL, tablas, columnas, prototipos, estilos comunes o dependencias de la raíz.

Respaldo previo sin credenciales: `.temp/architecture-backups/before-qr-20261020-212421.zip` y manifiesto SHA-256, con 151 archivos y rutas relativas. No existe repositorio Git en esta carpeta.

Se verificaron los 151 contenidos del ZIP contra su manifiesto. Los prototipos, el README y el SQL oficial conservaron sus hashes.

## Endpoints

```text
GET  /api/estudiantes/qr?id=...
POST /api/estudiantes/qr/generar?id=...
POST /api/estudiantes/qr/regenerar?id=...
POST /api/estudiantes/qr/desactivar?id=...
GET  /api/control-qr
POST /api/control-qr
```

Lectura de ficha: Administrador/Auxiliar. Gestión: Administrador. Control de ingreso: Administrador/Auxiliar. Todos exigen sesión; todos los POST exigen CSRF.

Gestión recibe `revision` y, para regenerar/desactivar, `motivo`. El POST de ingreso recibe `{token}` en el cuerpo JSON, nunca en la URL. El resultado incluye estudiante, grado/sección, hora, estado, método y `duplicado`. No devuelve documentos ni la clave privada. Las respuestas mantienen `Cache-Control: no-store`.

## Reproducción local histórica y despliegue en EC2

Los comandos locales siguientes corresponden a la fase funcional original. La publicación definitiva seguirá la [guía EC2 + Docker](guia_ec2_docker.md), con Apache/PHP y MySQL en la misma EC2, volúmenes persistentes y HTTPS. Las pruebas históricas no constituyen certificación de ese despliegue.

Con MySQL y `backend/.env` ya configurados:

```powershell
C:/xampp/php/php.exe backend/scripts/init-qr-key.php
C:/xampp/php/php.exe -S 127.0.0.1:8000 -t backend/public
```

En otra terminal:

```powershell
cd frontend
npm install
npm run dev
```

Abrir Estudiantes → Detalle para la tarjeta y `#/control-qr` para el ingreso. No hay migración de esta fase. Se conserva la migración académica previa.

La cámara necesita HTTPS en despliegue o un origen local permitido por el navegador. Acceder desde un celular a una IP LAN mediante HTTP no garantiza acceso a cámara; no se deshabilitan protecciones del navegador. El usuario debe conceder el permiso. El lector USB en modo teclado requiere enfocar el campo y configurar Enter como terminador.

## Pruebas ejecutadas

Se creó la base aislada `sigae_test_20261020_213228_5c2911`. Todos los scripts de escritura validan el prefijo del fixture. Se usó una clave de QR aleatoria y exclusiva de pruebas. No se generaron QR ni asistencias de prueba en la base institucional.

| Prueba/comando desde raíz | Resultado real |
| --- | --- |
| `php backend/tests/students-mysql.php` | 20 comprobaciones correctas |
| `php backend/tests/academic-mysql.php` | 19 correctas |
| `php backend/tests/calendar-mysql.php` | 21 correctas |
| `php backend/tests/users-mysql.php` | 28 correctas |
| `php backend/tests/attendance-mysql.php` | 26 correctas tras compartir la lógica con QR |
| `php backend/tests/attendance-concurrency.php` | 3 correctas |
| `php backend/tests/qr-mysql.php` | 26 correctas: contenido, hash, estabilidad, nombres, matrícula anual, permisos, Presente/Tardanza, inválido/desactivado/regenerado, calendario y horario |
| `php backend/tests/qr-concurrency.php` | 2 correctas: una asistencia ante lecturas simultáneas y conflicto de regeneraciones |
| `php backend/tests/students-edge.php` | 2 correctas |
| `php backend/tests/users-concurrency.php` | 3 correctas |
| `php backend/tests/academic-concurrency.php` | 3 correctas |
| `php backend/tests/academic-history.php` | 4 correctas |
| `node backend/tests/qr-image.mjs` | PNG generado decodifica el token esperado |
| `node backend/tests/qr-image.mjs .temp/qr-browser-descargado.png` | El PNG descargado por la interfaz decodifica exactamente el token del estudiante elegido |
| `node backend/tests/qr-http.mjs` | 401/403, CSRF, ingreso, fecha/hora del servidor, duplicado, regeneración, desactivación y logout correctos |
| `node backend/tests/attendance-http.mjs` | Regresión de listas, roles, justificación y persistencia correcta |
| `node backend/tests/students-http.mjs` | Regresión de estudiantes correcta |
| `node backend/tests/users-http.mjs` | Regresión de usuarios/docentes correcta |
| `node backend/tests/academic-http.mjs` | Regresión académica/calendario/horarios correcta |
| `node backend/tests/http-security.mjs` con URL de pruebas | Cookie, CSRF, 401, 422, 404 y ausencia de CORS abierto correctos |
| `php -l` sobre PHP propio del backend | 47 archivos sin errores de sintaxis |
| `npm run build` en frontend | Correcto; generador y lector en archivos diferidos |

Son 157 comprobaciones PHP etiquetadas PASS, seis suites HTTP y dos verificaciones de PNG. Los comandos PHP se ejecutaron con `C:/xampp/php/php.exe`. Para reproducirlos, comenzar por un fixture nuevo y seguir el orden indicado; algunos scripts no admiten repetirse sobre la misma base. El servidor HTTP de pruebas fue `php -S 127.0.0.1:8001 -t backend/public backend/tests/serve-fixture.php`; Vite de navegador usó `localhost:3003` con proxy a ese servidor, separado de la pestaña existente del usuario.

En navegador se verificaron: inicio de sesión administrativo, ficha y visualización del QR, descarga PNG real, revisión visual de nombre/ausencia de documento, pantalla independiente sin sidebar, lectura mediante entrada de teclado, resultado de ingreso y lectura duplicada consecutiva sin recarga, contadores reales, regreso al panel, logout y ruta privada bloqueada. No se capturaron errores/avisos de consola en el flujo. Se comprobó escritorio y móvil; con viewport móvil solicitado de 390×844 el ancho útil fue 375 sin desbordamiento horizontal general.

Los conteos institucionales permanecieron: 3 QR, 3 asistencias, 3 justificaciones, 4 matrículas y 9 jornadas. No se cambiaron sus tokens ni registros históricos.

Limpieza final realizada: pestaña y servidores temporales cerrados, cuentas de prueba deshabilitadas y base aislada de esta ejecución retirada. Se eliminaron el fixture con las contraseñas/clave QR temporales y la descarga temporal. Se conservaron únicamente las evidencias ficticias en `docs/capturas` y los respaldos privados en `.temp`. La clave permanente del backend se conserva en su `.env`, sin publicarla. La pestaña existente del usuario no se modificó.

## Pendientes y límites verificables

- **No se probó una cámara, un lector USB físico ni una impresora reales.** La lectura por cámara está implementada con la biblioteca de vídeo; se verificó su decodificador con PNG y el ingreso por teclado/navegador, pero eso no sustituye la prueba del dispositivo. La impresión está implementada mediante un documento de impresión con la imagen completa; no se afirmó haber impreso en papel ni validado todos los diálogos de impresión del navegador.
- Probar en el dispositivo final: conceder cámara, escanear una agenda, comprobar lectura consecutiva y duplicada, detener y salir comprobando que se apague el indicador de cámara. Probar también el lector HID con terminador Enter y la impresión a 80 mm con sus márgenes.
- No se probó el despliegue en EC2/Docker ni conectividad HTTPS desde un celular. Se conserva la compatibilidad del backend y no se instalaron servicios externos.
- El esquema conserva fechas/estado de cada QR, pero no tiene columnas para motivo y autor de desactivación. El motivo de confirmación se valida, sin afirmar que exista una bitácora persistente de ese texto. Añadir dicha trazabilidad requeriría una migración acordada si se solicita.
- Los QR institucionales heredados no recuperables no se migran ni regeneran automáticamente. Se requiere decisión administrativa para distribuir reemplazos.
- No se generan faltas automáticas ni se permiten ingresos posteriores al cierre. Se conserva la regla anterior, sin crear una excepción silenciosa.

Estado: ambas experiencias están implementadas e integradas con la misma asistencia y base de datos. Las verificaciones de software y PNG pasaron; la validación final de cámara/lector/impresora requiere el hardware de uso real.

# Reportes de asistencia

Implementación del 20 de octubre de 2026. Aplicación operativa en `frontend/`, API PHP MVC en `backend/`. Sin cambios de esquema, README, prototipos React ni dependencias.

## Análisis y decisiones

Se revisaron README, arquitectura, esquema SQL, documentación de asistencia, rutas, servicios, modelos y pruebas existentes. El reporte era una ruta pendiente. Se reutilizan PDO, sesiones, roles, cliente API, validador de identificadores/fechas, catálogos de estudiantes, equivalencias históricas de asistencia, Card y layout persistente.

Relaciones: asistencia → matrícula → estudiante/persona, sección → grado → nivel y año escolar; asistencia → calendario y justificación. La justificación es única por asistencia, por lo que el JOIN no multiplica registros. No se consulta ni exporta contraseña, QR, teléfono, correo, documento de identidad ni motivo de justificación.

MySQL institucional respondió y tiene 20 tablas InnoDB. Conteos de inicio y final iguales: 3 asistencias, 4 matrículas, 10 fechas de calendario y 3 justificaciones. Las consultas institucionales fueron de lectura. Los estados históricos PUNTUAL/AUSENTE se presentan como Presente/Falta mediante la equivalencia existente, sin actualizar tablas.

Las justificaciones históricas asociadas a estados diferentes de JUSTIFICADO producen un aviso. Se conserva el estado vigente de asistencia; no se infiere otro estado a partir de la mera existencia de una justificación. Registros inconsistentes en jornadas no lectivas se conservan con advertencia, sin fabricar faltas. Los datos históricos de estudiantes actualmente inactivos no se excluyen.

No existen bimestres institucionales ni códigos de UGEL/gestión en el esquema. Bimestral utiliza las fechas indicadas explícitamente por el usuario. No se copiaron esos códigos ni las personas/cifras de las imágenes. El porcentaje mostrado es `(Presentes + Tardanzas) / registros filtrados`; incluye justificados en el denominador. No equivale a cobertura de matrícula.

## Funciones y API

Ruta SPA `#/reportes`, compartida por ADMINISTRADOR y AUXILIAR. DOCENTE queda excluido en router y backend. Todas las rutas requieren sesión y rol válidos:

- `GET /api/reportes/catalogos`: años, niveles, grados, secciones y estados reales.
- `GET /api/reportes/estudiantes`: búsqueda de matriculados del año y ámbito académico, hasta 50 coincidencias y aviso de más resultados.
- `GET /api/reportes`: consulta de asistencias con filtros `anio_escolar_id`, `fecha_inicio`, `fecha_fin`, `tipo`, `nivel_id`, `grado_id`, `seccion_id`, `estudiante_id`, `estado`.
- `GET /api/reportes/excel`: mismos filtros y `revision` obtenida al consultar. Devuelve XLSX binario. Responde 409 si cambió el contenido y 422 si no hay filas. No escribe información, por lo que no añade una operación CSRF de escritura.

Tipos: diario, mensual, bimestral de fechas explícitas y rango. Nivel/grado/aula/estudiante son filtros combinables, no pantallas duplicadas. Se valida pertenencia académica, existencia de filtros, fechas reales, orden y periodo dentro del año escolar. Años cerrados siguen consultables. Máximo 366 días y 30 000 registros; al superarlo se pide reducir el ámbito. La consulta limita en SQL antes de descargar todos los históricos.

La pantalla distingue estudiantes únicos, registros y estados. Incluye gráficos de distribución y barras apiladas por fecha, resumen por aula, detalle paginado de 50 filas, búsqueda de estudiante, limpieza, carga, error y estado vacío. Cambiar filtros inhabilita la exportación hasta consultar. Cambiar entre resumen y detalle conserva la consulta.

Los días sin registros no se convierten en faltas y no se presupone modalidad presencial sin calendario. El indicador de estudiantes cuenta solo personas con registros que coinciden con todos los filtros, no todos los matriculados del aula.

## Excel

Open XML `.xlsx` real producido por PHP y empaquetado ZIP con deflate/CRC. No es CSV renombrado. No requiere Composer adicional, extensión ZIP ni Node en producción. Contiene Resumen, Detalle y matrices por aula/mes con días y abreviaturas de semana, encabezados institucionales, criterios, fecha/hora de generación, anchos, estilos, porcentajes, formatos de fecha/hora y paneles inmovilizados.

Las matrices incluyen únicamente estudiantes con registros coincidentes. `. = Presente`, `T = Tardanza`, `F = Falta`, `J = Justificado`, `SC = Sin clases`, `NC = Sin calendario`. Una celda vacía significa que no hay registro coincidente con los filtros; no afirma ausencia ni asistencia. No se inventaron estados de traslado, retiro, fallecimiento o tardanza justificada.

Pantalla y descarga emplean el mismo método de consulta. La revisión SHA-256 cubre filtros, filas, nombres, calendario y resultados, excluyendo la hora de generación. Si cambiaron después de la consulta, se exige actualizar antes de exportar. Los textos se escriben como cadenas XML explícitas, nunca como fórmulas ejecutables. Fechas y horas son valores numéricos tipados con formato Excel.

## Archivos

Nuevos:

- `backend/app/Models/AttendanceReport.php`: validación, búsqueda, consulta y agregados.
- `backend/app/Controllers/ReportController.php`: permisos, consulta y descarga con revisión.
- `backend/app/Services/ReportWorkbook.php`: libro Open XML y empaquetado XLSX.
- `frontend/src/services/reportService.js`: llamadas a los cuatro endpoints.
- `frontend/src/pages/reportes/ReportesPage.js`: filtros, tablas, gráficos y descarga.
- `backend/tests/reports-mysql.php`, `backend/tests/reports-http.mjs`: comprobaciones específicas reproducibles.
- Esta documentación y capturas `docs/capturas/reportes-pruebas.png`, `reportes-movil.png`.

Modificados: `backend/routes/api.php` registra las rutas; `frontend/src/router/routes.js` activa la vista; `frontend/src/services/api.js` añade recepción de XLSX binario conservando el manejo de errores JSON y sesión existente. No se eliminaron archivos operativos.

Copia previa: `.temp/architecture-backups/before-reports-20261020-231502.zip`, con manifiesto SHA-256 de 128 archivos. Se verificaron los archivos contenidos y que, entre los originales respaldados, solo cambiaron los tres archivos de integración mencionados.

## Verificación ejecutada

En una base nueva y aislada `sigae_test_*`, siguiendo este orden:

| Comando | Resultado |
| --- | --- |
| `php backend/tests/students-mysql.php` | 20 PASS |
| `php backend/tests/academic-mysql.php` | 19 PASS |
| `php backend/tests/calendar-mysql.php` | 21 PASS |
| `php backend/tests/users-mysql.php` | 28 PASS |
| `php backend/tests/attendance-mysql.php` | 26 PASS |
| `php backend/tests/attendance-concurrency.php` | 3 PASS |
| `php backend/tests/reports-mysql.php` | 24 PASS, repetidas tras ajustar el Excel |
| `node backend/tests/reports-http.mjs` | Roles, 401/403, sesión, revisión y descarga XLSX de ambos perfiles correctos |
| `node backend/tests/attendance-http.mjs` | Correcta: asistencia, correcciones, justificación, roles, calendario y persistencia |
| `node backend/tests/students-http.mjs` | Correcta: registro integral, detalle, duplicados, permisos y desactivación |
| `node backend/tests/users-http.mjs` | Correcta: CRUD, roles, sesiones, contraseña, duplicados y estados |
| `node backend/tests/academic-http.mjs` | Correcta: recursos académicos, asignación/finalización, calendario, horarios y regresión de dashboards |
| `node backend/tests/http-security.mjs` con `SIGAE_TEST_URL=http://127.0.0.1:8001/api` | Correcta: cookies, CSRF, 401, 404, 422 y ausencia de CORS abierto |
| `npm run build` desde frontend | Correcto: 325 módulos |
| `php -l` sobre todos los PHP propios | 51 archivos sin errores |

PHP utilizado: `C:/xampp/php/php.exe`. API aislada: `php -S 127.0.0.1:8001 -t backend/public backend/tests/serve-fixture.php`. Frontend temporal: `VITE_API_PROXY_TARGET=http://127.0.0.1:8001`, puerto 3004. Estos no cambian la configuración operativa habitual.

Al terminar se cerraron exclusivamente la pestaña, la API y el Vite de pruebas de esta ejecución. Se eliminó la base desechable `sigae_test_20261020_231912_727497` y su fixture con credenciales; la base institucional y MySQL de XAMPP se conservaron. Los scripts requieren generar un fixture nuevo antes de repetirlos.

Comprobación independiente con openpyxl: cuatro archivos XLSX, uno descargado desde el navegador y dos por HTTP de distintos roles. Verificados ZIP/CRC/XML, nombres de hojas, conteos, fechas/horas tipadas, filtros y ausencia de fórmulas. El descargado de Secundaria contenía exactamente los dos registros de la consulta mensual, sin filas de Primaria. Se importó el XLSX con Artifact Tool y se renderizaron resumen, detalle y una matriz para inspección visual; se corrigieron las leyendas recortadas de matrices cortas.

Navegador: login administrativo, consulta diaria y mensual filtrada, cambio de gráficos/indicadores, resumen/detalle, descarga real, pantalla vacía de día sin clases y descarga deshabilitada, persistencia tras recarga y error explícito al detener la API. Consola sin errores/avisos en el flujo normal antes del fallo de conexión provocado. Móvil de 390×844: ancho útil 375 y ancho del documento 375, sin desbordamiento horizontal general; las tablas conservan desplazamiento interno. Capturas exclusivamente con datos ficticios de la base aislada.

## Pendientes y límites

- No se abrió el archivo en Microsoft Excel de escritorio ni se probó impresión física o publicación en EC2/Docker. Se comprobó su lectura con dos motores independientes y la descarga real.
- No se probó una carga de 30 000 registros ni tiempos/memoria de PHP y MySQL compartiendo EC2; aplicar filtros y medir antes de subir esos límites. Las matrices por aula/mes pueden producir libros extensos. La publicación seguirá la [guía EC2 + Docker](guia_ec2_docker.md).
- No se configuraron bimestres en una tabla nueva. Sus límites deben indicarse según las fechas aprobadas por la institución.
- Las inconsistencias históricas de justificación requieren revisión autorizada. No se repararon mediante el reporte.
- Los textos extensos o nombres institucionales excepcionalmente largos deben revisarse también en la aplicación de hojas de cálculo utilizada por la institución.
- Se mantuvieron intactos los prototipos de Figma, SQL oficial y módulos operativos ajenos al reporte. No se añadió generación automática de faltas.

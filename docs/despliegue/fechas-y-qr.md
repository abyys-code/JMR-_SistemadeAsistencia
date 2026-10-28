# Fechas peruanas y descargas QR

Implementación del 21/10/2026 sobre la aplicación operativa `frontend/`, reutilizando la API PHP y la generación de QR existentes.

## Uso

- Las fechas se muestran como DD/MM/AAAA en formularios, horarios, calendario, asistencias, detalle de estudiantes y reportes. El selector de calendario sigue disponible junto al campo de texto. Los formularios mantienen internamente YYYY-MM-DD y envían ese mismo valor a la API. La validación impide fechas imposibles y respeta los límites del periodo.
- La descarga individual utiliza `QR-estudiante-Nombres Apellidos.png`, con caracteres de archivo inválidos sustituidos. El token codificado y la imagen de alta resolución se conservan.
- En Registro de estudiantes, el administrador dispone de **Descargar QR activos**. El documento Word A4 contiene hasta doce códigos por página, en tres columnas, con el nombre debajo y guías tenues de recorte. Los PNG están incorporados en el documento: no dependen de enlaces externos.
- El lote recorre todas las páginas de estudiantes activos, crea únicamente los QR sin historial y reutiliza los vigentes. La opción **Reemitir también los QR desactivados** solicita explícitamente su regeneración mediante la API actual; no rota los vigentes. Los estados ambiguos, códigos no recuperables, personas eliminadas o inactivas se excluyen y se informa cuántas quedaron fuera. No se elimina ni se reactiva ningún estudiante.
- La lectura QR tiene instrucciones breves, cámara, campo de lector USB y resultados. Su reloj usa America/Lima, avanza cada segundo y se sincroniza con la respuesta del servidor. Las reglas de disponibilidad siguen consultándose automáticamente cada treinta segundos. Al salir se detienen los temporizadores y la cámara, como corresponde.

## Alcance técnico

Los cambios del panel lector son exclusivamente de frontend. No se cambiaron su cola de lecturas, detección con ZXing, prevención de duplicados, envío de tokens, autenticación, permisos ni reglas del servidor.

La generación masiva utiliza `studentService` y `qrService` existentes; no se añadieron endpoints ni paquetes. La emisión y regeneración conservan revisión, CSRF y autorización actuales. Una descarga interrumpida puede haber emitido parte de los QR; al reintentar se reutilizan, sin regenerarlos silenciosamente.

La única modificación de backend de esta entrega está en `ReportWorkbook.php`: presenta las fechas de los encabezados Excel en formato peruano. Las celdas de fecha mantienen sus valores numéricos y el formato Excel dd/mm/yyyy que ya existía. No se cambiaron las consultas, el esquema ni las fechas almacenadas.

Archivos principales: `utils/formatDate.js`, `utils/dateFields.js`, `utils/qrImage.js`, `utils/qrDocument.js`, `components/ui/BulkQr.js`, `components/ui/StudentQrSection.js`, `pages/control-qr/ControlQrPage.js`, las vistas que muestran fechas, `main.js`, `styles/main.css` y `backend/app/Services/ReportWorkbook.php`. En la demostración React de raíz se ajustó el formateador de fecha a mes numérico.

## Verificación

- `node frontend/tests/format-qr.mjs`: formato peruano, ausencia de desplazamiento de día, conversión ISO, años bisiestos, nombre de archivo y generación DOCX de 25 estudiantes ficticios.
- `frontend/tests/qr-dates.html`, ejecutado con Vite en navegador: presentación de fechas, FormData ISO, rechazo de fecha imposible, cambios programáticos, solo lectura y reset; reloj sin actualización manual; lectura por teclado; lote paginado, reutilización de QR vigente, emisión faltante, exclusión de desactivados/eliminados y reemisión opcional. Utiliza servicios simulados y no consulta datos institucionales.
- Documento de muestra: paquete ZIP y XML comprobados; 25 PNG incorporados. Renderizado con `render_docx.py` y revisión visual de las tres páginas, incluidos nombres largos y caracteres especiales. Un QR renderizado de cada página se decodificó con ZXing y coincidió con el token de prueba original.
- Excel: comprobación de encabezados peruanos y formato numérico dd/mm/yyyy.
- Regresión real en MySQL aislado: `students-mysql.php`, `academic-mysql.php`, `calendar-mysql.php`, `users-mysql.php`, `attendance-mysql.php`, `qr-mysql.php`, `reports-mysql.php`; todas correctas.
- API aislada: `qr-http.mjs`, `reports-http.mjs`, `academic-http.mjs`, `attendance-http.mjs`; todas correctas.
- `qr-image.mjs`: decodificación del PNG con el token real del fixture, correcta.
- Compilaciones de `frontend/` y de raíz, sintaxis PHP/JavaScript y `git diff --check`: correctos.

Los artefactos internos de revisión están en `.temp/qr-dates-review/`, excluido de Git. Se corrigió durante la prueba el reset del campo de fecha; también se hizo la espera del test del reloj tolerante a la limitación de temporizadores en pestañas en segundo plano.

Las pruebas de escritura utilizaron una base nueva con prefijo `sigae_test_`; no se modificaron datos institucionales. Al finalizar se deshabilitaron las cuentas temporales y se retiraron sus contraseñas del fixture. Los servidores de prueba se detuvieron. No se probó una cámara física ni una impresora física; sí el lector por teclado, el documento renderizado y su decodificación.

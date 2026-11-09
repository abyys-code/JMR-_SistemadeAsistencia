# 9. Descarga masiva de QR por nivel académico en PDF

Estado: Implementada; en pruebas finales de impresión física y uso móvil. Plan aprobado por el usuario.

## Funcionamiento comprobado
`frontend/src/components/ui/BulkQr.js` utiliza el catálogo real y ofrece año y grado. Consulta estudiantes activos por páginas, elimina identidades repetidas mediante Map y procesa secuencialmente sus fichas y matrículas del año con aula habilitada. Consulta el QR y llama a `qrService.manage(..., 'generar', revision)` únicamente cuando no es exportable y no tiene historial. Después consulta nuevamente su vigencia. Conserva exclusiones 404/409 y detiene la operación ante otros errores, permitiendo reintentar sin reemplazar códigos emitidos.

Esta generación automática es parte del comportamiento solicitado: debe conservarse exactamente, sin reactivar códigos desactivados ni regenerar códigos con historial. La propuesta anterior de retirarla queda descartada expresamente y nunca fue aprobada.

`Student::listing()` admite nivel_id y año; no hace falta un endpoint nuevo. La vigencia y exportabilidad siguen siendo determinadas por StudentQr y sus validaciones actuales.

## Plan individual
1. Conservar el selector de año. Reemplazar por completo el selector de grado por un selector obligatorio de nivel académico: opción inicial «Selecciona un nivel» y opciones Primaria/Secundaria obtenidas del catálogo real, utilizando sus IDs. No ofrecer «Todos» ni elegir silenciosamente un nivel.
2. Enviar año y nivel_id en todas las páginas de consulta, sin grado_id. Incluir todos los grados y secciones del nivel seleccionado. Comprobar también el nivel de la matrícula del año al preparar cada tarjeta, manteniendo estado y aula habilitada. Bloquear ambos selectores mientras se prepara el archivo.
3. Conservar la secuencia existente: consultar ficha y matrícula, consultar QR, generar únicamente los faltantes que admite la regla actual, recuperar/revalidar QR, preparar imagen y exportar. Mantener códigos activos, tokens, revisiones, validaciones, manejo de errores y procesamiento secuencial. No tocar la generación individual.
4. Sustituir únicamente la construcción final del Word por PDF directo descargable, con MIME application/pdf y extensión .pdf; botón «Descargar QR» y descripción actualizada del formato. No usar una ventana de impresión ni pedir conversiones manuales.
5. Mantener un único documento agrupado por año, nivel, grado y sección, orden de nombres y saltos de grupo; conservar mensajes de progreso, exclusiones y reintento. Si no hay tarjetas válidas, mostrar el error comprensible existente.

## Adaptación de qrDocument.js
Hoy genera un paquete OOXML nativo, no un PDF convertible cambiando la extensión. Ordena y pagina los mismos datos preparados por BulkQr: hasta 12 tarjetas, tres columnas y cuatro filas por página, sin mezclar grupos. A4 vertical de 11906 × 16838 twips, márgenes de 680 twips, columnas de 3500 twips, altura mínima de fila de 3100 twips y QR cuadrado de 1440000 EMU (40 mm). Incluye encabezado de grupo, institución, nombre y aula, centrados, y separadores internos discontinuos.

Propuesta técnica revisada: utilizar jsPDF, cargado mediante importación dinámica al exportar, para sustituir el serializador OOXML. Mantener preparación, agrupación e imágenes QR existentes. Dibujar con las medidas anteriores convertidas a puntos (20 twips por punto; 12700 EMU por punto), insertar los PNG originales sin conversión a JPEG ni reducción de resolución y conservar su margen blanco. Incorporar una fuente TTF local con licencia compatible y glifos para los nombres utilizados, comprobando su correspondencia visual con el Word; incluir variantes normal/negrita si se utilizan. Normalizar texto a NFC, medir y ajustar nombres completos sin recortes. No rasterizar toda la página.

### Comparación técnica y decisión
| Alternativa | Ventajas para SIGAE | Coste y límites |
|---|---|---|
| Generador PDF nativo propio | Control de salida y ausencia de paquete adicional | Obliga a mantener serialización PDF, imágenes, codificación y fuentes, métricas y errores de archivo. No justifica ese trabajo para esta tarea; descartado. |
| pdf-lib | Inserta PNG directamente, dibuja texto y gráficos, ofrece métricas de fuente y páginas explícitas | Es adecuada para tarjetas fijas. Fuentes personalizadas requieren registrar fontkit; tampoco proporciona por sí sola la composición del Word. Alternativa válida, sin ventaja decisiva aquí frente a jsPDF. |
| jsPDF | Generación en navegador, PNG, medidas físicas, páginas explícitas, medición/ajuste de texto y fuentes TTF integradas mediante su API | Añade paquete y fuente local; requiere probar fuentes, imágenes y composición. Recomendada por reunir esas capacidades sin un paquete adicional de fuentes como fontkit. |

Ninguna biblioteca convierte automáticamente el diseño OOXML ni garantiza paginación o fidelidad por instalarla. SIGAE conservará su agrupación y límite de 12 tarjetas, con páginas explícitas; jsPDF resolverá la escritura del archivo, imágenes y fuentes. No se necesita AutoTable, html2canvas ni exportación HTML. Las fuentes estándar no bastan para garantizar cualquier nombre: validar glifos de la TTF elegida, incluidos áéíóú, ü, ñ, mayúsculas, apóstrofos y caracteres combinados; no sustituir silenciosamente letras no soportadas.

Impacto: agregar jsPDF a frontend/package.json y su lockfile, más la fuente local y licencia. Servir todo desde SIGAE, sin CDN, datos enviados a terceros, servicios ni carga PHP adicional. La descarga dinámica evita cargar la biblioteca al abrir el listado; el coste real de transferencia comprimida, memoria y PDF se medirá en build y con un nivel completo, sin estimaciones de tamaño presentadas como mediciones. Seleccionar y fijar en el lockfile una versión revisada al implementar; comprobar avisos de seguridad y usar solo APIs de texto/imagen con datos validados, sin contenido HTML arbitrario.

Fuentes oficiales consultadas: [jsPDF: fuentes TTF y Unicode](https://parallax.github.io/jsPDF/docs/index.html), [jsPDF: imágenes](https://parallax.github.io/jsPDF/docs/module-addImage.html), [pdf-lib: imágenes y fuentes](https://pdf-lib.js.org/docs/api/classes/pdfdocument). Esta recomendación es un análisis de adecuación; no se ejecutó aún una prueba comparativa de rendimiento o fidelidad.

El PDF debe reproducir el resultado del Word, no reinterpretar el diseño. La altura actual es mínima y Word ajusta texto según fuente: antes de cerrar la implementación hay que comparar ambos formatos con nombres cortos/largos y caracteres especiales, comprobando márgenes, contenido, saltos y dimensiones. Si la fidelidad exige otra dependencia o una desviación del diseño, presentar esa necesidad antes de incorporarla. No prometer equivalencia visual sin esa comparación.

`zipFiles` pertenece al empaquetado Word; solo podrá retirarse si se comprueba que no tiene otros consumidores. No se eliminará código por limpieza ajena al alcance.

## Archivos afectados
- `frontend/src/components/ui/BulkQr.js`: selector, filtros, comprobación del nivel y textos de descarga; preservar flujo de QR.
- `frontend/src/utils/qrDocument.js`: salida PDF y descarga, conservando datos, orden y composición de tarjetas.
- `frontend/package.json` y lockfile correspondiente: jsPDF; recurso TTF local y su licencia, cuya selección se validará contra el Word.
- Pruebas específicas dentro de la estructura existente, sin instalar herramientas por comodidad.
- Este documento y `docs/mejoras/README.md`: estado y resultados.

Servicios studentService/qrService, modelos Student/StudentQr y catálogo se reutilizan. No se prevén cambios en backend, esquema, permisos, roles, tokens ni reglas de ingreso.

## Pruebas necesarias antes del cierre
1. Primaria y Secundaria por separado, con todos sus grados/secciones reales y distintos años; verificar todas las páginas y ausencia de mezclas, duplicados o matrículas de otro año. Nivel obligatorio y eliminación del selector de grado.
2. En base aislada con datos ficticios: estudiantes válidos sin historial generan QR automáticamente; los activos reutilizan exactamente su código/token y no reciben llamada de generación. Repetir descarga sin nuevas emisiones.
3. Probar inactivos, sin matrícula, matrícula no válida, aula deshabilitada, códigos desactivados/con historial y cambios concurrentes. Mantener segunda consulta: una revocación impide exportar; no reactivar ni reemplazar códigos excluidos.
4. Verificar procesamiento secuencial, exclusiones 404/409, error inesperado, interrupción y reintento con códigos ya emitidos intactos. Contrastar registros en MySQL aislado; nunca experimentar sobre datos reales.
5. PDF válido que abre directamente, MIME/extensión correctos, un solo archivo y contenido exclusivo del año/nivel elegidos. Comparar con Word de referencia: A4, medidas, distribución 3×4, agrupación, separadores, encabezados, nombres largos y caracteres españoles; probar 1, 12 y 13 tarjetas y varios grupos.
6. Comprobar resolución, margen blanco y lectura de los QR del PDF a tamaño real mediante escáner. Comprobar consumo razonable con un nivel completo en móvil/escritorio, permisos y generación individual intactos.
7. Compilación, pruebas disponibles y revisión del diff; documentar exactamente qué se ejecutó y cualquier limitación.

## Impacto y decisiones descartadas
El filtro reduce candidatos al nivel elegido. Se conserva el trabajo secuencial y la generación necesaria; no se agregan peticiones paralelas, tablas, infraestructura o permisos. La vigencia sigue siendo temporal: los QR revocados tras descargar deben continuar siendo rechazados al ingresar.

Descartados: conservar grado, mezclar niveles, selección individual, retirar generación automática, regenerar activos, reactivar desactivados, rediseñar tarjetas, conversión manual desde Word y cambios en el escáner.

## Decisión y avances
La corrección del usuario es explícita: conservar generación automática y sustituir únicamente grado por nivel y Word por PDF. Este plan reemplaza la conclusión anterior. Se revisó el código y se actualizó exclusivamente documentación en `mejoras-noviembre`, preservando cambios locales existentes. No se implementaron cambios ni se ejecutaron generación, descargas o pruebas sobre datos. Pendiente aprobación de este plan corregido antes de comenzar.


## Implementación y resultados — 8 de noviembre de 2026
- Rama `mejoras-noviembre`, cambios locales anteriores conservados. Solo se modificaron BulkQr.js, qrDocument.js, package.json/package-lock.json, fuente Carlito normal/negrita y licencia OFL, pruebas específicas y documentación. Sin cambios funcionales de backend o esquema.
- Modal: año existente y nivel obligatorio del catálogo, sin grado. Todas las páginas envían nivel_id; matrícula comprobada contra catálogo de secciones/grados del nivel. Condición de generación, consulta posterior de vigencia, errores y secuencia preservados.
- PDF directo con jsPDF 4.2.1, A4, tres columnas y hasta cuatro filas, QR PNG de 40 mm con margen original, encabezados y separadores. Carlito embebida (métricas compatibles con Calibri), NFC, ajuste de texto y rechazo explícito de caracteres sin glifo. Si un contenido excepcional excede la página se muestra error y no se descarga un archivo recortado.
- `npm run build`: correcto. Chunk jsPDF 390.85 kB (128.87 kB gzip); fuentes 628.03 y 682.47 kB sin comprimir. Se cargan al exportar. El empaquetador produce también chunks opcionales de jsPDF (HTML), aunque este flujo no llama esas APIs. No se añadieron dependencias directas HTML ni plugins.
- `npm test`: correcto, sobre base aislada y con comprobación de que los conteos institucionales no cambiaron.
- `node frontend/tests/bulk-qr.mjs`: correcto. PDF 1/12/13 tarjetas, separación de años/grupos, nombres españoles y largos. Ejecuta el manejador real con servicios simulados: paginación, nivel obligatorio, generación solo faltante, reutilización, segunda descarga sin emisión adicional, revocación y error/reintento. No equivale a una sesión de navegador completa.
- `php backend/tests/bulk-qr-cases.php` (después de npm test, solo fixture aislado): correcto. Cuatro QR faltantes emitidos; segunda preparación de ambos niveles conserva tokens y conteo MySQL sin nuevas emisiones.
- Poppler abre PDF ficticio A4 de 595.3 × 841.9 puntos; inspección visual de una tarjeta con acentos correcta. OpenCV decodificó desde la página rasterizada el contenido ficticio exacto. PDF de prueba de una tarjeta: 363413 bytes. No es una prueba de impresión ni cámara física.
- Auditoría npm: aviso moderado existente de Vite 6.4.4 (GHSA-8g5g-mxqh-grgj); sin avisos reportados para jsPDF. No se aplicó una actualización ajena al alcance.

### Limitaciones pendientes
No se dispone aquí de impresora/cámara de docente: falta validar impresión al 100 %, lectura física y rendimiento con un nivel real completo en móvil. No se comparó visualmente una salida Word renderizada por Microsoft Word con el nuevo PDF; se conservaron medidas de su OOXML, pero no se afirma equivalencia visual exacta. Falta prueba interactiva del modal en navegador. No se usaron registros reales para preparar QR. Base y archivos temporales de pruebas retirados al finalizar. Estas comprobaciones pendientes impiden declarar validación operativa completa.

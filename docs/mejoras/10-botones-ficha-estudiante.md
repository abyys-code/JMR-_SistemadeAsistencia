# 10. Alineación de acciones de ficha y QR

Estado: Implementada y verificada en navegador con datos ficticios. Plan aprobado por el usuario.

## Problema y funcionamiento comprobado
La captura muestra Descargar ficha al inicio del modal y QR después del historial. `EstudiantesPage::showDetail()` inserta el botón PDF y su error con prepend en el cuerpo; `attachStudentQr()` agrega una sección propia al final. Sus botones Descargar PNG y Actualizar PNG se renderizan en data-actions, contenedor flex con gap-2. No existe actualmente un contenedor común para los tres botones: no se resuelve solo cambiando su alineación individual.

Las acciones de QR son dinámicas: si hay QR exportable aparecen Descargar PNG y Actualizar PNG; un administrador sin historial puede ver Generar QR; un fallo presenta Reintentar QR. No siempre habrá exactamente tres botones visibles y no deben mostrarse descargas inválidas para completar el diseño. El PDF está disponible solo para administrador en esta vista; el componente QR conserva las acciones autorizadas de cada rol.

## Archivos y solución propuesta
Cambios locales en `frontend/src/pages/estudiantes/EstudiantesPage.js` y `frontend/src/components/ui/StudentQrSection.js`. Reutilizar `studentService.pdf`, `qrService`, `createQrImage`, `downloadQrImage` y los estilos student-secondary/student-primary existentes. No modificar generadores, endpoints o tokens.

## Plan individual
1. Ubicar una única barra compartida dentro del bloque «Código QR del estudiante», inmediatamente debajo de la vista previa del código, al final del detalle después del historial. Agrupar allí todas las acciones disponibles. Mover el botón PDF existente desde el inicio del modal, conservando su evento; no clonarlo. Pasar explícitamente a attachStudentQr el espacio reservado para las acciones QR.
2. La barra tendrá dos grupos hermanos estables: «Ficha del estudiante» para Descargar ficha PDF y «Código QR» para los botones dinámicos del QR. Mantenerlos en la misma barra y zona visual, diferenciados con etiquetas discretas y separación uniforme; no distribuirlos en lugares distintos ni cambiar su prioridad funcional. El grupo PDF se crea una sola vez por modal y permanece fuera del contenedor que se reemplaza al actualizar el QR.
3. Las recargas del QR sustituyen únicamente sus propios botones. No reconstruir la barra completa ni el grupo PDF: sus nodos y su manejador deben conservarse durante carga, actualización, generación, error y reintento. Mantener exactamente permisos, visibilidad por estado, estados habilitado/deshabilitado, validaciones, eventos, cargas asíncronas y comprobación de vigencia de todos los botones. No introducir nuevos bloqueos entre operaciones.
4. Aplicar una fila flex con wrap, gap uniforme y min-h-11; textos completos, sin anchuras rígidas. En móvil se permite apilar los grupos dentro de la misma barra, sin scroll horizontal de botones. Reutilizar los estilos actuales y conservar un área de errores independiente asociada a cada operación.
5. Mantener preview QR, datos personales, apoderados e historial donde corresponden; no rediseñar todo el modal. Bloquear solo acciones involucradas según el comportamiento actual y conservar independencia del error PDF y del QR.

## Impacto, riesgos y aceptación
Solo DOM/presentación, sin SQL, permisos, dependencias o migraciones. Riesgos: recarga QR que elimine el botón PDF, handlers duplicados, botones mostrados a roles no autorizados o pérdida de mensajes de error. Probar administrador/auxiliar, QR activo/no emitido/desactivado, carga lenta/error/reintento, descarga PDF/PNG, Actualizar PNG sin cambiar token y generación individual existente. Verificar 360, 768 y escritorio; ninguna descarga debe quedar recortada o solapada.

Comprobar tras varias actualizaciones, generaciones y reintentos que exista exactamente un botón PDF cuando el rol lo permita, que siga siendo el mismo nodo con un único manejador y que cada clic produzca una sola descarga. En roles sin permiso debe seguir sin aparecer. Repetir con una descarga PDF en curso y con error PDF para asegurar que una actualización QR no borre su estado ni mensajes. Comparar antes/después los permisos, estados, validaciones y resultados de cada acción: el cambio es exclusivamente de ubicación y presentación.

## Decisión y avances
Aprobar agrupación junto al bloque QR y disposición adaptable, respetando acciones dinámicas. El texto «Sección -» visible en historial no es objeto de esta tarea y no se altera. Análisis por captura y código; sin cambios funcionales ni pruebas de interfaz ejecutadas aún.


## Implementación y pruebas — 8 de noviembre de 2026
- Rama `mejoras-noviembre`; cambios previos conservados. Sin modificaciones del backend, base de datos, dependencias o permisos en esta tarea.
- `frontend/src/pages/estudiantes/EstudiantesPage.js`: crea una sola vez el grupo de ficha con su botón, evento y error existentes y lo entrega a la sección QR. Etiqueta visible «Descargar ficha PDF». Se conserva la descarga mediante studentService.pdf y el nombre del archivo.
- `frontend/src/components/ui/StudentQrSection.js`: barra debajo de la vista previa, con dos grupos hermanos diferenciados. El slot PDF queda fuera del contenedor dinámico data-actions. setBusy afecta únicamente a botones QR y de su confirmación; no modifica el estado independiente del PDF. El resto de eventos, validaciones, generación y reconsulta QR permanece intacto.
- `frontend/tests/student-actions-browser.html`: página de pruebas aisladas que ejecuta la página y componente reales con servicios simulados, sin peticiones al backend. Abrir desde Vite y pulsar «Ejecutar pruebas».
- Prueba de navegador: PASS para administrador/auxiliar, cuatro recargas consecutivas, identidad y unicidad del botón PDF, un clic/una llamada PDF, descarga PNG, errores independientes, descarga PDF pendiente durante una actualización QR, generación individual y código no exportable con historial. Las descargas se interceptan en la prueba para contar eventos; no valida el contenido del PDF servido por backend ni guarda archivos reales.
- Anchos 360, 768 y 1440 px: todos los botones dentro de la barra, altura de 44 px y sin desbordamiento horizontal del contenedor. Vista móvil simulada en navegador; sin teléfono físico.
- `npm run build` y `git diff --check`: correctos. No se generaron capturas de pantalla. Servidor temporal detenido al finalizar.

Limitaciones: no se repitieron descargas con sesión real contra backend ni se validaron teléfonos físicos. No se ejecutaron pruebas MySQL porque esta modificación solo reorganiza nodos del frontend; los servicios y endpoints no se modificaron. La prueba aislada confirma los eventos y estados de UI, no reemplaza la comprobación del contenido de archivos en producción.

Corrección de ubicación solicitada: se movió únicamente el contenedor de vista previa antes de la barra. Orden final: título/estado, QR, botones. Verificado en navegador con datos ficticios a 360, 768 y 1440 px: QR presente por encima de los botones y barra sin desbordamiento. La prueba de acciones, recargas, errores y concurrencia sigue pasando; compilación correcta. Tamaño y estilos del QR intactos.

# 15–17. Diseño visual e identidad institucional

Estado: implementado; verificado localmente en compilación y navegador con datos ficticios. Fecha: 9 de noviembre de 2026. Rama: mejoras-noviembre; cambios locales previos conservados.

## Diagnóstico previo
Se localizaron acentos morados en navegación, tarjetas, formularios, asistencia, enlaces y gráficos. El helper institution.js usaba una captura anterior ubicada en docs; el favicon HTML apuntaba a esa captura, mientras public/favicon.svg era un recurso genérico sin consumidores funcionales. No existía un servicio toast compartido: cada página tenía sus propias funciones notice/message/notify/fail. La imagen oficial adjunta es PNG RGBA de 1791 × 2048 con transparencia real.

## Paleta y alcance visual
main.css centraliza variables de Tailwind/CSS: navy #142b4a, celeste accesible #007da8, hover #006687, celeste vivo #00aeef, superficies claras, acentos dorado y rojo y colores semánticos positivo/advertencia/error. El celeste principal con blanco tiene contraste calculado de 4,67:1; se oscurece para botones/enlaces, conservando el celeste vivo como acento. No se afirma una auditoría completa de accesibilidad de todas las combinaciones.

Reemplazados los tokens de presentación morados por variantes brand en Header, Sidebar, Dashboard, formularios de estudiante/usuario, listados, calendario, asistencia docente/general y enlaces de errores del router. Navegación y lector conservan azul marino, foco visible y geometría. Los gráficos de reportes usan variables semánticas (verde presente, ámbar tardanza, rojo falta, celeste justificado); no se alteran datos ni generadores de exportación. constants.js solo cambia el color visual de Virtual de indigo a sky. No hay coincidencias de violet/purple/indigo o los hexadecimales morados detectados en frontend/src tras la revisión.

## Notificaciones
Notice.js reutiliza los slots y las llamadas existentes, sin servicio externo, cola global, overlay ni duplicación del mensaje de backend. Avisos de operaciones en EstudiantesPage, UsuariosPage, EstructuraPage, CalendarioPage, AsistenciasPage, TeacherAttendancePage y errores de ReportesPage reciben una apariencia tipo toast: blanco, borde suave/acento semántico, sombra, SVG, título y cierre manual. Se conservan mensajes, condiciones de éxito/error y eventos de negocio.

Éxito: cinco segundos; información: seis segundos, pausados con puntero/foco. Error y advertencia: persistentes hasta cierre/reemplazo. Animaciones respetan prefers-reduced-motion. El contenido usa textContent, no HTML del servidor. Reemplazar un aviso cancela su temporizador anterior. Los avisos permanecen en sus ubicaciones del flujo de la página para no tapar botones o formularios. Las validaciones junto a campos, confirmaciones de eliminación y mensajes de progreso/cola/resultados QR siguen sus mecanismos actuales; no se convierten indiscriminadamente en toast.

## Escudo y favicon
- Fuente oficial copiada sin cambios a frontend/src/assets/institution/escudo-jmr-original.png; hash idéntico al archivo adjunto. No se generó ni redibujó mediante IA.
- Derivados PNG proporcionados, sin recorte ni cambio de colores, en frontend/public/branding: logos 256/512 de ancho, favicons 16/32/48/64/180 y favicon.ico con varios tamaños. Todos los PNG conservan alfa; favicons cuadrados centran el escudo sobre transparencia.
- institution.js utiliza las variantes con srcset y dimensiones intrínsecas correctas; el CSS object-fit:contain conserva proporciones. Se retiró el fondo blanco de sidebar-logo. Login, sidebar, desbloqueo y lector comparten este helper.
- index.html declara PNG 16/32, ICO y apple-touch-icon 180 con rutas relativas compatibles con el build en subcarpetas. Nombres nuevos separan estos recursos de la caché del logo anterior. La imagen grande original no se carga en las vistas: el PNG de 256 pesa 86031 bytes y el de 512, 262653.
- Eliminado public/favicon.svg genérico tras comprobar ausencia de consumidores. La guía de despliegue contempla publicar branding/ completo; su destino definitivo es la imagen `app` en EC2 + Docker. La captura antigua de docs se conserva como material documental: no queda referenciada por la aplicación ni se incluye en el build como logotipo. No se realizó limpieza masiva de imágenes históricas.

## Pruebas y resultados
- npm run build: correcto. HTML compilado y branding/ presentes; ya no se empaqueta la captura anterior como logo.
- node frontend/tests/user-form.mjs: correcto (edición/búsqueda y payload conservados).
- node frontend/tests/last-access.mjs: correcto.
- node frontend/tests/attendance-sound.mjs y qr-queue.mjs: correctos, sin modificar esos mecanismos en esta tarea.
- frontend/tests/identity-browser.html: página aislada con componentes reales y usuarios ficticios, sin peticiones de escritura. PASS para administrador, auxiliar y docente: paleta, recurso institucional cargado, transparencia de fondo CSS, object-fit, roles accesibles de avisos, texto no interpretado como HTML, cierre, reemplazo que cancela temporizador anterior. Caso adicional PASS para pausa al recibir foco y cierre temporizado tras liberarlo.
- 360, 768 y 1440 px: sin desbordamiento horizontal en la página ni en avisos; recursos cargados. Son tamaños simulados en navegador, no teléfonos físicos.
- Acceso real a la página de inicio local y recarga: logo nuevo cargado y links de favicon apuntando a branding/. Se verifican referencias/carga, no la representación visual en la pestaña de todos los navegadores ni una purga global de cachés del usuario.
- Comprobación de archivos: fuente oficial idéntica por hash y transparencia en cada PNG generado. git diff --check correcto.

## Límites y preservación
No se ejecutó una nueva prueba MySQL ni operaciones CRUD con cuentas reales: esta tarea es de recursos y presentación. No se modificaron backend, permisos, rutas de navegación, payloads, reglas de asistencia, tokens, escaneo ni configuraciones privadas. Falta revisión física en dispositivos y otros navegadores; cachés persistentes pueden requerir recarga forzada tras desplegar. No se declara comprobado el flujo completo de cada módulo contra una base real. Servidor temporal detenido al finalizar.

## Archivos principales
main.css; Notice.js; institution.js; index.html; componentes Header/Sidebar/Layout; router/index.js y utils/constants.js (solo tokens visuales); páginas Dashboard, Estudiantes/StudentForm, Usuarios/UserForm, Calendario/Estructura, Asistencias/TeacherAttendance, Reportes y ControlQr (solo color estructural); recursos de branding y fuente oficial; identity-browser.html; guía de despliegue y este índice/documento. No se añadieron dependencias.


## Revisión final solicitada
Única corrección de presentación: reducir los avisos de éxito de 9 a 5 segundos y los informativos de 9 a 6 segundos; no se cambiaron colores, tamaños, distribución o lógica de negocio adicionales. Errores/advertencias siguen persistentes y se mantiene la pausa por interacción.

Revisión local sobre fixture aislado: dashboard, estudiantes, usuarios, estructura, calendario, asistencia y reportes cargados; sin errores visibles ni desbordamiento global, botones coherentes. En móvil de 360 px, navegación abre/cierra y tablas/formularios siguen accesibles; modal Registrar usuario sin guardar ajusta a 360/768/1440 px, sin desbordamiento interno. No se realizaron cambios de datos desde los formularios. Escudo en inicio de sesión, sidebar y lector cargado, object-fit:contain y fondo CSS transparente.

Prueba temporal real en identity-browser.html: PASS para éxito 5 s, información 6 s, error/advertencia persistentes. npm test y npm run build correctos; datos ficticios, conteos institucionales intactos.

Build servido localmente bajo /sigae/: login y escudo cargan después de recargar; favicon PNG/ICO/apple-touch y ambas variantes de escudo responden HTTP 200 con tipo de recurso correcto dentro de esa subcarpeta. No fue necesario cambiar base './' ni configuración privada. Se retiran servidores/base/archivo temporal de esta revisión.

No se detectaron otros problemas que justifiquen más cambios. Pendiente exclusivamente en destino: comprobar publicación completa de branding/ y respuesta de Apache dentro de `app` en EC2, caché de favicon del navegador y representación del icono en producción. Seguir la [guía EC2 + Docker](../despliegue/guia_ec2_docker.md). La revisión local no equivale a desplegar ni a comprobar físicamente esos navegadores.

# 11–14. Rediseño integral del lector QR y registro de asistencia

## 1. Estado actual
Implementado por etapas tras aprobación; en pruebas de dispositivos físicos. El análisis y decisiones siguientes se conservan como referencia. Prioridad 5; un único plan para los puntos 11, 12, 13 y 14. Rama revisada: `mejoras-noviembre`, con cambios locales anteriores conservados. Este trabajo modifica únicamente documentación.

## 2. Funcionamiento comprobado
- `frontend/src/pages/control-qr/ControlQrPage.js` construye la pantalla completa y llama a authService.station(). La ruta `#/control-qr` en router/routes.js es exclusiva de AUXILIAR y standalone: no usa Layout/Header/Sidebar del panel. Tiene encabezado propio con Volver al panel y Cerrar sesión, cámara y dos formularios independientes. No hay filtros de año/nivel/grado en esta pantalla: el backend establece jornada actual de Secundaria. No se propondrán filtros académicos nuevos; las restricciones actuales a Secundaria descritas aquí deberán ajustarse según la ampliación de alcance del apartado 11.
- Cámara: @zxing/browser (carga dinámica), cámara trasera preferida, validación de disponibilidad y permisos, controles iniciar/detener y limpieza de pistas al salir/ocultar la página. Sus lecturas van a submit(). Lector físico: campo qr-token, envío con Enter y recuperación de la primera tecla cuando el foco está fuera de campos editables; no existe una API USB específica.
- La búsqueda qr-query consulta qrService.search; muestra coincidencias con botones individuales. El usuario elige un ID para registrar. focusReader evita apropiarse del foco durante la búsqueda manual.
- qrService usa GET /control-qr para estado y búsqueda q, y POST al mismo endpoint con token o estudiante_id. QrController rechaza ambos métodos juntos y exige AUXILIAR. Attendance::scanQr valida token/actividad e identidad de operación; manualEntry ya existe y registra por ID. Ambos llegan a registerEntry: estudiante activo, matrícula única vigente, Secundaria, sección/jornada, horario y prevención de duplicados. El ingreso manual no requiere token; es una vía institucional existente, no se cambiará esa regla.
- QrQueue persiste en localStorage por usuario (máximo 100), secuencia las peticiones, conserva operación/captura QR y reintentos. La sincronización QR admite ventana de cinco minutos según validaciones existentes. La búsqueda/selección manual requiere conexión en la UI y el backend usa hora de recepción, sin captura histórica manual. Conservar estas diferencias.
- process() centraliza confirmación visual y sonido de éxito después de retirar la operación de la cola; no suena para duplicado. attendanceSound usa Web Audio con tonos PRESENTE/TARDANZA. enableAttendanceSound se invoca al iniciar cámara, enviar lector y seleccionar registro manual. No hay tono de error implementado. El envío del lector vacía el campo antes de validar o recibir respuesta.
- Hay reloj sincronizado con servidor/Lima, jornada, estadísticas, incidencias y controles de sesión. Se actualiza estado cada 30 segundos y cola cada segundo; existen bloqueo entre pestañas cuando navigator.locks está disponible y limpieza mediante dispose(). Conservarlos.

## 3. Problemas identificados
Dos campos y zonas de trabajo para identificar al mismo estudiante; columna de cámara con márgenes amplios y resultado mínimo alto que puede exigir desplazamientos. El formulario USB interpreta todo como token; DNI/nombre no tienen clasificación común. El borrado anticipado impide corregir la entrada tras un rechazo.

El fallo sonoro del lector físico NO está reproducido: ya habilita audio al enviar. Hipótesis a verificar: AudioContext suspendido/resume asíncrono, falta de activación de usuario válida, dispositivo/sistema sin salida, respuesta duplicada (deliberadamente silenciosa) o intento fallido (sin tono actual). No atribuir una causa antes de probar.

No existe uso de Fullscreen API en esta vista. La navegación a ocultar es el encabezado propio, no un navbar general que ya está ausente.

## 4. Solución integral propuesta
Una pantalla de trabajo con cabecera compacta, jornada/reloj y contadores, un solo campo visible de identificación, cámara y confirmación/resultados. En escritorio distribuir captura y resultados en columnas; en móvil priorizar campo y resultado, cámara adaptable y contenido desplazable cuando sea necesario. Mantener incidencias y mensajes accesibles sin aumentar avisos. No cambiar identidad visual ni ocultar contenido con overflow para forzar una sola pantalla.

Unificar la entrada con estas decisiones propuestas:
- Cámara entrega su lectura al mismo despachador; no necesita simular escritura en el campo. QR exactamente compatible con el formato actual SIGACE1 seguido de punto y 64 hexadecimales: registrar por scan con las validaciones existentes. Cadena con prefijo QR mal formado: error de QR, nunca convertirla a búsqueda manual.
- Enter del lector físico o envío manual usa el contenido completo, sin inferir identidad por velocidad de tecleo. No robar foco a controles, selección de resultados ni campos editables; respetar composición, modificadores y navegación por teclado.
- DNI de ocho dígitos: consultar búsqueda existente y filtrar por igualdad exacta de numero_documento. Solo si hay un estudiante único y respuesta completa (hay_mas=false), permitir registro por manualEntry. Propuesta conservadora: mostrar su tarjeta y botón Registrar, como hoy, sin alta automática por DNI. Nombres/apellidos y otros identificadores admitidos actualmente: mostrar coincidencias para selección explícita, incluso si queda una sola. Nunca registrar por coincidencia parcial.
- No enviar DNI/nombres como token ni IDs escritos directamente como autorización de registro. Obtener el ID de una respuesta del servidor y volver a validar mediante POST. Ampliar la búsqueda a Primaria y Secundaria del año vigente, sin ampliar roles ni otros años; aplicar las reglas propias del nivel identificado.
- Limpiar solo tras confirmación exitosa correspondiente a esa entrada; un duplicado confirmado puede limpiar mostrando «Ya registrado». Cola pendiente no equivale a éxito del servidor. No borrar un texto nuevo que el usuario escribió mientras llegaba una respuesta anterior: asociar intento/versión de entrada y descartar resultados de búsquedas obsoletas. En errores corregibles conservar texto/selección. No reinsertar automáticamente un token antiguo encima de una nueva lectura. Mantener captura de distintos estudiantes en cola sin bloquear toda la estación.

Audio: reutilizar attendanceSound y process(). Activar/reanudar desde gestos reales de teclado/clic y comprobar estado de audio sin garantizar sonido cuando el navegador lo bloquea. Mantener tonos de presente/tardanza; añadir tono de error terminal diferenciado en el mismo módulo. Un único aviso sonoro por intento confirmado/rechazado; sin tonos por cada reintento de red, sondeo de cámara, búsqueda sin coincidencias o duplicado. Conservar silencio de duplicados actual y siempre confirmación visual. Un pequeño control de activar/silenciar puede mostrar el estado si las pruebas evidencian necesidad; no reproducir audios remotos ni añadir dependencias.

Modo de trabajo: aprovechar standalone y altura dinámica; añadir control explícito Pantalla completa. Proponer Fullscreen API opcional mediante gesto, con alternativa de vista amplia dentro de la ventana si no está disponible/rechazada. En modo completo, encabezado propio como panel superpuesto que no reserva altura: revelado por borde superior en escritorio, focus-within/teclado y botón visible de Navegación para táctil. Cerrar con Escape/fuera del panel y restaurar foco sin interceptar el comportamiento nativo de Escape en pantalla completa. Mantener Volver al panel y Cerrar sesión con sus flujos de estación/desbloqueo actuales. No mostrar enlaces generales dentro de la estación ni eludir solicitud de contraseña al regresar al panel.

## 5. Archivos y componentes afectados
- `frontend/src/pages/control-qr/ControlQrPage.js`: composición responsive, entrada común, asociación de intentos, navegación local, eventos y limpieza.
- `frontend/src/utils/attendanceSound.js`: reanudación y sonido terminal centralizado, sin afectar consumidores existentes.
- `frontend/src/styles/main.css`: solo estilos delimitados a lector si las utilidades existentes no bastan; evitar cambios globales.
- Pruebas existentes `frontend/tests/attendance-sound.mjs`, `frontend/tests/qr-queue.mjs` y pruebas focalizadas del lector con servicios simulados/fixture aislado.
- Este documento e índice de mejoras.

Reutilizar sin cambios de contrato innecesarios qrService.js, qrQueue.js, authService.js, router/routes.js y @zxing/browser; ajustar los servicios PHP enumerados en el apartado 11. Backend de referencia: routes/api.php, QrController, Attendance, StudentQr y QrCapture. No modificar Layout/Header/Sidebar generales ni base de datos para resolver esta presentación.

## 6. Plan de implementación por etapas
1. Registrar comportamiento base y reproducir audio con teclado/escáner. Ajustar y probar primero el backend para ambos niveles usando configuracion_horarios por matrícula, año y fecha (apartado 11); conservar registro docente y permisos. Fijar matriz de entrada/respuestas y estados sin alterar interfaz.
2. Unificar despachador y campo (punto 12), conservar cola, identidad, búsquedas y confirmación; probar errores, concurrencia y limpieza antes de añadir estilos.
3. Corregir audio en ese flujo común (punto 13), según causa reproducida; verificar una respuesta por intento y bloqueo de reproducción.
4. Redistribuir la pantalla y navegación propia conjuntamente (puntos 11 y 14): diseño adaptable, pantalla completa opcional, teclado/táctil y orientación. No reconstruir el layout del panel.
5. Pruebas integradas, revisión de regresiones y documentación de resultados/limitaciones. No acumular etapas con fallos sin resolver.

## 7. Impacto técnico, dependencias y riesgos
Sin tablas, migraciones, endpoints o paquetes nuevos previstos. Sí se requieren ajustes mínimos de backend para admitir ambos niveles (apartado 11). Búsqueda solo al enviar inicialmente: evita peticiones por cada tecla; si se justifica búsqueda progresiva, aplicar debounce y versiones sin peticiones repetidas. No introducir sondeos adicionales.

Riesgos: pérdida de primera tecla o foco, envío de nombre como token, borrar una entrada nueva por confirmación anterior, falsos éxitos offline, sonidos repetidos, menú superpuesto al resultado o captura de letras mientras se navega. Mantener bloqueo entre pestañas, CSRF, permisos, límite/persistencia de cola y ventana QR. No convertir manualEntry en una sincronización con hora capturada ni alterar el cierre de Secundaria. Habilitar captura para Primaria con sus reglas propias, sin copiarle el cierre de Secundaria.

## 8. Pruebas previstas
- Funcionales: QR válido/inválido/revocado, DNI exacto único/inexistente/ambiguo, homónimos y coincidencias parciales, hay_mas, entrada vacía, tildes, pegado, Enter, primera tecla fuera del campo, composición y selección por teclado. Cámara y lector concurrentes; distintas lecturas rápidas; respuesta/búsqueda tardía sin borrar texto nuevo.
- Registro: presente/tardanza según horario real de fixture, duplicado, fuera de jornada, matrícula inválida/aula no habilitada, estado inactivo; verificar cada vía contra backend, sin generar asistencias reales. Crear fixture MySQL aislado y comprobar invariantes y conteos, retirarlo al terminar.
- Red/cola: desconexión, reintento, límite 100, fallo de almacenamiento, recarga, dos pestañas, sesión expirada, CSRF y operación QR repetida. Selección manual sin red no debe afirmar éxito ni asumir captura histórica.
- Audio: AudioContext running/suspended/no disponible, resume rechazado/asíncrono, audio silenciado; cámara, teclado simulado y escáner físico real cuando esté disponible. Éxito único y error terminal único; duplicados/reintentos sin sonidos repetidos y confirmación visual siempre.
- Interfaz: 360/768/1440 px, laptop baja, tablet horizontal/vertical, zoom, teclado virtual, foco visible, lector de pantalla, navegación táctil, cursor y Escape; resultado/entrada accesibles sin recortes. Cambio de orientación/tamaño y salida nativa de fullscreen. Detener pistas y retirar listeners al salir.
- Chrome/Edge/Firefox/Safari y dispositivos disponibles; no afirmar compatibilidad por pruebas simuladas. Fullscreen/cámara/audio pueden depender del navegador, HTTPS y gestos. Compilación y pruebas actuales antes/después.

## 9. Criterios de aceptación
Un campo visible; QR se registra automáticamente con las reglas actuales, nombres exigen selección y DNI no usa coincidencias parciales. Éxito limpia únicamente la entrada asociada; error corregible conserva datos. Una sola respuesta sonora apropiada por intento terminal cuando el audio esté habilitado, sin afectar confirmación visual. Modo amplio usable con navegación accesible que no ocupa permanentemente altura y con alternativa sin fullscreen nativo. Cola, configuración de horarios por nivel, permisos y tokens conservados; ingreso QR habilitado para ambos niveles sin alterar registro docente; ninguna modificación de datos reales durante pruebas. Todas las verificaciones no ejecutadas quedan explícitas.

## 10. Decisión y avances
Análisis estático conjunto realizado; sin implementación, cambios funcionales, uso de cámara ni registros de asistencia. No se reprodujo aún el fallo de audio con escáner físico. Pendiente aprobación del plan integral; la opción propuesta para DNI es selección y confirmación explícita, coherente con el flujo manual actual. La ampliación a Primaria requiere los ajustes explícitos del apartado 11; la política horaria quedó aclarada: usar la configuración propia de cada nivel, año y fecha, sin valores fijos ni herencia de Secundaria. Pendiente aprobar la implementación del plan corregido.


## 11. Corrección de alcance: lector compatible con ambos niveles
Esta decisión reemplaza cualquier propuesta anterior que limitara el lector a Secundaria. Mantener cámara, campo unificado, sonidos, diseño responsive y pantalla completa; permitir QR de estudiantes de Primaria y Secundaria. Conservar íntegro el registro manual docente de Primaria, sus permisos, justificaciones y flujo offline. La futura exclusividad QR NO se implementa ahora.

### Restricciones comprobadas y cambios mínimos necesarios
- Academic::dayRules devuelve horario por nivel, pero establece control_ingreso y cierre_automatico_configurado solo para Secundaria. Deben separarse esas capacidades: habilitar ingreso QR para ambos niveles con su horario vigente, sin habilitar cierre automático de listas o generación de faltas en Primaria ni alterar registro_manual. No cambiar el proceso de cierre de Secundaria.
- Attendance::qrStatus busca exclusivamente Secundaria y devuelve una sola habilitación/horario. Adaptar el mismo GET para exponer estado por nivel con sus avisos/horarios, manteniendo reloj y contadores compatibles. No bloquear toda la estación porque uno de los niveles esté cerrado: permitir captura cuando al menos uno pueda registrar y validar siempre el nivel efectivo en backend.
- Attendance::searchEntry filtra LOWER(n.nombre)='secundaria': ampliar a los dos niveles admitidos, conservando matrícula vigente, fecha, actividad, límite de resultados y selección inequívoca. No necesita otro endpoint. La vía manual del lector seguirá las mismas reglas de nivel que el QR, conservando la diferencia actual entre token y selección por ID.
- Attendance::registerEntry rechaza explícitamente Primaria; admitir ambos niveles y usar el nivel de su matrícula/sección, nunca un nivel declarado por el cliente. Attendance::arrival exige control_ingreso y horario de Secundaria: consultar configuracion_horarios para el nivel de la matrícula, año escolar y fecha del ingreso, reutilizando dayRules y mensajes precisos. Preservar los límites actuales de arrival: ingreso desde hora_entrada inclusive hasta hora_cierre_asistencia exclusiva, PRESENTE hasta hora_limite_tolerancia inclusive y TARDANZA después de ese límite. Para QR sincronizado utilizar la fecha/hora de captura ya validada; para ingreso por selección manual, la recepción del servidor como hoy. Reutilizar qrDay, transacciones, bloqueo de matrícula, token y QrCapture sin debilitar vigencia o reintentos.
- ControlQrPage::canCapture usa un único horario: adaptar el control previo y los avisos por nivel. Un token es opaco: el frontend no conoce su nivel antes de validarlo; la validación definitiva del horario corresponde al servidor. No decodificar ni cambiar tokens. Actualizar textos que afirman exclusividad de Secundaria, incluido StudentQrSection.js si conservan esa indicación; solo redacción, sin modificar generación individual o masiva.
- Archivos funcionales previstos adicionales: backend/app/Models/Academic.php y Attendance.php; QrController y qrService solo si el ajuste de respuesta lo exige. Revisar los consumidores de dayRules antes de cambiar sus indicadores; no extender permisos ni crear roles. Esquema actual suficiente.

### Convivencia y duplicidad
registerEntry ya consulta por matrícula/jornada con FOR UPDATE y devuelve duplicado sin cambiar estado, hora ni tipo de un registro existente. Mantener ese comportamiento: si el docente registró PRESENTE, TARDANZA, FALTA o JUSTIFICADO, el QR informa «Ya registrado» y no sobrescribe ni crea otra asistencia. Una discrepancia se resuelve por las correcciones actuales autorizadas, nunca cambiando automáticamente una falta a presente por un escaneo.

En sentido inverso, el registro docente puede corregir una fila de origen QR, pero no lo hace de forma incondicional. Se comprobó el código de Attendance::save, listing, permissions y revision, TeacherAttendancePage, attendanceOffline y attendanceSync. No se añade prioridad de un método sobre otro.

| Caso | Comportamiento actual comprobado por código |
|---|---|
| Docente consulta después del QR y cambia PRESENTE/TARDANZA/FALTA | Con revisión vigente y permisos válidos, actualiza la misma fila. No crea otra asistencia. No hay bloqueo por tipo_registro=QR. |
| Docente cargó la lista antes de que ingresara el QR | La revisión nula/obsoleta no coincide: respuesta 409, sin sobrescribir el servidor. Debe recargar la lista. |
| Estado solicitado igual al vigente | Con revisión válida no actualiza. Offline tiene además la excepción idempotente descrita abajo. |
| Asistencia justificada o con fila en justificaciones | No permite cambiar su estado desde esta lista. El docente tampoco puede guardar JUSTIFICADO. Se mantienen los mecanismos autorizados existentes. |
| Docente fuera de su tutoría/sección o matrícula inválida | Se rechaza por permisos, asignación, año vigente, sección habilitada, fecha/calendario y actividad/matrícula. El origen QR no evita esas validaciones. |

Al corregir, el UPDATE modifica estado, estado_anterior y fecha_hora_actualizacion. Para el docente, time es null y COALESCE conserva hora_ingreso. También conserva id, matrícula, jornada/fecha original, tipo_registro=QR, registrado_por_usuario_id y fecha_hora_registro. Por tanto, origen y autor visibles siguen siendo los del ingreso inicial: NO identifican al docente que hizo la corrección. estado_anterior retiene solo el estado inmediatamente previo y se reemplaza en la siguiente corrección; no existe aquí una auditoría completa ni una lista de todos los cambios. La revisión incorpora estos campos, pero es control de concurrencia, no historial.

### Sincronización docente offline frente a un QR previo
La cola IndexedDB conserva la revisión capturada con cada marca y el propietario; el worker y la página reutilizan synchronize(). Primero se validan cuenta, rol, año vigente, sección y matrícula. El backend solo admite offline_docente en Primaria.
- Si la asistencia del servidor coincide con la marca pendiente (PRESENTE, TARDANZA o FALTA) y no hay justificación, el backend confirma sin actualizar, incluso si la revisión es antigua. Así preserva hora, autor, origen y estado_anterior del QR. La cola elimina el trabajo confirmado.
- Si el estado difiere y la revisión es antigua/nula, responde 409: conserva el servidor. El trabajo permanece con error en IndexedDB, no se reintenta automáticamente ni bloquea los trabajos de otros estudiantes. La UI muestra pendientes/error; conservar lo guardado localmente no significa que se haya aplicado al servidor.
- Si la revisión es vigente y el estado difiere, puede ser una corrección legítima de una fila QR ya consultada: se aplican las mismas restricciones anteriores. Offline no implica un bloqueo universal de modificaciones.
- Los fallos transitorios se reintentan; 401/419 esperan recuperación de sesión y una cuenta diferente no sincroniza esas marcas. No cambiar estas reglas ni inventar capturas horarias docentes.

Concurrencia real requiere pruebas sobre la restricción única por matrícula/jornada y los bloqueos existentes; no basta ocultar botones. Una transacción fallida revierte el lote; la cola offline envía una matrícula por solicitud para aislar conflictos.

### Límite de conservación histórica
La propuesta preserva la información que hoy existe y sus protecciones, sin añadir una auditoría, prioridades o bloqueos nuevos. No puede prometer conservar todos los estados intermedios o autores de corrección porque el modelo actual no los almacena. Si se requiere ese historial completo, deberá justificarse y aprobarse como alcance adicional antes de implementarlo. El paso QR→corrección docente de Primaria aún no puede probarse de extremo a extremo con el escaneo actual, que rechaza Primaria; se incluirá en fixture aislado al implementar la ampliación, sin retirar restricciones para esta revisión documental.

### Política horaria confirmada: configuración propia de cada nivel
La aclaración final resuelve la decisión pendiente. Identificar el nivel mediante la matrícula vigente y consultar configuracion_horarios con nivel_id, anio_escolar_id y fecha_inicio <= fecha del ingreso <= fecha_fin. Reutilizar los campos existentes hora_entrada, hora_limite_tolerancia y hora_cierre_asistencia; no valores fijos, copia del horario de Secundaria ni supuesto de igualdad permanente. Exigir una única configuración aplicable y consistente; si falta, está solapada o es inválida, rechazar el registro con un mensaje comprensible del nivel afectado. Un cambio de horario durante el año se resuelve por su intervalo vigente.

El cierre configurado limita el ingreso por lector de ese nivel. NO implica cerrar la lista docente de Primaria, habilitar generación automática de faltas ni cambiar sus correcciones, justificaciones o sincronización offline. Se conserva exactamente el registro docente actual. La convivencia con una asistencia previa mantiene la respuesta de duplicado actual, sin crear otra fila ni sobrescribirla.

No se modifica la interfaz administrativa de horarios: configurar horarios comunes o diferentes se tratará en un plan independiente. Aquí se consumen los datos existentes; sin tabla, migración, endpoint ni dependencia nueva. La exclusividad QR futura queda fuera de alcance.

### Etapas y pruebas adicionales
Tras aprobar este plan corregido, comenzar con los ajustes de backend por nivel y pruebas de integridad; luego continuar las etapas de campo común, audio y presentación del apartado 6. Reutilizar PHP/PDO/MySQL y JS actuales; no agregar herramientas.

Pruebas aisladas: QR válidos de ambos niveles, horarios diferentes y solo uno habilitado; Primaria sin horario; límites exactos de entrada, tolerancia y cierre según configuración; periodos de horario consecutivos y fecha de captura distinta de recepción dentro de la ventana admitida; horarios ausentes, inconsistentes o solapados; virtual/sin clases, matrícula/aula inactiva, tokens revocados y permisos. Docente primero y QR después para los cuatro estados; QR primero y corrección docente después; llegada de cola offline docente tras QR; registros concurrentes y reintentos. Comprobar directamente una sola fila por matrícula/jornada y conservación de estado/hora/historial cuando se responde duplicado. Verificar reportes y contadores por ambos niveles sin dobles conteos y que no se active cierre automático nuevo en Primaria. Mantener todas las pruebas de audio, campo unificado, accesibilidad y pantalla completa del plan.

Estado: alcance y política horaria aclarados; plan corregido pendiente de aprobación para implementar. Solo documentación; ninguna asistencia registrada ni cambio funcional realizado.


### Verificación complementaria: resultados visuales y sonoros
Estado actual: process() muestra «INGRESO CONFIRMADO» y ✓ para éxito, «YA REGISTRADO» y ↻ para duplicado; tonos de presente/tardanza solo para éxito no duplicado. Los errores muestran texto, sin presentación específica ni sonido de error. No afirmar que ese último ajuste ya está implementado.

Criterio del plan: mantener tres resultados inequívocos por texto e icono, sin depender solo del color: ingreso confirmado con estado; ya registrado con estado vigente sin sugerir actualización; error con motivo y orientación para corregir/reintentar. Distinguir además pendiente de sincronizar de éxito confirmado. Conservar tono de presente/tardanza, duplicado silencioso y un tono terminal de error por intento; reintentos de red y lecturas repetidas de cámara no generan sonidos reiterados. Si audio está bloqueado, toda la información sigue visible. No cambiar reglas de registro para producir sonidos.

Pruebas adicionales al implementar: consultar fila QR y corregir con revisión vigente; lista previa al QR y conflicto; dos correcciones sucesivas verificando exactamente qué estado_anterior queda; conservación de hora/tipo/autor/fecha inicial; justificación protegida; cola offline coincidente, divergente y corrección con revisión vigente. Contrastar fila única y campos directamente en MySQL aislado, verificar mensaje de error/pendiente y ausencia de falsos éxitos. Probar las tres presentaciones visuales y sus respuestas sonoras con audio habilitado/bloqueado. Esta revisión es estática: no se ejecutaron registros ni pruebas de integración nuevas, ni se modificaron archivos funcionales.


## Implementación y resultados — 8 de noviembre de 2026
### Cambios realizados
- Academic.php habilita control_ingreso para Primaria y Secundaria con horario válido, manteniendo registro_manual y sin activar cierre_automatico_configurado para Primaria.
- Attendance.php permite ambos niveles en búsqueda/registro y expone sus horarios, habilitación y avisos separados en qrStatus. arrival usa el nivel real de la sección, año y fecha. No se alteraron tokens, QR capture, transacciones, unicidad, save docente ni reglas offline.
- ControlQrPage.js mantiene start/stop y decodificación ZXing, submit y process, cola y reintentos. Una entrada clasifica QR y búsqueda; DNI exige igualdad exacta y confirmación, nombres exigen selección. Entrada ligada a versión/intento para no borrar texto nuevo; errores conservan texto. Se invalida la búsqueda al editar.
- Audio reutiliza Web Audio: espera resume asíncrono, conserva tonos de PRESENTE/TARDANZA, añade ERROR terminal, mantiene duplicados silenciosos. Control local para silenciar; confirmación visual permanece. No se afirma haber reproducido la causa del fallo con escáner físico: se corrigió preventivamente la carrera demostrada por la prueba de resume.
- Distribución compacta con campo antes de cámara, resultados distinguibles y reglas responsive delimitadas en main.css. Pantalla completa por gesto y alternativa de vista amplia; navegación propia superpuesta en modo amplio con control visible, hover, foco y Escape. No se modifica el layout general ni desbloqueo de estación.
- StudentQrSection.js: solo texto informativo actualizado para ambos niveles. Sin modificaciones a generación de códigos.
- Sin dependencias, endpoints, tablas o migraciones nuevos en esta tarea.

### Pruebas ejecutadas
- Antes del cambio: npm test correcto en base MySQL independiente.
- Después del backend: npm test correcto, incluidos qr-levels-cases.php: QR Primaria puntual por captura/horario propio, corrección docente conservando hora/origen/autor, revisión obsoleta 409, offline divergente 409, offline coincidente sin escritura, QR posterior sin reemplazar falta docente, justificación protegida, búsqueda Primaria, dos ventanas en estado, ausencia de horario sin heredar Secundaria y una sola fila por matrícula/jornada. Las pruebas anteriores de Secundaria/operaciones QR siguen pasando. Hubo un fallo inicial de variables del propio test; corregido antes de continuar.
- node backend/tests/system-updates-http.mjs sobre API del fixture: PASS para rol/CSRF, estación restringida, sesión y regresiones de servicios existentes. No es una prueba completa de escaneo HTTP de Primaria; ese caso se ejecutó contra el modelo real con MySQL aislado.
- node frontend/tests/attendance-sound.mjs: PASS para tonos actuales, error diferenciado y resume asíncrono sin perder/duplicar confirmación. Prueba con AudioContext simulado; no mide sonido físico.
- frontend/tests/control-qr-browser.html ejecuta pantalla/cola reales con servicios ficticios: campo único, primera tecla recuperada con evento teclado simulado, entrada QR, DNI exacto, nombres sin alta automática, duplicado, error que conserva texto, respuesta tardía que conserva entrada nueva. Sin peticiones a la API real.
- Anchos 360, 768 y 1440 px: un campo, sin desbordamiento horizontal. Activación/salida del modo amplio y control de navegación ejercitados en navegador; no se certifica fullscreen nativo para todos los navegadores.
- npm run build, sintaxis PHP/JS afectada y git diff --check: correctos. Sin capturas. Los tests institucionales verificaron conteos sin cambios en las tablas reales.

### Pendientes y límites de validación
No se probaron cámara física, escáner USB real, salida de audio del equipo, permisos de cámara ni comparación física antes/después. La decodificación y ciclo de cámara existentes se conservaron por código; esto no demuestra su ejecución real. Tampoco se ejecutaron todos los escenarios previstos de orientación, zoom, lectores de pantalla, Safari/Firefox o concurrencia simultánea real; se validaron conflictos secuenciales y cola con pruebas existentes. Horarios extremos, cambios de intervalo y medianoche requieren ampliar la comprobación en el entorno de aceptación. No se declara validación completa en dispositivos.

Rama mejoras-noviembre; cambios locales previos conservados. Servidores y bases temporales de esta sesión retirados al finalizar. No se alteraron registros reales de asistencia ni configuración institucional. Estado final: en pruebas, pendiente de verificación física antes de dar por cerrado el funcionamiento en el colegio.


## Correcciones finales de interfaz y audio — 8 de noviembre de 2026
Esta petición posterior reemplaza el modo de pantalla completa/navegación desplegable del plan inicial. Se retiran por decisión del usuario; no quedan pendientes de reimplementación.

### Cambios y eliminaciones
- ControlQrPage.js: cámara y controles antes del único campo de identificación; encabezado institucional con solo bocina SVG, campanita SVG y Volver al panel. No se copian colores ni datos de la referencia.
- Retirados de esta pantalla: botón y evento de Cerrar sesión; Navegación, Pantalla completa, estados qr-wide/qr-immersive, eventos fullscreenchange/Escape exclusivos y manejo de navegación superpuesta. Búsqueda de referencias sin consumidores fuera del lector. Header.js y cierre de sesión general intactos.
- Eliminada la presentación permanente de habilitación por nivel. Se conservan datos/validaciones y avisos de jornada no habilitada o falta de conexión. Estado de cola visible solo cuando hay pendientes, incidencias o problemas; lista de incidencias en dialog lateral modal con scroll interno, contador real, cierre por botón, Escape y exterior, y foco restaurado a la campana. Se conserva la confirmación antes de retirar una incidencia y su almacenamiento.
- main.css: sustituidos estilos exclusivos de fullscreen/navegación por estilos acotados del encabezado/drawer; sin modificar estilos generales ni recursos institucionales.
- attendanceSound.js: estado observable de AudioContext y último error de activación, reanudación mediante gesto, recuperación si contexto cerrado, y comprobación de silencio también después de esperar resume. Bocina activa solo si la preferencia permite audio y el contexto está running; el tooltip indica activación requerida/error, sin texto permanente. La preferencia local permanece durante el uso del lector y no se reactiva sola al registrar si fue silenciada.
- No cambian backend, horarios, tokens, registro docente, captura, cola, reintentos, sincronización o duplicados. No se añaden dependencias.

### Investigación del sonido y evidencia real
Se comprobó un defecto de UI: anteriormente «Sonido activado» dependía solo de un booleano inicialmente true, sin representar si existía un AudioContext o estaba suspendido. El código previo ocultaba errores de resume. Ahora se refleja su estado real y se permite activar mediante clic/teclado; no se afirma que esa fuera la única causa del fallo del equipo del usuario.

La política del navegador puede requerir crear/reanudar audio desde una interacción: [documentación oficial de Chrome](https://developer.chrome.com/blog/autoplay). No se desactivaron restricciones de autoplay para la prueba.

En el navegador real de pruebas: antes del clic, idle/0 tonos; después de pulsar la bocina, running. Con registros ficticios se generaron cuatro osciladores y una señal digital máxima medida de 0.1192 mediante AnalyserNode. Al silenciar no se generaron osciladores adicionales. La prueba usa el motor Web Audio real e instrumenta solo la página de pruebas, no producción. Esto demuestra activación y señal digital; NO demuestra audición por altavoces, salida correcta del sistema, volumen de pestaña ni audio en todos los dispositivos. No se reprodujo el entorno exacto ni el escáner físico del usuario. No se capturaron errores de consola como verificación final de esta sesión; no afirmar que su consola local está limpia.

### Pruebas de esta corrección
- node frontend/tests/attendance-sound.mjs: PASS. Presente/tardanza/error, espera asíncrona, silencio durante resume pendiente, observación y rechazo simulado sin falso éxito.
- node frontend/tests/qr-queue.mjs: PASS. Sin modificar la implementación de cola.
- frontend/tests/control-qr-browser.html: PASS en navegador con servicios ficticios y Web Audio real. Campo único bajo cámara, exactamente tres controles, QR teclado, primera tecla recuperada, DNI exacto y selección, homónimos sin registro automático, duplicado, error conservando texto, respuesta tardía, contador y apertura/cierre del drawer, silenciamiento efectivo.
- 360, 768 y 1440 px: campo debajo de cámara y página sin desbordamiento horizontal. Drawer móvil de altura 800 px sobre viewport de prueba de 800 px; panel superpuesto con scroll propio. Cierre por Escape y clic exterior verificados además en navegador.
- La automatización se bloqueó en la confirmación nativa al probar «Retirar incidencia revisada» con datos ficticios. No se declara completado ese paso ni el decremento posterior del contador; confirmar localmente. Se preservaron manejador y window.confirm existentes.
- npm run build, node --check y git diff --check: correctos. No se ejecutaron pruebas MySQL nuevas porque no se cambió backend/base de datos. No se registraron asistencias reales ni se solicitaron cámara o micrófono. Cámara física, lector USB real y percepción sonora continúan pendientes.

### Cómo verificar el audio localmente sin registrar asistencia real
1. Ejecutar npm run dev y abrir http://localhost:3000/tests/control-qr-browser.html (o el puerto que indique Vite). Esta página usa servicios ficticios y una clave de cola de prueba independiente.
2. Pulsar la bocina una vez: debe verse normal y el diagnóstico de prueba indicar running. Pulsar «Ejecutar pruebas»; escuchar confirmaciones/error durante los casos ficticios y comprobar PASS.
3. Silenciar mediante la bocina: debe verse tachada y los siguientes intentos no deben emitir tonos. Volver a activarla con un clic explícito.
4. Si hay señal digital pero no se escucha, comprobar que la pestaña/sitio no estén silenciados, volumen y salida del sistema (altavoces/auriculares). Si continúa idle/suspended o hay error, revisar tooltip y consola; no deshabilitar protecciones del navegador. La bocina normal confirma disponibilidad del motor, no el volumen físico del equipo.

Archivos de esta corrección: ControlQrPage.js, attendanceSound.js, main.css, attendance-sound.mjs, control-qr-browser.html y este documento. Rama mejoras-noviembre; trabajo previo conservado. Servidor de pruebas detenido al finalizar.

# Registro integral de estudiantes

## Decisiones y reglas verificadas

Se mantiene la arquitectura Vanilla/Vite/Tailwind v4, HashRouter y PHP MVC/PDO. No se modificaron README.md, database/bd.sql ni datos institucionales.

La referencia visual existente es Figma_GuiaVistas, aunque la solicitud menciona Figma_GuiVisual. Se adaptó la vista de estudiantes a tarjetas, sidebar oscuro, acentos violeta y formulario modal responsive del diseño existente, sin React.

README autoriza administración de estudiantes al Administrador y consulta a la Auxiliar. Las escrituras, búsqueda de personas para apoderado y cambios de estado son exclusivas del Administrador. Docente conserva acceso a su dashboard y secciones, sin acceder al módulo administrativo de estudiantes.

No hay una regla documentada que iguale código y documento: se solicitan por separado, cada uno con máximo 20 caracteres y unicidad real de MySQL. DNI valida ocho dígitos. Otros tipos son texto libre dentro del esquema; no se inventa un catálogo institucional. El documento es globalmente único por número, independientemente del tipo, según personas.numero_documento UNIQUE. Un número con otro tipo se presenta como conflicto.

Estados de alta: estudiante ACTIVO y matrícula MATRICULADO (valores por defecto del esquema). El usuario confirmó en esta conversación INACTIVO para desactivación, bloqueo de nuevas matrículas y exclusión de futuros registros de asistencia, conservando historial. El alta integral solo crea estudiantes nuevos y rechaza documentos existentes, incluidos inactivos. No hay un endpoint de rematrícula ni registro de asistencia en este módulo; cuando se implementen deberán validar estudiante ACTIVO antes de escribir. Los dashboards existentes ya excluyen inactivos de los indicadores operativos.

El usuario confirmó matrícula anticipada en años activos que no hayan terminado. Un año admite altas si estado=1, fecha_inicio<=fecha_fin y fecha_fin>=fecha de Lima. El año seleccionado por defecto es exclusivamente el único activo cuyo rango de fechas contiene hoy; no se toma el año calendario como regla ni se elige arbitrariamente entre varios. Los catálogos vienen de MySQL. Sin estructura académica existente no se puede completar el alta.

La fecha de matrícula la asigna MySQL al guardar (DEFAULT CURRENT_TIMESTAMP). El cliente no puede reemplazarla ni enviar otro estado inicial. No se encontró una regla que habilite retrofechado; queda fuera de esta versión.

## Flujo y seguridad

Registro: datos personales del estudiante y código; apoderado principal; año/nivel/grado/sección; resumen para confirmar. Corregir vuelve a los mismos controles sin perder datos. Guardando deshabilita botones y cierre del modal. Errores del backend conservan el formulario y muestran conflictos por campo cuando están disponibles. El éxito vuelve a consultar el listado y abre el detalle del registro guardado.

Apoderado: buscar por tipo/número, revisar la persona encontrada y elegir explícitamente usar sus datos. Si la persona existe, se conservan sus datos y se crea solo apoderados cuando falta; si ya es apoderado se reutiliza. Se permite el mismo apoderado para hermanos. No se confía en persona_id/apoderado_id del cliente: el servidor resuelve por documento y compara los datos. Diferencias devuelven 409 con campos en conflicto. No se sobrescriben datos compartidos. Un nuevo apoderado requiere teléfono; una persona existente sin teléfono puede reutilizarse sin inventar ni actualizar uno.

La edición actualiza personas del estudiante, codigo_estudiante y la relación de su apoderado principal en una transacción. Cambiar de apoderado principal conserva las relaciones anteriores como no principales. No hay borrado de relaciones históricas ni edición automática de datos personales del apoderado. Si la persona del estudiante también pertenece a usuarios o apoderados, se bloquean cambios personales compartidos para revisión. Si existen varios apoderados principales, no se elige uno automáticamente y se bloquea la edición.

La desactivación cambia exclusivamente estudiantes.estado a INACTIVO. No hay DELETE ni cambios en estados de matrículas. La reactivación no se implementó porque no forma parte de esta solicitud.

En las escrituras, RoleMiddleware valida sesión/rol desde MySQL; AuthMiddleware aplica CSRF. Se validan tipos, longitudes, documentos, correo, principal y relaciones académicas también en el servidor. Las restricciones UNIQUE reales respaldan los controles de duplicados.

Se exige InnoDB para las tablas implicadas antes de iniciar la transacción. Bloqueos FOR UPDATE protegen año, relaciones académicas, persona/apoderado y estudiante al editar/desactivar. Conflictos de integridad, deadlocks o espera agotada se presentan como 409 para reintentar, después de ROLLBACK. Los demás errores internos conservan la respuesta genérica 503 existente. No se modifica el motor ni el esquema automáticamente.

Las actualizaciones incluyen una revisión SHA-256 de la información consultada: una edición desactualizada se rechaza en lugar de sobrescribir otro cambio. Ante ese conflicto el formulario conserva los valores, pero debes revisar el detalle actualizado antes de reabrir y confirmar una nueva edición.

## Límite de los cambios académicos

matriculas impone UNIQUE(estudiante_id, anio_escolar_id). No admite varias matrículas históricas del mismo estudiante/año. asistencias referencia matricula_id; cambiar seccion_id reinterpretaría también el historial de esa matrícula. No hay reglas institucionales de traslado en README.

Por ello, el formulario de edición muestra las matrículas en consulta y el servidor rechaza un bloque matricula en una actualización (409). No crea otra matrícula al editar. Para habilitar cambios de sección se necesita una decisión institucional sobre efectos históricos y, si se requiere conservar varias secciones del año, una propuesta de esquema autorizada. No se alteró bd.sql.

## Endpoints

| Método | Ruta | Roles |
|---|---|---|
| GET | /api/estudiantes | Administrador, Auxiliar |
| GET | /api/estudiantes/catalogos | Administrador, Auxiliar |
| GET | /api/estudiantes/detalle?id=ID | Administrador, Auxiliar |
| GET | /api/apoderados/buscar?tipo_documento=TIPO&numero_documento=NUMERO | Administrador |
| POST | /api/estudiantes | Administrador + CSRF |
| PUT | /api/estudiantes?id=ID | Administrador + CSRF + revisión |
| POST | /api/estudiantes/desactivar?id=ID | Administrador + CSRF + revisión |

Listado: q (nombres, documento o código), anio_escolar_id, nivel_id, grado_id, seccion_id, estado y page. Paginación de 20. Las búsquedas usan parámetros y escapan los comodines de LIKE. Sin año se listan todos los estudiantes, y el detalle permite consultar todas sus matrículas; los filtros académicos requieren elegir año en la interfaz.

Alta recibe {estudiante,apoderado,matricula}. Persona incluye nombres,apellidos,tipo_documento,numero_documento y genero/correo/telefono opcionales; estudiante agrega codigo_estudiante. Apoderado agrega parentesco y es_principal:true. Matrícula incluye anio_escolar_id,nivel_id,grado_id,seccion_id. Edición recibe {estudiante,apoderado,revision}, sin matrícula ni estado mutable. Desactivación recibe {revision}.

Respuestas: 201 alta, 200 consultas/cambios, 400 JSON inválido, 401 sin sesión, 403 rol, 419 CSRF, 422 validación, 404 estudiante inexistente, 409 conflicto y 503 servicio/motor no disponible. Se conserva el contrato {success,message,data/errors} existente.

## Etapas completadas, archivos y verificación

| Etapa | Archivos | Resultado y pendientes |
|---|---|---|
| 1. Análisis | Documentación revisada, sin modificar fuentes | Reglas y contradicciones expuestas; estados y matrícula anticipada confirmados |
| 2. Listado | Models/Student.php; Controllers/StudentController.php; studentService.js; EstudiantesPage.js; routes.js; api.php | Listado, búsqueda, filtros, paginación y detalle reales; consultas y persistencia probadas |
| 3. Registro integral | Services/StudentInput.php; Student.php; StudentController.php; StudentForm.js; Modal.js; HttpException.php; public/index.php | Transacción, apoderado compartido, selectores reales y confirmación; rollback y duplicados probados |
| 4. Edición/desactivación | Student.php; StudentForm.js; EstudiantesPage.js | Cambios permitidos y desactivación probados; traslados quedan bloqueados por falta de reglas e historial adecuado |
| 5. Integración visual | main.css; Modal.js; EstudiantesPage.js; StudentForm.js; capturas/estudiantes | Diseño adaptado a escritorio/móvil, validaciones y formulario conservado tras error probados |
| 6. Pruebas | students-mysql.php; student-worker.php; students-edge.php; students-http.mjs; serve-fixture.php; close-fixture.php | Pruebas en MySQL aislado, HTTP y navegador descritas abajo |

Otros archivos modificados: frontend/src/services/api.js transporta los campos de conflicto. backend/public/index.php traduce excepciones de dominio a JSON apropiado. Controllers/BaseController.php rechaza JSON inválido o que no sea un objeto con 400. Se recompiló frontend/dist (excluido por Git).

## Pruebas realizadas

Se creó exclusivamente una base nueva sigae_test_20261014_001108_7a3d5f con el esquema oficial y datos ficticios. No se importó DDL ni se insertaron estudiantes, estructura o apoderados en la base institucional. El diagnóstico institucional de solo lectura encontró tres cuentas, sin años escolares/matrículas disponibles para operar inicialmente.

| Prueba solicitada | Resultado |
|---|---|
| 1. Registro integral | PASS en modelo, HTTP (201) y navegador |
| 2. Reutilización de apoderado | PASS, también persona existente sin apoderados |
| 3. Hermanos con mismo apoderado | PASS; un apoderado, dos relaciones |
| 4. Documentos/códigos duplicados | PASS, 409; formulario conservado al corregir |
| 5. Matrículas incompatibles/duplicadas | PASS, año cerrado y UNIQUE MySQL; alta de estudiante existente rechazada |
| 6. Sección ajena al grado/nivel | PASS, 422 |
| 7. Rollback completo | PASS, conflicto posterior a insertar estudiante y fallo forzado en inserción final |
| 8. Persistencia tras recargar | PASS en MySQL, HTTP y navegador con sesión real |
| 9. Detalle estudiante/apoderado/matrícula | PASS en modelo, HTTP y navegador |
| 10. Solicitudes simultáneas | PASS, dos procesos PHP: 201 y 409; un solo registro |
| 11. Restricción administrativa | PASS, Auxiliar consulta pero no escribe; Docente no entra; CSRF obligatorio |
| 12. Historial al desactivar | PASS: personas, apoderados, matrículas, asistencias y justificaciones intactos |

Adicionales: matrícula anticipada, conflicto de datos de apoderado, actualización con revisión antigua, bloqueo de edición de matrícula, login correcto/incorrecto de tres roles, regeneración de sesión, /me y logout real. La suite MySQL imprimió 20 comprobaciones correctas; dos casos límite adicionales comprobaron documento con otro tipo y varios apoderados principales. La suite HTTP verificó también JSON no objeto (400). Compilación Vite y sintaxis PHP correctas. Las pruebas no afirman cobertura de módulos futuros de registro de asistencia/QR.

Revisión visual: registro mediante formulario real, selección del apoderado, grado/sección dependientes, corrección antes de guardar, detalle, búsqueda después de recargar, error por duplicado conservando datos, edición y desactivación. Escritorio 1280×900 y móvil 390×844. Sin desbordamiento horizontal del modal. Capturas contienen exclusivamente datos ficticios.

Las cuentas aleatorias del entorno aislado se deshabilitan con close-fixture.php y las contraseñas se retiran de .temp/student-tests/fixture.json. Se conserva la base de pruebas para inspección; no se borra ninguna base institucional ni se deja una cuenta demo habilitada. Los servidores temporales 8001/3001 se detienen al terminar.

## Ejecución y repetición de pruebas

La aplicación normal sigue los comandos y configuración de fase-1.md: backend/.env para MySQL; PHP:8000; frontend:3000 con proxy. Ya hay conexión local configurada. Antes de dar altas reales necesitas crear los años, niveles, grados y secciones institucionales mediante un procedimiento autorizado; esta entrega no implementa su CRUD ni inventa registros para hacer funcionar los selectores.

Las siguientes pruebas crean una base aislada nueva; el usuario MySQL necesita CREATE DATABASE. No reutilizan ni limpian la base institucional:

```powershell
& C:\xampp\php\php.exe backend/tests/students-mysql.php
```

Para HTTP, después de esa preparación y antes de cerrar las cuentas, inicia en otra terminal:

```powershell
& C:\xampp\php\php.exe -S 127.0.0.1:8001 -t backend/public backend/tests/serve-fixture.php
```

Y ejecuta:

```powershell
node backend/tests/students-http.mjs
& C:\xampp\php\php.exe backend/tests/students-edge.php
& C:\xampp\php\php.exe backend/tests/close-fixture.php
```

Luego detén el servidor temporal con Ctrl+C. .temp ya está excluido de Git; contiene únicamente artefactos de pruebas. Este procedimiento corresponde a las pruebas históricas del módulo. La suite actual está indicada en README y se ejecutará con su MySQL aislado; nunca contra `db` de producción. No incluir tests ni .temp en la imagen publicada en EC2. Seguir la [guía EC2 + Docker](guia_ec2_docker.md).

Siguiente decisión pendiente: reglas institucionales para cambio de sección y tratamiento de matrículas históricas. También hay que aplicar la validación ACTIVO a cualquier futuro endpoint de asistencia o rematrícula antes de habilitarlo.

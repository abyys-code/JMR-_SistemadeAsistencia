# 3. Importación y años escolares

Estado: Completada para el alcance acordado: revisión del importador y continuidad por año, sin promoción académica automática. Se conservan las limitaciones de pruebas indicadas más abajo.

## Decisiones confirmadas por el usuario
El DNI se corrige explícitamente en la ficha antes de importar el archivo actualizado. No se vinculan identidades por nombres o apellidos, para evitar confundir homónimos. La continuidad utiliza el documento y el año, grado y sección indicados en el Excel; no calcula el siguiente grado ni evalúa aprobación. SIGAE gestiona asistencia, no promoción académica integral.

Prueba adicional ejecutada: se corrigió el DNI de un estudiante ficticio mediante `Student::update`, conservando exactamente sus identificadores de estudiante y persona, las matrículas de ambos años y su asistencia anterior. Al reimportar con el documento corregido se reconoció la matrícula existente sin duplicar ni modificar las tablas. `npm test` pasó de nuevo. No fue necesario modificar el modelo ni el importador.

Se mantiene la protección existente para personas compartidas con cuentas o apoderados: una corrección que el backend rechace requiere revisión explícita, no se elude desde la importación. Una vez corregido el documento debe usarse el Excel actualizado; un archivo antiguo con el DNI anterior no permite inferir automáticamente la misma identidad. Esta regla no añade un historial de alias de documentos ni reconocimiento por nombre.

## Análisis inicial
Existe un importador XLSX con año seleccionado, validación previa y confirmación. El modal conserva ambas acciones; el servidor valida de nuevo al confirmar. El archivo es de hasta 5 MB, con límite descomprimido de 20 MB y lector de primera hoja. Las fórmulas se rechazan, las entidades XML externas no se ejecutan y no se procesan macros.

Columnas reconocidas: DNI/documento, tipo de documento, apellidos y nombres separados o «Apellidos, Nombres», nivel, grado y sección. También reconoce sexo, código y discapacidad. Nivel/grado/sección pueden proceder de encabezados de aula; la sección Única debe estar configurada explícitamente. Los documentos deben ser texto para conservar ceros iniciales; un código informado distinto del documento se rechaza. No se amplió el formato aceptado.

La identidad se busca por número de documento, único entre tipos. El tipo y los nombres/apellidos deben coincidir con lo existente (comparación sin distinguir mayúsculas); no se actualizan automáticamente. Una matrícula del mismo estudiante/año/aula se reconoce como existente. Otra aula en el mismo año se rechaza. En un año distinto se inserta una matrícula nueva con la identidad existente, sin mover la anterior. Un documento de persona no estudiante o estudiante inactivo produce conflicto. La importación de alumnos existentes no actualiza automáticamente sexo o discapacidad.

## Causa
No se reprodujo duplicación al reimportar el mismo documento ni pérdida histórica. El límite real es la identificación: si se cambia el DNI, el sistema no puede saber que corresponde al mismo estudiante. En la previsualización de prueba se propone como nuevo; no se confirmó esa inserción. Una coincidencia de nombres no basta para unir identidades con seguridad.

No se encontró un proceso independiente de promoción automática con evaluación de aprobación/repetición. La continuidad importa el grado y sección indicados por el archivo en el año seleccionado. No comprueba por sí misma que el alumno haya aprobado ni calcula su grado siguiente. No se añadieron reglas académicas implícitas.

## Archivos involucrados
Revisados: `backend/app/Services/StudentImport.php`, `backend/app/Models/Student.php`, `backend/app/Controllers/StudentController.php`, `frontend/src/pages/estudiantes/EstudiantesPage.js` y pruebas existentes. Añadido `backend/tests/import-transition-cases.php` e integrado en `backend/tests/system-updates.php`. No se modificó código funcional del importador.

## Alternativas evaluadas
Se recomienda conservar la validación transaccional y la corrección explícita de identidad/aula mediante los mecanismos administrativos existentes. Actualizar automáticamente desde Excel podría alterar información compartida o interpretar un error de DNI como otra persona. Unir por nombre se descarta sin una regla aprobada: existen homónimos. No se requieren librerías, colas, tablas nuevas ni infraestructura.

## Implementación y pruebas
Se añadieron casos de regresión que usan XLSX ficticios y el importador real sobre la base temporal de la suite. `npm test` pasó, incluyendo los casos siguientes:

| Prueba solicitada | Resultado comprobado |
|---|---|
| 1. Nuevos estudiantes | Crea una identidad y matrícula. |
| 2. Reimportar el mismo Excel | Acción existente; comparación exacta de tablas sin cambios. |
| 3. Modificar datos existentes | Cambiar nombre o apellido con el mismo DNI rechaza; cambiar sección en el mismo año rechaza. Cambiar DNI se propone como nuevo en preview, sin persistir. |
| 4. Cambio de año | Se utiliza el periodo siguiente configurado por la suite, con aulas habilitadas. No se cambia el reloj ni se cierra el periodo real. |
| 5. Nueva matrícula/grado | De 1.º A a 2.º Única: misma identidad y nueva matrícula del siguiente periodo. No equivale a verificar una promoción académica automática. |
| 6. Estudiantes adicionales | Importación posterior agrega otro estudiante en el nuevo periodo. |
| 7. Ausentes del nuevo Excel | Detalle e historial del estudiante omitido permanecen exactamente iguales. |
| 8. Incompletos/repetidos | Filas incompletas o documentos repetidos impiden escrituras. Un conflicto después de una fila nueva revierte el lote entero. |
| 9. Comprobación MySQL | Consultas PDO directas comparan personas, estudiantes, matrículas, asistencias, justificaciones y QR. Matrículas del periodo anterior y asistencias se comparan íntegramente. |

La suite existente también verificó preview sin escritura, continuidad sin cambiar QR, documento extranjero con ceros iniciales y conteos de las tablas institucionales intactos. Las pruebas no importaron datos experimentales en la base institucional. Se retiró la base temporal al finalizar.

No se ejecutó una carga multipart nueva desde navegador para estos casos, ni se probaron todas las variantes de Excel de la institución. La validación descrita es del lector XLSX y modelos reales en entorno aislado; no se afirma una prueba de consola de navegador o de hosting.

## Impacto
Solo documentación y pruebas de regresión en esta tarea. Sin cambios de dependencias, esquema ni reglas de importación. Las pruebas usan snapshots pequeños ficticios; ese coste no se incorpora a la aplicación operativa.

## Pendientes
Las decisiones funcionales quedaron confirmadas. No se detectó una corrección funcional necesaria en los escenarios verificados; se conservó la implementación existente y se añadieron pruebas. Las cargas multipart en navegador y todas las variantes de Excel reales no forman parte de la verificación ejecutada y continúan como límites explícitos, no como resultados comprobados.

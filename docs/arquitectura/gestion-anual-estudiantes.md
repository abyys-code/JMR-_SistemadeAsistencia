# Gestión anual de estudiantes e importación

## Diagnóstico previo

La identidad se guarda en `personas` y `estudiantes`; `personas.numero_documento` y `estudiantes.codigo_estudiante` son únicos. `matriculas` vincula un estudiante, una sección y un año, con una sola matrícula por estudiante y año. La sección pertenece a un grado y nivel; `secciones_periodos` habilita el aula para un año. Las asistencias apuntan a la matrícula y al calendario; los QR apuntan al estudiante, no a la matrícula. Las tutorías se relacionan con sección y año y guardan su finalización.

Antes de estos cambios, `StudentController::import` permitía importar sin año y `StudentImport::run` llamaba a `Student::create` por cada fila. Se aceptaban únicamente documentos de ocho dígitos como DNI, se importaban filas válidas aunque otras fallaran y no se reutilizaba una identidad existente. Una segunda importación rechazaba los documentos ya existentes; no generaba una nueva matrícula anual. La ausencia de una letra podía inferirse a partir de una única sección habilitada, sin distinguir sección única de una sección alfabética. `Academic::configureSections` ofrecía solamente A y B.

El cierre del año cambia su estado en `Academic`; no elimina ni desactiva estudiantes, matrículas, QR o asistencias. La edición normal de estudiantes rechaza cambios de matrícula. Las restricciones históricas del modelo académico impiden retirar aulas con relaciones. El QR estable de `StudentQr` depende de la identidad y se conserva entre años. El esquema limita los números de documento a 20 caracteres y los hace globalmente únicos, incluso entre tipos; no debe usarse el nombre como identificador. Los documentos numéricos guardados por Excel sin ceros iniciales ya los han perdido y requieren corrección en el archivo.

## Solución recomendada

Seleccionar un año que admita matrícula y validar el archivo completo antes de confirmar. Reconocer el documento y su tipo explícito; ante discrepancias de identidad, códigos, matrículas o información académica, pedir revisión sin sobrescribir datos personales. Identificar cada aula por nivel, grado y sección expresos, o por una sección única configurada explícitamente. Revalidar en el servidor al confirmar; proteger el conjunto de escrituras con una transacción y las restricciones existentes. Las personas existentes se reutilizan y se crea únicamente la matrícula del año seleccionado; una matrícula idéntica es idempotente y una distinta se revisa manualmente. Nunca se eliminan personas ausentes del archivo.

| Caso | Comportamiento esperado |
| --- | --- |
| Estudiante de 2025 y 2026 | Conservar identidad y crear matrícula de 2026. |
| Cambio de grado o sección | Crear relación del nuevo año, conservar la anterior. |
| Estudiante nuevo | Crear identidad y matrícula anual. |
| Estudiante ausente de la lista | Conservar identidad e historial; revisar su situación por separado. |
| Archivo repetido | Conservar las matrículas idénticas, sin duplicados. |
| Cierre de 2025 | Conservar historial y no alterar la gestión de 2026. |
| QR válido existente | Conservar el QR ligado al mismo estudiante. |

## Plan y decisiones

El frontend debe requerir año y ofrecer previsualización y confirmación; el backend debe validar ambas solicitudes y comprobar de nuevo el estado antes de escribir. Se puede representar la sección única mediante una sección explícita `Única` en las tablas existentes, sin cambiar claves foráneas; es incompatible con A/B en el mismo grado y periodo. La importación debe conservar información personal existente y presentar conflictos para revisión. No se necesita modificar el esquema para estas relaciones. Una eventual ampliación del documento más allá de 20 caracteres o la unicidad por tipo y número requiere una migración y revisión de colisiones de datos existentes. La generación y validación QR no requieren cambios.

# Importador de estudiantes y apoderados: especificación final

## Alcance aprobado

Adaptar el importador existente, sus dos formatos Excel, vista previa, confirmación y presentación de dirección. No importar los archivos reales ni ejecutar migraciones en la base institucional o de producción. Desarrollo y pruebas exclusivamente con datos ficticios en una base independiente. Conservar diseño, permisos, CSRF, códigos QR, asistencias, justificaciones, identificadores y relaciones históricas.

## Análisis de la implementación anterior

StudentImport lee la primera hoja XLSX, admite hasta 1000 filas y encabezados repetidos. StudentController limita a administrador y archivos de 5 MB. StudentInput fuerza el código desde el documento. Student::importBatch reconoce documentos existentes, crea continuidad de otro año y rechaza cambios de sección del mismo año. Su vista previa anterior insertaba y revertía; no procesaba apoderados y omitía el resto del procesamiento cuando encontraba un estudiante ya registrado.

personas tiene documento único global; estudiantes tiene persona y código únicos; apoderados tiene persona única; estudiante_apoderado admite varios apoderados y hermanos con un mismo apoderado, con pareja única. No hay unicidad SQL del principal. No existía dirección. Los nombres físicos matriculas, fecha_matricula y MATRICULADO siguen identificando internamente la ubicación académica; no se renombran.

Los Excel de referencia contienen 144 estudiantes de Primaria y 168 de Secundaria, además de 7 y 9 encabezados repetidos adicionales. Hay códigos distintos del DNI, campos vacíos, documentos incompatibles con DNI y nombres ambiguos. No se corrigen ni importan esos datos durante el desarrollo. Algunas celdas son numéricas: se conservan los valores como texto, sin reconstruir ceros perdidos.

## Columnas e interpretación

Nuevo formato: estudiante_dni, estudiante_nombre (APELLIDOS, NOMBRES), estudiante_sexo (M Masculino/F Femenino), estudiante_codigo, estudiante_nivel, estudiante_grado, estudiante_seccion; apoderadores_nombres, apoderados_dni, apoderados_telefono y apoderados_direccion. Ignorar num_orden, estudiante_edad y otras columnas, incluidas sus fórmulas. Rechazar fórmulas en columnas utilizadas. Conservar alias del formato anterior y encabezados de aula repetidos. Resolver nivel, grado y sección solo contra el catálogo y el año seleccionado; no equiparar '-' con Única.

## Decisiones de importación

- Código independiente: nuevos requieren el código Excel, sin derivarlo del DNI. Existentes conservan su código; vacío o diferencia genera advertencia. Un formato antiguo sin código puede reutilizar existentes; para crear nuevos debe aportar una columna de código.
- DNI como texto y ocho dígitos para DNI. Conservar soporte explícito de otros tipos documentales del formato anterior. No cambiar identidades ni sexo de estudiantes existentes por una importación.
- Estudiante nuevo: crear identidad y vinculación. Existente activo compatible: conservar identidad y código. Mismo año/sección: conservar. Otra sección del mismo año: conflicto, nunca traslado. Otro año: nueva vinculación conservando todas las anteriores.
- Sin apoderado: procesar estudiante normalmente. Parcial sin identidad verificable: advertir y omitir apoderado. No crear por nombre únicamente. Existente compatible: reutilizar con campos parciales, sin borrar datos vacíos. Nombre o teléfono incompatible: advertir y omitir esa relación, conservar persona compartida. Nuevos requieren DNI, apellidos/nombres inequívocos y teléfono válido. No inferir parentesco: categoría Apoderado.
- Principal existente se conserva; nuevo válido se vincula adicionalmente. Sin principal, el nuevo puede ser principal. Varios principales: advertir y conservar todas las relaciones, sin elegir uno automáticamente.
- Documentos repetidos idénticos dentro del archivo: procesar una sola vez y mostrar la fila de referencia. Datos contradictorios: conflicto bloqueante. Código repetido para documentos diferentes: conflicto. Compartidos de apoderado: combinar solo campos compatibles/no vacíos en memoria; crear/reutilizar una identidad y varias relaciones. Contradicciones internas requieren revisión y bloquean el lote.

## Dirección y migración previa al despliegue

Propuesta SQL autorizada para preparar, no para ejecutar en producción:

```sql
ALTER TABLE apoderados ADD COLUMN direccion VARCHAR(255) NULL DEFAULT NULL;
```

Comprobar previamente si existe y su definición; aplicar una vez, con respaldo verificado y ventana de despliegue. Los registros previos quedan NULL. Campo del apoderado compartido entre estudiantes, no domicilio específico del estudiante. Excel vacío conserva; valor nuevo completa NULL; diferencia advierte y conserva; nunca truncar. Si falta la columna y una fila necesita almacenar dirección, exigir activar la migración y no descartarla silenciosamente.

Incluir dirección en búsquedas de apoderado, ficha, respuestas, revisión del formulario y PDF de ficha. La edición manual de dirección exige revisión optimista del valor actual para no sobrescribir cambios concurrentes; vacío conserva. No modificar identidades compartidas mediante este ajuste.

## Vista previa y confirmación

La vista previa usa únicamente SELECT sobre las tablas necesarias, dentro de una transacción de lectura consistente: sin INSERT/UPDATE/DELETE, DDL, FOR UPDATE ni consumo de AUTO_INCREMENT. Resuelve entidades nuevas y apoderados compartidos en memoria, con identificadores temporales que no se presentan como IDs reales.

Cada fila muestra estudiante, ubicación, apoderado, relación y dirección con acciones crear/reutilizar/conservar/advertir/rechazar y motivos. Errores bloqueantes impiden confirmar todo el lote. Los apoderados incompletos permiten importar el estudiante y muestran expresamente que no se creará esa relación.

La validación genera una revisión del archivo, plan, fecha, esquema y datos consultados. La API guarda en la sesión del administrador un comprobante temporal, vinculado al archivo y año. Confirmar exige ese comprobante y revalida bajo transacción y bloqueos antes de escribir. Cualquier diferencia obliga a nueva validación (409), incluso cuando las acciones aparenten iguales. La revisión será conservadora: también puede invalidarse por cambios en otras filas de las tablas académicas y de personas consultadas. No se cambia silenciosamente el plan. Comprobante consumido al confirmar y caducidad limitada. No permitir confirmar directamente sin validación previa.

## Archivos y consultas involucrados

StudentImport.php: formatos y filas; StudentImportPlan.php: planificación pura, revisión y aplicación; Student.php: delegación transaccional, código conservado y dirección de apoderados; StudentInput.php: validaciones; StudentController.php: comprobante de sesión. EstudiantesPage.js: acciones y comprobante; StudentForm.js: preservación de código y dirección; StudentDetail.js y DirectoryPdf.php: dirección visible. Migración separada y esquema nuevo. Pruebas aisladas y HTTP. Sin cambios de rutas ni tablas nuevas.

SQL de lectura: catálogos/años, personas, estudiantes, apoderados, relaciones y vinculaciones. Escrituras confirmadas: creación de entidades faltantes y vínculos, dirección vacía completada según plan. Nunca UPDATE de identidad/código existente por Excel, ni escrituras en asistencias, justificaciones, codigos_qr, tutorías o historia anterior.

## Ejemplos

Nuevo con código y sin apoderado: crear estudiante/vinculación, conservar ausencia de apoderado. Existente con código distinto: conservar código y advertir; procesar apoderado aunque no cambie su ubicación. Hermanos con apoderado común compatible: una identidad y dos relaciones. Duplicado idéntico: conservar una operación e informar repetición; contradictorio: rechazar. Mismo estudiante en otra sección del mismo año: rechazar. Código vacío en nuevo: rechazar. Dirección nueva con otra almacenada: conservar y advertir.

## Pruebas requeridas

1. Preview con conexión que rechaza toda escritura y comparación de filas/AUTO_INCREMENT antes/después.
2. Formato anterior/nuevo, encabezados repetidos, columnas ignoradas, fórmulas utilizadas, ceros, nombres, M/F y secciones.
3. Nuevos sin código, existentes con diferencia, códigos duplicados y edición posterior que conserva código.
4. Apoderados vacíos/parciales, compartidos, conflictos, principales y direcciones NULL/vacías/diferentes.
5. Cambios entre preview/confirmación en estudiante, código, apoderado, relación, archivo, año o esquema: 409 sin escrituras.
6. Continuidad entre años, rechazo de traslado, idempotencia y rollback completo ante fallo de escritura.
7. IDs, QR, asistencias, justificaciones y vínculos históricos exactos antes/después.
8. Permisos/CSRF y comprobante ausente, vencido o consumido; frontend responsive y salida escapada.

La migración y las importaciones reales permanecen pendientes de autorización de ejecución en el entorno correspondiente.

## Resultado de implementación y verificación

Implementado en mejoras-noviembre. Comprobante temporal ligado al administrador, sesión, archivo, año, revisión del plan/datos y caducidad de 15 minutos; se consume al confirmar. Una revalidación reemplaza el comprobante anterior de esa sesión. Los clientes de la API deben reenviar `validacion` en el multipart de confirmación. Identificadores y rutas existentes conservados.

Pruebas ejecutadas con datos sintéticos en bases sigae_test_updates_* independientes:

- Regresiones PHP/MySQL y casos nuevos en backend/tests/import-guardians-cases.php, incorporados a system-updates.php. Preview con PDO que rechaza escritura/bloqueos y verificación de filas/AUTO_INCREMENT. Duplicados, apoderados parciales/compartidos, direcciones y principales ambiguos. Cambios posteriores en personas, códigos, apoderados y relaciones producen 409; rollback comprobado mediante fallo de escritura inyectado.
- Migración probada exclusivamente en base aislada: conserva IDs y deja NULL; una instalación sin columna bloquea la dirección nueva expresamente.
- HTTP real mediante system-updates-http.mjs e import-preview-http.mjs: permisos/CSRF, comprobante ausente/consumido, archivo cambiado, datos cambiados y revalidación posterior.
- Chrome con servicios simulados: frontend/tests/import-guardians.html y su runner import-guardians-browser.mjs. Anchos 1440/1024/768/390/320; acciones escapadas, dirección visible/editable, envío de comprobante y revisión de dirección, código conservado y confirmación obsoleta. Sin capturas ni cambios de diseño general.
- Compilación Vite y validación sintáctica de PHP/JavaScript.

No se importaron los Excel reales. No se aplicó la migración a la base institucional/producción. Antes de usar direcciones en ese entorno debe autorizarse y aplicarse database/migrations/20261117_apoderados_direccion.sql. La regla de código explícito para nuevos también se aplica al formato antiguo sin esa columna; los existentes siguen pudiendo conservar su código.

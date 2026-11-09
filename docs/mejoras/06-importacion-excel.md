# 6. Formato técnico de importación Excel

Estado: Pendiente. Solo documentada por indicación del usuario; documentación del comportamiento actual disponible, importador sin cambios.

## Objetivo y alcance
Describir exactamente el lector existente para decidir cambios futuros del formato sin suponer columnas ni reglas. Complementa [03-importacion-estudiantes.md](03-importacion-estudiantes.md), que contiene las pruebas de continuidad y las decisiones aprobadas; no lo reemplaza.

## Flujo y archivos reales
`frontend/src/pages/estudiantes/EstudiantesPage.js` solicita año y XLSX, permite Validar archivo y Confirmar importación. `StudentController::import()` exige ADMINISTRADOR, archivo subido válido de extensión xlsx de hasta 5 MB y modo validar/confirmar; el modo omitido es validar. Año recibido en la petición, no leído de una columna del Excel.

`backend/app/Services/StudentImport.php` lee únicamente la primera hoja del libro, relacionando su identificador con el XML. Usa ZipArchive/SimpleXML nativos, límite descomprimido de 20 MB y rechazo de DOCTYPE/ENTITY/enlaces externos para localizar hoja. No ejecuta fórmulas: una fila con fórmula se rechaza. Lee cadenas compartidas, inline y valores XML; no interpreta formato visual de celdas, fechas seriales, ceros agregados por formato o colores.

`Student::importBatch()` valida el lote con bloqueos y transacción. Vista previa revierte todas sus escrituras; confirmación repite validación. `StudentInput` valida tipos y límites. Tablas principales: personas, estudiantes, matriculas, niveles, grados, secciones, secciones_periodos y anios_escolares. Las relaciones previas a asistencia/justificaciones/QR se preservan.

## Encabezados exactos reconocidos
Los nombres siguientes son las claves normalizadas que acepta el código: pasa a minúsculas, translitera acentos y elimina caracteres que no sean letras ASCII o números. Por ello «Número de documento» corresponde a `numerodedocumento`. El orden de columnas es libre; se usan las letras de sus celdas, no posiciones fijas. No poner dos columnas equivalentes: el último alias encontrado prevalece, no se diagnostica ambigüedad.

| Dato | Alias normalizados aceptados | Obligatoriedad y formato |
|---|---|---|
| Documento | `dni`, `documento`, `numerodedocumento`, `documentodeidentidad` | Encabezado y valor obligatorios. Texto no vacío hasta 20 caracteres; DNI requiere ocho dígitos. |
| Tipo | `tipodocumento`, `tipodedocumento` | Opcional, texto hasta 20. Omitido/vacío: DNI si son ocho dígitos; OTRO en otro caso. No existe catálogo cerrado de tipos en esta validación. |
| Nombre combinado | `apellidosynombres`, `apellidosnombres`, `nombrescompletos` | Alternativa a las dos columnas separadas. Valor exactamente «Apellidos, Nombres» con una sola coma separadora y ambas partes completas. Si existe esta columna, tiene prioridad sobre las separadas. |
| Apellidos | `apellidos` | Obligatorio junto con Nombres si no hay columna combinada. Hasta 100 caracteres. |
| Nombres | `nombres` | Obligatorio junto con Apellidos si no hay columna combinada. Hasta 100 caracteres. |
| Nivel | `nivel`, `niveleducativo` | Necesario por fila salvo encabezado contextual reconocido; Primaria o Secundaria existentes. |
| Grado | `grado` | Necesario por fila salvo contexto; número 1–6 o PRIMERO…SEXTO, sujeto a catálogo real del nivel. |
| Sección | `seccion` | Necesaria para identificar un aula inequívoca, o contexto. A, B o Única solo si existen y están habilitadas en el año elegido. No crea aulas. |
| Sexo | `sexo`, `genero` | Opcional. Vacío: sin información. Ver interpretación más abajo. |
| Código | `codigo`, `codigodeestudiante`, `codigoestudiante` | Opcional; si contiene valor debe coincidir exactamente con el documento. El código interno se deriva del documento. |
| Discapacidad | `tipodediscapacidad` | Opcional, texto hasta 100. Vacío: no especificado. NINGUNA, NO o SIN DISCAPACIDAD: no. Otro texto: sí, con descripción. |

Una columna «Año», «Fecha de nacimiento», «Correo», «Teléfono», «Apoderado» o «Discapacidad» sin el alias exacto de tipo no se importa mediante este lector. No se debe interpretar una columna ignorada como validada o almacenada. Las reglas de correo/teléfono del modelo no convierten esas columnas en columnas reconocidas del Excel.

## Valores y contexto de aula
Nivel de columna se convierte a inicial mayúscula y resto minúscula. Grado acepta por ejemplo `1`, `1º`, `1°`, `1 grado`, `PRIMERO`; no acepta directamente `1er Grado`, `2do Grado` o `2.º grado` por su expresión actual. El valor debe corresponder a un grado existente del nivel; no hay sexto de Secundaria si el catálogo no lo contiene.

Encabezados contextuales: una fila como `PRIMERO DE PRIMARIA A`, `SEGUNDO DE SECUNDARIA B` o `PRIMERO DE PRIMARIA DATOS` puede establecer grado y sección. El nivel también se detecta por texto PRIMARIA/SECUNDARIA en filas o nombre de hoja. El grado sin sección contextual se interpreta como sección Única, no como «la única A existente».

Distinción importante: si existe una columna Nivel, Grado o Sección, el lector utiliza esa columna; una celda vacía no hereda automáticamente el contexto de esa variable. En particular sección vacía en una columna explícita no identifica A/B ni equivale a Única: conviene escribir `Única` expresamente. Se valida la habilitación por año y debe encontrarse exactamente una coincidencia. Los encabezados reconocidos pueden repetirse entre bloques.

Sexo: H → Masculino, F → Femenino, MASCULINO/FEMENINO completos son inequívocos. **M es contextual**: si cualquier celda del archivo leído contiene exactamente `H`, M se interpreta como Femenino; de lo contrario como Masculino. Esa detección no se limita a la columna Sexo y no normaliza las celdas al buscar H. Por tanto un archivo de solo mujeres con M podría interpretarse incorrectamente. Se recomienda usar palabras completas mientras se revisa cualquier cambio de formato; no se corrigió esta regla sin aprobación.

Límites: el lector corta al superar 1001 filas no vacías contando encabezados/contexto. Su mensaje menciona hasta 1000 estudiantes, pero múltiples encabezados reducen el número práctico de estudiantes por archivo. No se promete capacidad de 1000 alumnos además de cualquier cantidad de cabeceras.

## Validaciones, errores y comparación
- Hace falta encabezado documento y nombre combinado o ambos separados. Sin él, error general; sin estudiantes reconocidos, error general. Filas anteriores a la cabecera se omiten. Filas sin documento ni nombres se omiten aunque tengan otros datos.
- Valores obligatorios no vacíos, límites y ausencia de controles no imprimibles se validan por StudentInput. Documento repetido dentro del archivo es error, incluso si la fila parece idéntica. Los nombres no identifican automáticamente personas.
- Un error de lectura/estructura puede abortar la petición. Errores de fila del parser se devuelven en `errores` con fila; impiden invocar la escritura del lote. Conflictos del modelo generan error con detalles de filas y rollback, sin éxitos parciales.
- El año debe existir, estar activo y no haber terminado; puede ser un año futuro ya configurado. La matrícula y la sección deben ser válidas para ese periodo. La fecha de matrícula la asigna el servidor, no una celda.
- Mismo documento: debe pertenecer a estudiante activo; tipo y nombres/apellidos deben coincidir sin distinguir mayúsculas, tras recorte de bordes. No normaliza internamente todos los espacios ni elimina diferencias de acentos en identidad.
- Misma matrícula estudiante/año/aula con estado MATRICULADO → `existente`, no crea otra. Otra aula/estado en el mismo año → conflicto. Año diferente sin matrícula → `continuidad`, nueva matrícula conservando anteriores.
- Documento no existente → `nuevo`. Personas sin estudiante o estudiantes inactivos requieren revisión. Sexo/discapacidad de estudiantes existentes no se actualizan automáticamente por reimportación.
- Cambiar DNI se hace explícitamente en la ficha antes de importar un Excel actualizado. No unir homónimos ni usar un documento antiguo para intentar recuperar la identidad corregida.
- Ausentes de un Excel posterior no se retiran, desactivan ni eliminan. No hay promoción académica automática ni cálculo del siguiente grado: la institución indica el aula en el archivo.

La respuesta contiene acciones `nuevo`, `continuidad`, `existente`, total y registros para mostrar. El campo legado `importados` se inicializa a cero y no es un contador fiable de inserciones en esta versión: la interfaz actual muestra las acciones. Documentar esta diferencia no supone modificar el contrato del endpoint.

## Ejemplos
Encabezados válidos, en cualquier orden:

| Documento | Tipo de documento | Apellidos | Nombres | Nivel | Grado | Sección | Sexo |
|---|---|---|---|---|---|---|---|
| 08350001 | DNI | Quispe Rojas | Ana | Primaria | 2 | A | Femenino |
| 000012345678 | CE | Pérez | Luis | Secundaria | PRIMERO | B | Masculino |

Son ejemplos ficticios; requieren aulas habilitadas y año elegido en pantalla. Guardar Documento como texto. Alternativa combinada: encabezado `Apellidos y nombres`, valor `Quispe Rojas, Ana`.

| Ejemplo inválido o problemático | Motivo |
|---|---|
| DNI 1234567 con Tipo DNI | No tiene ocho dígitos. |
| Combinado «Ana Quispe» | Falta separador Apellidos, Nombres. |
| Código 99999999 y Documento 08350001 | Discrepancia rechazada. |
| Dos filas con Documento 08350001 | Duplicado interno; no se guarda el archivo. |
| Grado «2do Grado» en columna Grado | Formato no reconocido actualmente. |
| Sección vacía con solo A habilitada | No se infiere A. |
| Cambiar apellido con mismo documento | Conflicto de identidad; no actualiza automáticamente. |
| M en un archivo sin ninguna celda H | Se interpreta Masculino, no necesariamente lo pretendido. |

## Riesgos, alternativas y recomendación
Conservar por ahora el parser y documentar su contrato. Para un formato nuevo, comparar sus cabeceras con esta tabla antes de implementar; si se pide ampliar alias o resolver Sexo/contexto, preparar un cambio mínimo con pruebas y aprobación. No sustituirlo por una librería solo por comodidad.

## Plan individual e impacto
1. Revisar este contrato y que coincida con el Excel nuevo propuesto por el usuario.
2. Acordar columnas/valores que realmente cambiarán; no renombrar el formato operativo por iniciativa técnica.
3. Tras aprobación específica, añadir fixtures de nuevos formatos, verificar preview/confirmación, duplicados, años e historial; cambiar únicamente el parser o mensajes necesarios.
4. Actualizar este documento y las pruebas de tarea 3.

Esta fase solo modifica Markdown: sin cambios de SQL, permisos, dependencias, rendimiento de aplicación o hosting.

## Pruebas y aceptación
El contrato se obtuvo por lectura de código; no se ejecutó una nueva importación en esta fase. La tarea 3 documenta las pruebas reales anteriores, incluida corrección de DNI sin pérdida histórica. Para cambios futuros: misma entrada/mismo resultado al reordenar columnas, valores válidos/errores de fila, preview sin escrituras, rollback, continuidad y variantes exactas de los archivos institucionales en entorno aislado.

## Dudas para aprobación y avances
Pendiente recibir o identificar la versión nueva del formato que se desea adoptar y decidir si se quiere cambiar la interpretación ambigua de Sexo. No se han cambiado reglas ni importador. Documento técnico preparado para revisión; no se marca implementado ningún cambio futuro.

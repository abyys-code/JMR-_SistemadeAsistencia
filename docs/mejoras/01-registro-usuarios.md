# 1. Registro de usuarios

Estado: Completada.

## Análisis inicial y causa
`UserForm.js` vacía los datos personales en cada evento input del tipo o número de documento. Una consulta sin coincidencias vuelve a vaciarlos. Las respuestas de búsqueda no comprueban si el documento cambió mientras se esperaba al servidor.

## Archivos involucrados
`frontend/src/pages/usuarios/UserForm.js`, `frontend/src/services/userService.js`. Se revisaron también la pantalla de asistencia y el importador para ubicar las tareas posteriores.

## Alternativas evaluadas
Conservar el formulario y corregir sus eventos requiere menos recursos y riesgo que reconstruirlo. Los datos cargados de una persona seleccionada deben distinguirse del borrador escrito por el administrador para no asociarlos por accidente a otro documento.

## Implementación
Se eliminaron los borrados al escribir el documento y al no encontrar coincidencias. La selección explícita de una persona conserva un borrador previo: cambiar después el documento recupera ese borrador y desbloquea los campos. Un contador y la comparación de documento descartan respuestas tardías. Los errores de guardado conservan los campos, incluidas las contraseñas mientras el formulario permanece abierto.

## Pruebas
`node frontend/tests/user-form.mjs`: correcto. Ejecuta el formulario real con DOM mínimo y servicios simulados; verifica ambos órdenes de escritura, búsqueda sin coincidencias, respuesta obsoleta, selección de persona, restauración del borrador, error de servidor y payload enviado.

`npm run build`: correcto. `npm test`: suite de backend y regresiones existentes correcta en base independiente; verifica cuentas e integridad institucional.

Navegador conectado al backend aislado: se introdujeron nombres y apellidos antes del tipo y número de DNI; una búsqueda real sin coincidencias conservó los cuatro valores. No se realizó una creación completa de cuenta desde el navegador; el envío del formulario se comprobó en la prueba automatizada y las operaciones de cuentas en la suite PHP.

## Impacto
Solo frontend; sin nuevas dependencias ni cambios de base de datos. La contraseña permanece únicamente en el formulario abierto; no se añade persistencia local.

## Pendientes
No se han probado todos los navegadores móviles. El flujo offline queda pendiente de acordar sus reglas de conflictos y cierre.

## Aclaración: eliminación de cuentas

La corrección del formulario de esta tarea no retiró la eliminación. `UsuariosPage.js` mantiene el botón **Eliminar**, la confirmación y la llamada a `userService.archive`; el controlador y `User::archive()` mantienen la operación.

La eliminación actual es lógica: cambia `usuarios.estado` a `2` e incrementa `version_acceso` para invalidar los accesos anteriores. La cuenta deja de aparecer en el directorio operativo, pero se conservan la persona, matrículas, asistencias y relaciones históricas. Por tanto, no se elimina físicamente la fila de MySQL ni se libera su identidad para crear otra persona duplicada.

Las restricciones comprobadas en el código son:

- Solo un administrador puede ejecutar la eliminación.
- No puedes eliminar la cuenta con la que tienes iniciada la sesión. El botón se deshabilita y el backend también protege esta condición.
- Debe permanecer al menos un administrador habilitado.
- Si otra operación cambió la cuenta desde que se consultó, se rechaza la revisión obsoleta: hay que actualizar el listado y abrir nuevamente la operación.
- La operación requiere compatibilidad del esquema de versiones de acceso, sesión válida y validación CSRF.

No hay una prohibición general por tener tutorías o asistencias: la eliminación lógica conserva esas relaciones. Para recuperar una cuenta retirada existe el flujo de búsqueda por documento y recuperación/reactivación.

Revisión realizada: lectura de `UsuariosPage.js`, `userService.js`, `UserController.php` y `User.php`. No se ejecutó una eliminación real para este diagnóstico. Sin el mensaje de error o la cuenta concreta no se puede determinar cuál de estas condiciones explica el caso reportado; no se afirma que la funcionalidad esté rota ni que el problema quede corregido. Esta aclaración solo modifica documentación.

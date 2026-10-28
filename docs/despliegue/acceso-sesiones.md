# Acceso y sesiones — 21 de octubre de 2026

Se revisó la aplicación operativa (`frontend/` y backend PHP) y la demostración React de la raíz antes de editar. Solo se modificó la presentación del acceso en ambas interfaces: fondo marino uniforme, tarjeta blanca centrada, título solicitado, dos campos, Mostrar/Ocultar y errores existentes. El logotipo oficial queda pendiente de recepción; se dejó indicado su punto de incorporación sin inventar un emblema.

No se cambió autenticación, validación, backend ni esquema institucional. La demostración React conserva su acceso simulado y no sirve para comprobar seguridad. Las verificaciones de seguridad se hicieron contra la API PHP real.

La revisión comprobó cookies HttpOnly/SameSite, regeneración de identificador al entrar, CSRF, expiración por inactividad y duración máxima, consulta de usuario en cada petición y huella de contraseña/rol para revocación. No se detectó una necesidad de cambiar estos mecanismos. La expiración por tiempo se revisó en código; no se esperaron sus plazos reales.

## Verificación ejecutada

- `npm run build` y `npm run build --prefix frontend`: correctos.
- Comprobación de sintaxis JavaScript y `git diff --check`: correctos.
- `php backend/tests/students-mysql.php`: 20 comprobaciones correctas de preparación/regresión.
- `php backend/tests/users-mysql.php`: 28 comprobaciones correctas.
- `backend/tests/users-http.mjs`: correcto; se amplió con tres almacenes de cookies independientes, consulta simultánea de identidades, rechazo de CSRF de otro usuario, logout sin afectar otras sesiones y rechazo de la cookie cerrada. También pasó la revocación por cambio de contraseña, rol y desactivación, y los rechazos 401/403.
- `backend/tests/http-security.mjs`: correcto contra la API aislada; cookies, CSRF, rutas protegidas y validación.

Las sesiones independientes se representaron mediante clientes HTTP con cookies separadas; no se probaron dispositivos físicos. La revisión visual en navegador no pudo completarse porque el acceso al puerto de vista previa 8443 devolvió conexión rechazada.

Se usó exclusivamente la base nueva `sigae_test_20261021_100105_f3cc73`. Al terminar, `close-fixture.php` deshabilitó sus cuentas y retiró sus contraseñas del fixture. Se conserva esa base aislada para inspección. Se detuvieron los servidores PHP temporales. Las cuentas y datos institucionales no se modificaron.

Durante el primer intento HTTP hubo un 503 causado por permisos de un archivo anterior del limitador en `/tmp`. El servidor de pruebas usó un directorio temporal propio, sin modificar ni desactivar el limitador; las suites posteriores pasaron.

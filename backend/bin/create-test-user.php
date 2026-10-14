<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../bootstrap.php';
$options = getopt('', ['username:', 'rol:', 'nombres:', 'apellidos:', 'tipo-documento:', 'numero-documento:', 'apply']);
foreach (['username','rol','nombres','apellidos','tipo-documento','numero-documento'] as $key) {
    if (empty($options[$key]) || !is_string($options[$key])) { fwrite(STDERR, "Falta --$key. Consulta docs/despliegue/fase-1.md.\n"); exit(1); }
}
$role = strtoupper($options['rol']);
if (!in_array($role, ['ADMINISTRADOR','AUXILIAR','DOCENTE'], true)) { fwrite(STDERR, "Rol inválido.\n"); exit(1); }
foreach (['username'=>50,'nombres'=>100,'apellidos'=>100,'tipo-documento'=>20,'numero-documento'=>20] as $key=>$max) {
    if (mb_strlen($options[$key]) > $max) { fwrite(STDERR, "Campo demasiado largo: $key\n"); exit(1); }
}
try {
    $db = App\Core\Database::getConnection();
    $query = $db->prepare('SELECT id FROM personas WHERE numero_documento=?'); $query->execute([$options['numero-documento']]);
    if ($query->fetch()) throw new RuntimeException('Documento existente');
    $query = $db->prepare('SELECT id FROM usuarios WHERE username=?'); $query->execute([$options['username']]);
    if ($query->fetch()) throw new RuntimeException('Usuario existente');
    $query = $db->prepare('SELECT id FROM roles WHERE UPPER(nombre)=?'); $query->execute([$role]); $roles=$query->fetchAll();
    if (count($roles)>1) throw new RuntimeException('Roles ambiguos');
    echo "Plan: insertar una nueva persona, una cuenta de usuario y su relación rol_id.\n";
    echo $roles ? "Se reutilizará el rol $role.\n" : "Se insertará el rol $role, que no existe.\n";
    echo "No se actualizarán personas, usuarios ni asignaciones existentes.\n";
    if (!array_key_exists('apply', $options)) { echo "Solo revisión. Para insertar, ejecuta de nuevo con --apply.\n"; exit; }
    echo "Escribe CREAR para confirmar las inserciones descritas: ";
    if (trim(fgets(STDIN)) !== 'CREAR') { echo "Cancelado.\n"; exit; }
    $password = bin2hex(random_bytes(18));
    $hash = password_hash($password, PASSWORD_DEFAULT);
    $db->beginTransaction();
    if (!$roles) {
        $query=$db->prepare('INSERT INTO roles (nombre) VALUES (?)'); $query->execute([$role]); $roleId=(int)$db->lastInsertId();
    } else $roleId=(int)$roles[0]['id'];
    $query=$db->prepare('INSERT INTO personas (nombres,apellidos,tipo_documento,numero_documento) VALUES (?,?,?,?)');
    $query->execute([$options['nombres'],$options['apellidos'],$options['tipo-documento'],$options['numero-documento']]); $personaId=(int)$db->lastInsertId();
    $query=$db->prepare('INSERT INTO usuarios (persona_id,rol_id,username,password_hash,estado) VALUES (?,?,?,?,1)');
    $query->execute([$personaId,$roleId,$options['username'],$hash]); $userId=(int)$db->lastInsertId();
    $db->commit();
    echo "Cuenta creada. Usuario id=$userId; persona id=$personaId.\nContraseña aleatoria (mostrada solo aquí): $password\n";
    echo "Guárdala en un gestor seguro; deshabilita la cuenta después de tus pruebas. No hay asignaciones docentes nuevas.\n";
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    fwrite(STDERR, "No se creó la cuenta. Comprueba configuración, campos, duplicados y roles. No se sobrescribieron registros.\n"); exit(1);
}

<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../bootstrap.php';
try {
    $db = App\Core\Database::getConnection();
    foreach (['personas', 'usuarios', 'roles', 'anios_escolares', 'matriculas', 'asignaciones_docentes', 'tutorias', 'calendario_escolar', 'asistencias'] as $table) {
        $stmt = $db->prepare('SELECT COUNT(*) FROM ' . $table); $stmt->execute();
        echo $table . ': ' . $stmt->fetchColumn() . " registros\n";
    }
    $stmt = $db->prepare('SELECT r.nombre, COUNT(u.id) AS cuentas FROM roles r LEFT JOIN usuarios u ON u.rol_id=r.id AND u.estado=1 GROUP BY r.id,r.nombre');
    $stmt->execute();
    foreach ($stmt->fetchAll() as $row) echo $row['nombre'] . ': ' . $row['cuentas'] . " cuentas habilitadas\n";
    echo "Conexión PDO y tablas disponibles. No se modificaron datos.\n";
} catch (Throwable $e) {
    fwrite(STDERR, "No se pudo comprobar MySQL. Configura backend/.env, activa MySQL en XAMPP y confirma que el esquema esté importado.\n");
    exit(1);
}

<?php
if (PHP_SAPI !== 'cli') exit;
require __DIR__.'/../bootstrap.php';
try {
    $db=App\Core\Database::getConnection();
    $exists=$db->query("SHOW COLUMNS FROM asignaciones_docentes LIKE 'finalizado_en'")->fetch();
    if (!$exists) {
        // Punto de restauración de la tabla afectada, fuera de las carpetas públicas.
        $directory=__DIR__.'/../../.temp/academic-migrations';
        if(!is_dir($directory)&&!mkdir($directory,0700,true))throw new RuntimeException('Backup unavailable');
        $backup=['database'=>$db->query('SELECT DATABASE()')->fetchColumn(),'ddl'=>$db->query('SHOW CREATE TABLE asignaciones_docentes')->fetch(), 'rows'=>$db->query('SELECT * FROM asignaciones_docentes ORDER BY id')->fetchAll()];
        if(file_put_contents($directory.'/before-'.date('Ymd-His').'-'.bin2hex(random_bytes(3)).'.json',json_encode($backup,JSON_PRETTY_PRINT))===false)throw new RuntimeException('Backup unavailable');
        $db->exec(file_get_contents(__DIR__.'/../../database/migrations/20261016_asignaciones_finalizacion.sql'));
    }
    echo $exists ? "Migración ya aplicada.\n" : "Migración aditiva aplicada; registros conservados.\n";
} catch (Throwable $e) { fwrite(STDERR,"No se pudo aplicar la migración. Revisa la conexión y los permisos.\n"); exit(1); }

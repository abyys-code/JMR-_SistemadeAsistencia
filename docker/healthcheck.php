<?php
try {
    require '/var/www/sigae/backend/bootstrap.php';
    foreach (['/var/www/sigae/backend/storage/sessions',sys_get_temp_dir()] as $path) {
        if (!is_writable($path)) throw new RuntimeException('storage');
    }
    $db = App\Core\Database::getConnection();
    foreach (['usuarios','roles','matriculas','tutorias','secciones_periodos','operaciones_qr'] as $table) {
        $db->query('SELECT 1 FROM `'.$table.'` LIMIT 1');
    }
    $cookieFile = sys_get_temp_dir().'/.health-cookie';
    $cookie = is_file($cookieFile) ? trim(file_get_contents($cookieFile)) : '';
    if (!preg_match('/^SIGAE_SESSION=[a-zA-Z0-9,-]+$/D', $cookie)) $cookie = '';
    $context = stream_context_create(['http'=>['timeout'=>3,'header'=>$cookie ? "Cookie: $cookie\r\n" : '']]);
    $body = file_get_contents('http://127.0.0.1:8080/api/health', false, $context);
    foreach ($http_response_header ?? [] as $header) {
        if (preg_match('/^Set-Cookie: (SIGAE_SESSION=[a-zA-Z0-9,-]+);/i', $header, $match)) {
            file_put_contents($cookieFile, $match[1], LOCK_EX);
        }
    }
    if (!json_decode($body, true)['success']) throw new RuntimeException('http');
} catch (Throwable $error) {
    fwrite(STDERR, "SIGAE readiness failed: check HTTP, schema and private storage.\n"); exit(1);
}

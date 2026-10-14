<?php
require_once __DIR__ . '/../bootstrap.php';
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
try {
    App\Core\Session::start();
    $router = new App\Core\Router();
    require __DIR__ . '/../routes/api.php';
    $router->dispatch();
} catch (App\Core\HttpException $e) {
    App\Core\Response::error($e->getMessage(), $e->status, $e->errors ?: null);
} catch (Throwable $e) {
    error_log('SIGAE API failure: ' . get_class($e));
    App\Core\Response::error('El servicio no está disponible. Revisa la configuración local de PHP y MySQL.', 503);
}

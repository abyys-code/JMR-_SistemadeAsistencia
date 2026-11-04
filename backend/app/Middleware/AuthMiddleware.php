<?php
namespace App\Middleware;
use App\Core\Response;
use App\Core\Session;
use App\Models\User;
class AuthMiddleware
{
    public static function handle(bool $station=false): array
    {
        if (empty($_SESSION['user_id'])) Response::error('Inicia sesión para continuar.', 401);
        if (empty($_SESSION['qr_locked']) && time() - ($_SESSION['authenticated_at'] ?? 0) > 28800) {
            Session::destroy(); Response::error('Tu sesión expiró. Inicia sesión nuevamente.', 401);
        }
        $user = (new User())->byId((int)$_SESSION['user_id']);
        if (!User::enabled($user)) {
            Session::destroy(); Response::error('La cuenta ya no tiene acceso al sistema.', 401);
        }
        if (empty($_SESSION['credential_version']) || !hash_equals($_SESSION['credential_version'],User::credentialVersion($user))) {
            Session::destroy(); Response::error('Las credenciales cambiaron. Inicia sesión nuevamente.',401);
        }
        $_SESSION['last_activity'] = time();
        if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD', 'OPTIONS'], true)) Session::checkCsrf();
        if(!empty($_SESSION['qr_locked'])&&!$station)Response::error('Confirma tu contraseña para volver al panel.',423);
        return User::publicData($user)+['qr_locked'=>!empty($_SESSION['qr_locked'])];
    }
}

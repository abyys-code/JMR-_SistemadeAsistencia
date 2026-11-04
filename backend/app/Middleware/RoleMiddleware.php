<?php
namespace App\Middleware;
use App\Core\Response;
class RoleMiddleware
{
    public static function handle(array $allowed,bool $station=false): array
    {
        $user = AuthMiddleware::handle($station);
        if (!in_array($user['rol'], $allowed, true)) Response::error('No tienes permiso para acceder a esta función.', 403);
        return $user;
    }
}

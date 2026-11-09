<?php
namespace App\Controllers;
use App\Core\Response;
use App\Core\Session;
use App\Core\LoginLimiter;
use App\Middleware\AuthMiddleware;
use App\Models\User;
class AuthController extends BaseController
{
    public function login(): void
    {
        Session::checkCsrf();
        $input = $this->getJsonInput();
        $username = $input['username'] ?? null; $password = $input['password'] ?? null;
        if (!is_string($username) || !is_string($password) || trim($username) === '' || $password === '' || strlen($username) > 50 || strlen($password) > 1024) Response::error('Introduce un usuario y contraseña válidos.', 422);
        LoginLimiter::attempt(trim($username));
        $user = (new User())->byUsername(trim($username));
        $valid = password_verify($password, $user['password_hash'] ?? '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi');
        if (!$valid || !User::enabled($user)) Response::error('Usuario o contraseña incorrectos, o cuenta no habilitada.', 401);
        if (!session_regenerate_id(true)) throw new \RuntimeException('Session regeneration failed');
        try{(new User())->recordLogin((int)$user['id']);}catch(\Throwable $error){Session::destroy();throw $error;}
        $_SESSION = ['user_id' => (int)$user['id'], 'last_activity' => time(), 'authenticated_at' => time(), 'credential_version'=>User::credentialVersion($user)];
        Response::success(['user' => User::publicData($user), 'csrfToken' => Session::token()]);
    }
    public function me(): void { Response::success(['user' => AuthMiddleware::handle(true), 'csrfToken' => Session::token()]); }
    public function station(bool $unlock=false):void
    {
        $actor=\App\Middleware\RoleMiddleware::handle(['AUXILIAR'],true);
        if($unlock){
            $input=$this->getJsonInput();$password=$input['password']??null;
            if(!is_string($password)||$password===''||strlen($password)>1024)Response::error('Introduce tu contraseña.',422);
            $user=(new User())->byId($actor['id']);LoginLimiter::attempt('qr-unlock:'.$actor['id']);
            if(!password_verify($password,$user['password_hash']))Response::error('La contraseña no es correcta.',422);
            if(!session_regenerate_id(true))throw new \RuntimeException('Session regeneration failed');
            $_SESSION['qr_locked']=false;$_SESSION['authenticated_at']=time();
        }else $_SESSION['qr_locked']=true;
        Response::success(['user'=>AuthMiddleware::handle(true),'csrfToken'=>Session::token()]);
    }
    public function logout(): void
    {
        AuthMiddleware::handle(true); Session::destroy(); Response::success([], 'Sesión cerrada');
    }
}

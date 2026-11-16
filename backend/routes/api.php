<?php
use App\Core\Response;
use App\Core\Session;
use App\Controllers\AuthController;
use App\Controllers\DashboardController;
use App\Controllers\StudentController;
use App\Controllers\UserController;
use App\Controllers\AcademicController;
use App\Controllers\AttendanceController;
use App\Controllers\QrController;
use App\Controllers\ReportController;
use App\Middleware\RoleMiddleware;
$router->get('/api/health', function () { Response::success(['system' => 'SIGAE', 'status' => 'online']); });
$router->get('/api/reportes/catalogos', function () { (new ReportController())->read('catalog'); });
$router->get('/api/reportes', function () { (new ReportController())->read(); });
$router->get('/api/reportes/pdf', function () { (new ReportController())->read('pdf'); });
$router->get('/api/reportes/excel', function () { (new ReportController())->read('excel'); });
$router->get('/health', function () { Response::success(['system' => 'SIGAE', 'status' => 'online']); });
$router->get('/api/auth/csrf', function () { Response::success(['csrfToken' => Session::token()]); });
$router->post('/api/auth/login', function () { (new AuthController())->login(); });
$router->get('/api/auth/me', function () { (new AuthController())->me(); });
$router->post('/api/auth/qr-station', function () { (new AuthController())->station(); });
$router->post('/api/auth/qr-unlock', function () { (new AuthController())->station(true); });
$router->get('/api/asistencias/catalogos', function () { (new AttendanceController())->read(true); });
$router->get('/api/asistencias', function () { (new AttendanceController())->read(); });
$router->post('/api/asistencias', function () { (new AttendanceController())->save(); });
$router->get('/api/estudiantes/qr', function () { (new QrController())->student(); });
foreach(['generar','desactivar'] as $action)$router->post('/api/estudiantes/qr/'.$action,function()use($action){(new QrController())->student(true,$action);});
$router->get('/api/control-qr', function () { (new QrController())->entry(); });
$router->post('/api/control-qr', function () { (new QrController())->entry(true); });
$router->post('/api/auth/logout', function () { (new AuthController())->logout(); });
$router->get('/api/usuarios/roles', function () { (new UserController())->read('roles'); });
$router->get('/api/academico/catalogos', function () { (new AcademicController())->read('niveles','catalog'); });
$router->post('/api/academico/calendario_escolar/generar', function () { (new AcademicController())->write('calendario_escolar','generate'); });
$router->post('/api/academico/secciones/configurar', function () { (new AcademicController())->write('secciones','configure'); });
foreach (['secciones','anios_escolares','calendario_escolar','configuracion_horarios'] as $resource) {
    $path='/api/academico/'.$resource;
    $router->get($path, function () use($resource) { (new AcademicController())->read($resource); });
    $router->get($path.'/detalle', function () use($resource) { (new AcademicController())->read($resource,'detail'); });
    $router->post($path, function () use($resource) { (new AcademicController())->write($resource,'create'); });
    $router->put($path, function () use($resource) { (new AcademicController())->write($resource,'update'); });
}
$router->get('/api/academico/jornada', function () { (new AcademicController())->read('calendario_escolar','rules'); });
$router->get('/api/usuarios/persona', function () { (new UserController())->read('person'); });
$router->get('/api/usuarios/recuperacion', function () { (new UserController())->read('recover'); });
$router->post('/api/usuarios/reactivar', function () { (new UserController())->write('reactivate'); });
$router->post('/api/usuarios/activar', function () { (new UserController())->write('activate'); });
foreach (['usuarios'=>false,'docentes'=>true] as $resource=>$teachers) {
    $router->get('/api/'.$resource.'/pdf', function () use($teachers) { (new UserController())->pdf($teachers); });
    $router->get('/api/'.$resource, function () use($teachers) { (new UserController())->read('list',$teachers); });
    $router->get('/api/'.$resource.'/detalle', function () use($teachers) { (new UserController())->read('detail',$teachers); });
    $router->post('/api/'.$resource, function () use($teachers) { (new UserController())->write('create',$teachers); });
    $router->put('/api/'.$resource, function () use($teachers) { (new UserController())->write('update',$teachers); });
    $router->post('/api/'.$resource.'/eliminar', function () use($teachers) { (new UserController())->write('archive',$teachers); });
    $router->post('/api/'.$resource.'/estado', function () use($teachers) { (new UserController())->write('state',$teachers); });
}
$router->get('/api/estudiantes/catalogos', function () { (new StudentController())->read('catalog'); });
$router->get('/api/estudiantes/detalle', function () { (new StudentController())->read('detail'); });
$router->get('/api/estudiantes/pdf', function () { (new StudentController())->pdf(); });
$router->get('/api/estudiantes', function () { (new StudentController())->read('list'); });
$router->post('/api/estudiantes/importar', function () { (new StudentController())->import(); });
$router->get('/api/apoderados/buscar', function () { (new StudentController())->guardian(); });
$router->post('/api/estudiantes', function () { (new StudentController())->write('create'); });
$router->put('/api/estudiantes', function () { (new StudentController())->write('update'); });
$router->post('/api/estudiantes/desactivar', function () { (new StudentController())->write('deactivate'); });
foreach (['administrador' => 'ADMINISTRADOR', 'auxiliar' => 'AUXILIAR', 'docente' => 'DOCENTE'] as $path => $role) {
    $router->get('/api/dashboard/' . $path, function () use ($role) {
        (new DashboardController())->show(RoleMiddleware::handle([$role]));
    });
}

$router->post('/api/estudiantes/eliminar', function () { (new StudentController())->write('archive'); });

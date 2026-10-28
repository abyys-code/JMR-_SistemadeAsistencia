<?php
namespace App\Controllers;
use App\Core\Response;
use App\Middleware\RoleMiddleware;
use App\Models\Attendance;
class AttendanceController extends BaseController
{
    public function read(bool $catalog=false):void
    {
        $user=RoleMiddleware::handle(['ADMINISTRADOR','AUXILIAR','DOCENTE']);$model=new Attendance();
        Response::success($catalog?$model->catalog($user['id']):$model->listing($_GET,$user['id']));
    }
    public function save():void
    {
        $user=RoleMiddleware::handle(['AUXILIAR','DOCENTE']);$result=(new Attendance())->save($this->getJsonInput(),$user['id']);Response::success($result,'Asistencia guardada correctamente.');
    }
}

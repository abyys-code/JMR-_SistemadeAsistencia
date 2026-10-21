<?php
namespace App\Controllers;
use App\Core\Response;
use App\Middleware\RoleMiddleware;
use App\Models\StudentQr;
use App\Models\Attendance;
use App\Services\StudentInput;
class QrController extends BaseController
{
    public function student(bool $write=false,string $action=''):void
    {
        $user=RoleMiddleware::handle($write?['ADMINISTRADOR']:['ADMINISTRADOR','AUXILIAR']);$id=StudentInput::id($_GET['id']??null,'estudiante');$model=new StudentQr();
        Response::success($write?$model->manage($id,$action,$this->getJsonInput(),$user['id']):$model->detail($id));
    }
    public function entry(bool $write=false):void
    {
        $user=RoleMiddleware::handle(['ADMINISTRADOR','AUXILIAR']);$model=new Attendance();
        if($write){$input=$this->getJsonInput();$result=$model->scanQr($input['token']??null,$user['id']);Response::success($result,$result['duplicado']?'El estudiante ya tiene asistencia registrada.':'Ingreso registrado.');}
        Response::success($model->qrStatus($user['id']));
    }
}

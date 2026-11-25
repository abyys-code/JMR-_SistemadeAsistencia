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
        if($user['rol']==='AUXILIAR')\App\Services\AuxiliaryScope::student(\App\Core\Database::getConnection(),$id,$_GET['anio_escolar_id']??null);
        Response::success($write?$model->manage($id,$action,$this->getJsonInput(),$user['id']):$model->detail($id));
    }
    public function entry(bool $write=false):void
    {
        $user=RoleMiddleware::handle(['AUXILIAR'],true);$model=new Attendance();
        if($write){$input=$this->getJsonInput();if(isset($input['estudiante_id'])&&isset($input['token']))throw new \App\Core\HttpException('Selecciona un único método de ingreso.');$result=isset($input['estudiante_id'])?$model->manualEntry($input['estudiante_id'],$user['id']):$model->scanQr($input['token']??null,$user['id'],$input,(float)($_SERVER['REQUEST_TIME_FLOAT']??microtime(true)));Response::success($result,$result['duplicado']?'El estudiante ya tiene asistencia registrada.':'Ingreso registrado.');}
        if(isset($_GET['q']))Response::success($model->searchEntry($_GET,$user['id']));
        if(isset($_GET['estadisticas']))Response::success($model->qrStatistics($user['id']));
        Response::success($model->qrStatus($user['id']));
    }
}

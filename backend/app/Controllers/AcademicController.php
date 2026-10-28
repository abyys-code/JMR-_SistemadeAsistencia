<?php
namespace App\Controllers;
use App\Core\Response;
use App\Middleware\RoleMiddleware;
use App\Models\Academic;
use App\Services\StudentInput;
class AcademicController extends BaseController
{
    public function read(string $resource,string $action='list'): void
    {
        RoleMiddleware::handle(['ADMINISTRADOR']);$model=new Academic();
        if($action==='catalog')Response::success($model->catalog());
        if($action==='rules')Response::success($model->dayRules(StudentInput::text($_GET,'fecha',10),StudentInput::id($_GET['nivel_id']??null,'nivel')));
        if($action==='detail')Response::success($model->detail($resource,StudentInput::id($_GET['id']??null,'registro')));
        Response::success($model->listing($resource,$_GET));
    }
    public function write(string $resource,string $action): void
    {
        $actor=RoleMiddleware::handle(['ADMINISTRADOR']);$in=$this->getJsonInput();$model=new Academic();
        if($action==='generate')Response::success($model->generateCalendar($in,$actor['id']),'Generación del calendario completada.');
        if($action==='configure')Response::success($model->configureSections($in,$actor['id']),'Configuración guardada correctamente.');
        $id=$action==='create'?null:StudentInput::id($_GET['id']??null,'registro');
        $data=$action==='finish'?$model->finish($id,$in,$actor['id']):$model->save($resource,$in,$actor['id'],$id);
        Response::success($data,'Cambios guardados correctamente.',$action==='create'?201:200);
    }
}

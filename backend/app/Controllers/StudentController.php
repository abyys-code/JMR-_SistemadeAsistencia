<?php
namespace App\Controllers;
use App\Core\Response;
use App\Models\Student;
use App\Services\StudentInput;
use App\Middleware\RoleMiddleware;

class StudentController extends BaseController
{
    public function import():void
    {
        RoleMiddleware::handle(['ADMINISTRADOR']);
        $file=$_FILES['archivo']??null;
        if(!$file || $file['error']!==UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name']) || $file['size']>5000000 || strtolower(pathinfo($file['name'],PATHINFO_EXTENSION))!=='xlsx')throw new \App\Core\HttpException('Selecciona un archivo .xlsx de hasta 5 MB.');
        $enrollment=null;
        if(!empty($_POST['anio_escolar_id'])){
            $enrollment=['anio_escolar_id'=>StudentInput::id($_POST['anio_escolar_id'],'año escolar')];
            foreach(['nivel_id','grado_id','seccion_id'] as $key)if(!empty($_POST[$key]))$enrollment[$key]=StudentInput::id($_POST[$key],$key);
        }
        Response::success((new \App\Services\StudentImport())->run($file['tmp_name'],new Student(),$enrollment),'Importación procesada.');
    }
    public function read(string $action): void
    {
        RoleMiddleware::handle(['ADMINISTRADOR','AUXILIAR']);
        $model=new Student();
        if ($action==='catalog') Response::success($model->catalog());
        if ($action==='detail') Response::success($model->detail(StudentInput::id($_GET['id'] ?? null,'estudiante')));
        Response::success($model->listing($_GET));
    }
    public function guardian(): void
    {
        RoleMiddleware::handle(['ADMINISTRADOR']);
        $type=StudentInput::text($_GET,'tipo_documento',20); $number=StudentInput::text($_GET,'numero_documento',20);
        Response::success(['persona'=>(new Student())->guardian($type,$number)]);
    }
    public function write(string $action): void
    {
        $actor=RoleMiddleware::handle(['ADMINISTRADOR']);
        $input=$this->getJsonInput(); $model=new Student();
        if ($action==='create') Response::success($model->create($input),'Estudiante, apoderado y matrícula registrados.',201);
        $id=StudentInput::id($_GET['id'] ?? null,'estudiante');
        if ($action==='archive') Response::success($model->archive($id,StudentInput::text($input,'revision',64),$actor['id']),'Estudiante eliminado de la gestión operativa.');
        if ($action==='update') Response::success($model->update($id,$input),'Datos y relación de apoderado actualizados.');
        Response::success($model->deactivate($id,StudentInput::text($input,'revision',64)),'Estudiante desactivado. Su historial se conserva.');
    }
}

<?php
namespace App\Controllers;
use App\Core\Response;
use App\Models\Student;
use App\Services\StudentInput;
use App\Middleware\RoleMiddleware;

class StudentController extends BaseController
{
    public function pdf():void
    {
        RoleMiddleware::handle(['ADMINISTRADOR']);
        $data=(new Student())->sheet(StudentInput::id($_GET['id']??null,'estudiante'));
        $bytes=\App\Services\DirectoryPdf::student($data);
        header('Content-Type: application/pdf');header('Content-Disposition: attachment; filename="ficha-estudiante-'.(int)$data['estudiante']['id'].'.pdf"');header('Content-Length: '.strlen($bytes));echo $bytes;exit;
    }
    public function import():void
    {
        $actor=RoleMiddleware::handle(['ADMINISTRADOR']);
        $file=$_FILES['archivo']??null;
        if(!$file || $file['error']!==UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name']) || $file['size']>5000000 || strtolower(pathinfo($file['name'],PATHINFO_EXTENSION))!=='xlsx')throw new \App\Core\HttpException('Selecciona un archivo .xlsx de hasta 5 MB.');
        $enrollment=['anio_escolar_id'=>StudentInput::id($_POST['anio_escolar_id']??null,'año escolar')];
        $mode=$_POST['modo']??'validar';if(!in_array($mode,['validar','confirmar'],true))throw new \App\Core\HttpException('Modo de importación inválido.');
        $hash=hash_file('sha256',$file['tmp_name']);$receipt=$_SESSION['student_import_preview']??null;
        if($mode==='confirmar'){
            if(!$receipt||($receipt['actor']??null)!==$actor['id']||$receipt['expires']<time()||!is_string($_POST['validacion']??null)||!hash_equals($receipt['token'],$_POST['validacion'])||!hash_equals($receipt['file'],$hash)||(int)$receipt['year']!==$enrollment['anio_escolar_id'])throw new \App\Core\HttpException('La validación falta, expiró o el archivo cambió. Vuelve a validar.',409);
        }else unset($_SESSION['student_import_preview']);
        $data=(new \App\Services\StudentImport())->run($file['tmp_name'],new Student(),$enrollment,$mode==='validar',$mode==='confirmar'?$receipt['revision']:null);
        if($mode==='confirmar'&&$data['errores'])throw new \App\Core\HttpException('La validación cambió. Vuelve a validar el archivo.',409);
        if($mode==='validar'&&!$data['errores']){
            $token=bin2hex(random_bytes(32));$_SESSION['student_import_preview']=['actor'=>$actor['id'],'token'=>$token,'file'=>$hash,'year'=>$enrollment['anio_escolar_id'],'revision'=>$data['revision'],'expires'=>time()+900];$data['validacion']=$token;
        }
        if($mode==='confirmar')unset($_SESSION['student_import_preview']);
        Response::success($data,'Importación procesada.');
    }
    public function read(string $action): void
    {
        $actor=RoleMiddleware::handle(['ADMINISTRADOR','AUXILIAR','DOCENTE']);
        if($actor['rol']==='DOCENTE'){if($action!=='detail')throw new \App\Core\HttpException('Solo consulta individual autorizada.',403);Response::success((new Student())->teacherDetail(StudentInput::id($_GET['id']??null,'estudiante'),$actor['id']));}
        $model=new Student();
        if ($action==='catalog') Response::success($actor['rol']==='AUXILIAR'?$model->auxCatalog($model->catalog()):$model->catalog());
        if ($action==='detail'){ $id=StudentInput::id($_GET['id'] ?? null,'estudiante');if($actor['rol']==='AUXILIAR')\App\Services\AuxiliaryScope::student(\App\Core\Database::getConnection(),$id,$_GET['anio_escolar_id']??null);Response::success($model->detail($id));}
        Response::success($model->listing($_GET,$actor['rol']==='AUXILIAR'));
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

<?php
namespace App\Controllers;
use App\Core\HttpException;
use App\Core\Response;
use App\Middleware\RoleMiddleware;
use App\Models\AttendanceReport;
use App\Services\ReportWorkbook;

class ReportController extends BaseController
{
    public function read(string $mode='list'):void
    {
        $actor=RoleMiddleware::handle(['ADMINISTRADOR','AUXILIAR','DOCENTE']);$model=new AttendanceReport();
        if($mode==='catalog')Response::success($model->catalog($actor));
        $view=$_GET['formato']??($actor['rol']==='ADMINISTRADOR'?'general':'detallado');
        if(!is_string($view)||!in_array($view,['general','detallado'],true))throw new HttpException('Selecciona un formato de reporte válido.',422);
        if(in_array($actor['rol'],['AUXILIAR','DOCENTE'],true)&&$view!=='detallado')throw new HttpException('Este perfil utiliza el informe detallado.',403);
        $report=$model->listing($_GET,$view,$actor);
        if(in_array($mode,['excel','pdf'],true)){
            if(!is_string($_GET['revision']??null)||!hash_equals($report['revision'],$_GET['revision']))throw new HttpException('Los datos cambiaron. Vuelve a consultar antes de descargar el reporte.',409);
            if(!$report['items'])throw new HttpException('No hay registros para exportar.',422);
            if($mode==='pdf'){$bytes=(new \App\Services\ReportPdf())->build($report);header('Content-Type: application/pdf');header('Content-Disposition: attachment; filename="asistencia-'.$report['filtros']['fecha_inicio'].'-'.$report['filtros']['fecha_fin'].'.pdf"');header('Content-Length: '.strlen($bytes));echo $bytes;exit;}
            $bytes=(new ReportWorkbook())->build($report);
            header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            header('Content-Disposition: attachment; filename="asistencia-'.$report['filtros']['fecha_inicio'].'-'.$report['filtros']['fecha_fin'].'.xlsx"');
            header('Content-Length: '.strlen($bytes));header('Cache-Control: no-store');echo $bytes;exit;
        }
        Response::success($report);
    }
}

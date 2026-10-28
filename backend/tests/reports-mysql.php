<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
use App\Models\AttendanceReport;
use App\Core\HttpException;
$f=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$f['database']??''))exit(1);
putenv('DB_NAME='.$f['database']);$db=App\Core\Database::getConnection();$model=new AttendanceReport($db);
function check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException($label);echo "PASS: $label\n";}
function rejects(callable $fn,string $label):void{try{$fn();}catch(HttpException $e){check($e->status===422,$label);return;}throw new RuntimeException($label);}
$ctx=$f['attendance']['context'];$date=$ctx['fecha'];$base=['anio_escolar_id'=>$ctx['anio_escolar_id'],'fecha_inicio'=>$date,'fecha_fin'=>$date,'tipo'=>'diario'];
$daily=$model->listing($base);$count=(int)$db->query("SELECT COUNT(*) FROM asistencias a JOIN calendario_escolar c ON c.id=a.calendario_escolar_id JOIN matriculas m ON m.id=a.matricula_id WHERE c.fecha='$date' AND c.anio_escolar_id=m.anio_escolar_id")->fetchColumn();
check($daily['resumen']['registros']===$count,'Diario coincide con conteo SQL independiente');
check(array_sum($daily['resumen']['estados'])===$count,'Los cuatro estados concilian con registros');
check(count(array_unique(array_column($daily['items'],'id')))===$count,'No se multiplican filas por justificaciones');
foreach(['primary','secondary']as$key){$section=$f['attendance'][$key]['section'];$filtered=$model->listing([...$base,'seccion_id'=>$section]);check(count($filtered['items'])>0&&count(array_unique(array_column($filtered['items'],'seccion_id')))===1,'Filtro real de sección '.$key);}
foreach(AttendanceReport::STATES as$state){$r=$model->listing([...$base,'estado'=>$state]);check(count(array_filter($r['items'],fn($i)=>$i['estado']!==$state))===0,'Filtro estado '.$state);}
$range=[...$base,'tipo'=>'rango','fecha_inicio'=>$f['attendance']['virtual']];$r=$model->listing($range);check($r['resumen']['registros']>$daily['resumen']['registros'],'Rango incluye asistencia virtual');
check($r['resumen']['estudiantes']<$r['resumen']['registros'],'Estudiantes únicos se distinguen de registros');
$student=$f['attendance']['secondaryStudent']['id'];$single=$model->listing([...$range,'estudiante_id'=>$student]);check(count($single['items'])===2&&$single['resumen']['estudiantes']===1,'Historial individual respeta matrícula y periodo');
$off=$model->listing([...$base,'fecha_inicio'=>$f['attendance']['off'],'fecha_fin'=>$f['attendance']['off']]);check($off['items']===[],'Sin clases no fabrica registros ni faltas');
$empty=$model->listing([...$base,'fecha_inicio'=>$f['attendance']['future'],'fecha_fin'=>$f['attendance']['future']]);check($empty['items']===[],'Sin registro permanece vacío');
rejects(fn()=>$model->listing([...$base,'fecha_inicio'=>'2026-02-30']),'Fecha inexistente rechazada');
rejects(fn()=>$model->listing([...$range,'fecha_inicio'=>$date,'fecha_fin'=>$f['attendance']['virtual']]),'Rango invertido rechazado');
rejects(fn()=>$model->listing([...$base,'nivel_id'=>$f['attendance']['primary']['level'],'grado_id'=>$f['attendance']['secondary']['grade']]),'Grado de otro nivel rechazado');
rejects(fn()=>$model->listing([...$base,'grado_id'=>$f['attendance']['primary']['grade'],'seccion_id'=>$f['attendance']['secondary']['section']]),'Sección de otro grado rechazada');
check($model->listing([...$range,'tipo'=>'bimestral'])['items']===$r['items'],'Bimestre utiliza fechas explícitas sin inventar periodos');
check($model->listing([...$range,'tipo'=>'mensual'])['items']===$r['items'],'Mensual del mismo mes concilia');
check($model->listing($base)['revision']===$daily['revision'],'Versión estable sin cambios');
$db->beginTransaction();try{$id=$daily['items'][0]['id'];$db->prepare('UPDATE asistencias SET estado=? WHERE id=?')->execute(['PUNTUAL',$id]);$changed=$model->listing($base);check($changed['revision']!==$daily['revision'],'Cambios de datos invalidan la exportación anterior');check(in_array('PRESENTE',array_column($changed['items'],'estado'),true),'Estado histórico normalizado sin escritura institucional');}finally{$db->rollBack();}
$bytes=(new App\Services\ReportWorkbook())->build($r);check(substr($bytes,0,4)==="PK\x03\x04",'Exportación es paquete XLSX real');
$output=__DIR__.'/../../.temp/report-tests';
if(!is_dir($output) && !mkdir($output,0700,true)) throw new RuntimeException('No se pudo crear la carpeta de reportes de prueba.');
check(file_put_contents($output.'/report.xlsx',$bytes)===strlen($bytes),'XLSX guardado para inspección');
check(file_put_contents($output.'/report.json',json_encode($r))!==false,'Datos del reporte guardados para inspección');

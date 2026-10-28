<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
use App\Models\Academic;
use App\Core\HttpException;

$fixture=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database']??''))exit(1);
putenv('DB_NAME='.$fixture['database']);
$db=App\Core\Database::getConnection();
if($db->query('SELECT DATABASE()')->fetchColumn()!==$fixture['database'])exit(1);
$model=new Academic($db);$admin=$fixture['accounts']['ADMINISTRADOR']['id'];
if(($argv[1]??'')==='worker') {
    $input=json_decode(stream_get_contents(STDIN),true);
    echo json_encode($model->generateCalendar($input,$admin));exit;
}
function check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException($label);echo "PASS: $label\n";}
function rejects(callable $fn,int $status,string $label):void{
    try{$fn();}catch(HttpException $e){check($e->status===$status,$label);return;}throw new RuntimeException($label);
}
$year=$model->save('anios_escolares',['anio'=>2040,'fecha_inicio'=>'2040-01-01','fecha_fin'=>'2040-12-31','estado'=>1],$admin);
$range=['anio_escolar_id'=>$year['id'],'fecha_inicio'=>'2040-02-26','fecha_fin'=>'2040-03-03'];
$result=$model->generateCalendar($range,$admin);
check($result['creados']===7 && $result['conservados']===0,'Rango inclusivo de siete días, incluido el 29 de febrero');
$items=$model->listing('calendario_escolar',['anio_escolar_id'=>$year['id']])['items'];
foreach($items as $row){$weekday=(int)(new DateTimeImmutable($row['fecha']))->format('N');check($row['modalidad']===($weekday<=5?'PRESENCIAL':'SIN_CLASES'),'Modalidad predeterminada correcta: '.$row['fecha']);}
foreach(['VIRTUAL'=>'Clase virtual','SIN_CLASES'=>'Feriado o suspensión','PRESENCIAL'=>'Jornada recuperada'] as $mode=>$description){
    $row=array_shift($items);
    $model->save('calendario_escolar',array_merge($row,['modalidad'=>$mode,'descripcion'=>$description]),$admin,$row['id']);
}
$before=$model->listing('calendario_escolar',['anio_escolar_id'=>$year['id']]);
$result=$model->generateCalendar($range,$admin);
check($result['creados']===0 && $result['conservados']===7,'Repetir generación no duplica fechas');
check($before===$model->listing('calendario_escolar',['anio_escolar_id'=>$year['id']]),'Generación conserva íntegros IDs, modalidades, motivos y revisiones editados');
$result=$model->generateCalendar(['anio_escolar_id'=>$year['id']],$admin);
check($result['creados']===359 && $result['conservados']===7,'Periodo completo usa las fechas del año escolar y completa 366 días');
check($model->generateCalendar(['anio_escolar_id'=>$year['id']],$admin)['creados']===0,'Periodo completo repetido es idempotente');
rejects(fn()=>$model->generateCalendar(array_replace($range,['fecha_inicio'=>'2040-03-04']),$admin),422,'Rango invertido rechazado');
rejects(fn()=>$model->generateCalendar(array_replace($range,['fecha_inicio'=>'2040-02-30']),$admin),422,'Fecha imposible rechazada');
rejects(fn()=>$model->generateCalendar(array_replace($range,['fecha_inicio'=>'2039-12-31']),$admin),422,'Rango fuera del periodo rechazado');
rejects(fn()=>$model->generateCalendar([], $admin),422,'Año obligatorio');
rejects(fn()=>$model->generateCalendar($range,$fixture['accounts']['AUXILIAR']['id']),403,'Auxiliar sin permiso para generar');
rejects(fn()=>$model->generateCalendar($range,$fixture['accounts']['DOCENTE']['id']),403,'Docente sin permiso para generar');
$closed=$model->save('anios_escolares',['anio'=>2041,'fecha_inicio'=>'2040-12-31','fecha_fin'=>'2041-12-31','estado'=>0],$admin);
rejects(fn()=>$model->generateCalendar(['anio_escolar_id'=>$closed['id']],$admin),409,'Año inactivo rechazado');
$closed=$model->save('anios_escolares',array_merge($closed,['estado'=>1]),$admin,$closed['id']);
rejects(fn()=>$model->generateCalendar(['anio_escolar_id'=>$closed['id']],$admin),409,'Fecha de otro año produce conflicto');
check($model->listing('calendario_escolar',['anio_escolar_id'=>$closed['id']])['items']===[],'Conflicto no deja escrituras parciales');
$raceYear=$model->save('anios_escolares',['anio'=>2042,'fecha_inicio'=>'2042-01-01','fecha_fin'=>'2042-01-07','estado'=>1],$admin);
$workers=[];
for($i=0;$i<2;$i++){
    $process=proc_open([PHP_BINARY,__FILE__,'worker'],[['pipe','r'],['pipe','w'],['pipe','w']],$pipes);
    if(!is_resource($process))throw new RuntimeException('Worker unavailable');
    fwrite($pipes[0],json_encode(['anio_escolar_id'=>$raceYear['id']]));fclose($pipes[0]);$workers[]=[$process,$pipes];
}
$counts=[];
foreach($workers as [$process,$pipes]){
    $result=json_decode(stream_get_contents($pipes[1]),true);fclose($pipes[1]);
    $errors=stream_get_contents($pipes[2]);fclose($pipes[2]);$code=proc_close($process);
    if($code!==0 || !isset($result['creados']))throw new RuntimeException('Concurrent generation failed: '.$errors);
    $counts[]=$result['creados'];
}
sort($counts);check($counts===[0,7],'Generaciones simultáneas crean una única serie de fechas');
check(count($model->listing('calendario_escolar',['anio_escolar_id'=>$raceYear['id']])['items'])===7,'Persistencia sin duplicados después de concurrencia');

<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
$fixture=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database']??''))exit(1);
putenv('DB_NAME='.$fixture['database']);
if(($argv[1]??'')==='worker'){
    $input=json_decode(stream_get_contents(STDIN),true);
    try{(new App\Models\Academic())->save($input['resource'],$input['data'],$fixture['accounts']['ADMINISTRADOR']['id']);echo '201';}
    catch(App\Core\HttpException $e){echo $e->status;}catch(Throwable $e){echo '500';}exit;
}
function race(string $resource,array $data):void{
    $workers=[];for($i=0;$i<2;$i++){$p=proc_open([PHP_BINARY,__FILE__,'worker'],[['pipe','r'],['pipe','w'],['pipe','w']],$pipes);if(!is_resource($p))throw new RuntimeException('Worker unavailable');fwrite($pipes[0],json_encode(compact('resource','data')));fclose($pipes[0]);$workers[]=[$p,$pipes];}
    $codes=[];foreach($workers as [$p,$pipes]){$codes[]=(int)stream_get_contents($pipes[1]);fclose($pipes[1]);stream_get_contents($pipes[2]);fclose($pipes[2]);proc_close($p);}sort($codes);if($codes!==[201,409])throw new RuntimeException('Concurrent writes: '.json_encode($codes));echo "PASS: $resource concurrente produce 201/409.\n";
}
$year=$fixture['catalog']['year'];$level=$fixture['academic']['level'];$date=date('Y').'-08-19';
race('calendario_escolar',['anio_escolar_id'=>$year,'fecha'=>$date,'modalidad'=>'VIRTUAL']);
race('configuracion_horarios',['anio_escolar_id'=>$year,'nivel_id'=>$level,'fecha_inicio'=>$date,'fecha_fin'=>$date,'hora_entrada'=>'06:30','hora_limite_tolerancia'=>'07:00','hora_cierre_asistencia'=>'10:00']);
$model=new App\Models\Academic();$course=$model->save('cursos',['nombre'=>'Concurrencia '.bin2hex(random_bytes(3)),'nivel_id'=>$level],$fixture['accounts']['ADMINISTRADOR']['id']);
race('asignaciones_docentes',['usuario_id'=>$fixture['accounts']['DOCENTE']['id'],'curso_id'=>$course['id'],'seccion_id'=>$fixture['academic']['section'],'anio_escolar_id'=>$year]);

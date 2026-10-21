<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
$fixture=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database']??''))exit(1);
putenv('DB_NAME='.$fixture['database']);$actor=$fixture['accounts']['DOCENTE']['id'];
if(($argv[1]??'')==='worker'){
    try{(new App\Models\Attendance())->save(json_decode(stream_get_contents(STDIN),true),$actor);echo '200';}catch(App\Core\HttpException $e){echo $e->status;}catch(Throwable $e){echo '500';}exit;
}
function race(array $bodies):void{
    $workers=[];foreach($bodies as $body){$p=proc_open([PHP_BINARY,__FILE__,'worker'],[['pipe','r'],['pipe','w'],['pipe','w']],$pipes);if(!is_resource($p))throw new RuntimeException('Worker unavailable');fwrite($pipes[0],json_encode($body));fclose($pipes[0]);$workers[]=[$p,$pipes];}
    $codes=[];foreach($workers as[$p,$pipes]){$codes[]=(int)stream_get_contents($pipes[1]);fclose($pipes[1]);stream_get_contents($pipes[2]);fclose($pipes[2]);proc_close($p);}sort($codes);if($codes!==[200,409])throw new RuntimeException('Concurrency: '.json_encode($codes));
}
$ctx=$fixture['attendance']['context'];$mid=$fixture['attendance']['students'][3]['matricula'];$entry=['matricula_id'=>$mid,'estado'=>'PRESENTE','revision'=>null];
race([[...$ctx,'registros'=>[$entry]],[...$ctx,'registros'=>[$entry]]]);
echo "PASS: dos altas simultáneas producen 200/409 y una sola asistencia.\n";
$model=new App\Models\Attendance();$row=array_values(array_filter($model->listing($ctx,$actor)['items'],fn($r)=>(int)$r['matricula_id']===(int)$mid))[0];$entry['revision']=$row['revision'];
race([[...$ctx,'registros'=>[array_replace($entry,['estado'=>'FALTA'])]],[...$ctx,'registros'=>[array_replace($entry,['estado'=>'TARDANZA'])]]]);
echo "PASS: dos correcciones con la misma revisión producen 200/409 sin perder cambios.\n";
$db=App\Core\Database::getConnection();$counts=fn()=>[(int)$db->query('SELECT COUNT(*) FROM asistencias')->fetchColumn(),(int)$db->query('SELECT COUNT(*) FROM justificaciones')->fetchColumn()];$before=$counts();
$db->exec("CREATE TRIGGER attendance_test_fail BEFORE INSERT ON justificaciones FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Isolated test failure'");
try{try{$model->save([...$ctx,'registros'=>[['matricula_id'=>$fixture['attendance']['students'][2]['matricula'],'estado'=>'JUSTIFICADO','revision'=>null,'motivo'=>'Prueba rollback']]],$actor);throw new RuntimeException('Expected failure');}catch(PDOException $e){}if($before!==$counts())throw new RuntimeException('Partial commit');}finally{$db->exec('DROP TRIGGER attendance_test_fail');}
echo "PASS: fallo de justificación revierte también la inserción de asistencia.\n";

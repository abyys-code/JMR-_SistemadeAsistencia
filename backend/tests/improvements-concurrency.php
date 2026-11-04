<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
$fixture=json_decode(file_get_contents(__DIR__.'/../../.temp/system-updates.json'),true);
if(!preg_match('/^sigae_test_updates_[a-z0-9_]+$/',$fixture['database']??''))throw new RuntimeException('Isolated database required');
putenv('DB_NAME='.$fixture['database']);putenv('QR_TOKEN_KEY='.$fixture['qr_key']);
if(($argv[1]??'')==='worker'){
    $input=json_decode(stream_get_contents(STDIN),true);
    while(microtime(true)<$input['start'])usleep(1000);
    try{$result=(new App\Models\Attendance())->scanQr($input['token'],$fixture['accounts']['AUXILIAR']['id'],$input['operation']);echo json_encode(['status'=>200,'result'=>$result]);}
    catch(App\Core\HttpException $e){echo json_encode(['status'=>$e->status,'message'=>$e->getMessage()]);}exit;
}
$db=App\Core\Database::getConnection();
function tokenFor(PDO $db,array $fixture):string{
    $document='RACE-'.bin2hex(random_bytes(4));
    $s=$db->prepare("INSERT INTO personas(nombres,apellidos,tipo_documento,numero_documento) VALUES ('Concurrente','Aislado','PRUEBA',?)");$s->execute([$document]);$person=$db->lastInsertId();
    $s=$db->prepare('INSERT INTO estudiantes(persona_id,codigo_estudiante) VALUES (?,?)');$s->execute([$person,$document]);$student=(int)$db->lastInsertId();
    $s=$db->prepare("INSERT INTO matriculas(estudiante_id,seccion_id,anio_escolar_id) SELECT ?,s.id,? FROM secciones s JOIN grados g ON g.id=s.grado_id JOIN niveles n ON n.id=g.nivel_id JOIN secciones_periodos sp ON sp.seccion_id=s.id AND sp.anio_escolar_id=? AND sp.estado=1 WHERE n.nombre='Secundaria' LIMIT 1");$s->execute([$student,$fixture['year'],$fixture['year']]);
    $qr=new App\Models\StudentQr();$data=$qr->detail($student);return $qr->manage($student,'generar',['revision'=>$data['revision']],$fixture['accounts']['ADMINISTRADOR']['id'])['token'];
}
function operation():array{return ['operacion_id'=>sprintf('%s-%s-4%s-8%s-%s',bin2hex(random_bytes(4)),bin2hex(random_bytes(2)),substr(bin2hex(random_bytes(2)),0,3),substr(bin2hex(random_bytes(2)),0,3),bin2hex(random_bytes(6))),'capturado_en'=>(new DateTimeImmutable('now',new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.v\Z')];}
function race(array $inputs):array{
    $start=microtime(true)+0.3;$workers=[];
    foreach($inputs as $input){$p=proc_open([PHP_BINARY,__FILE__,'worker'],[['pipe','r'],['pipe','w'],['pipe','w']],$pipes);fwrite($pipes[0],json_encode($input+['start'=>$start]));fclose($pipes[0]);$workers[]=[$p,$pipes];}
    $results=[];foreach($workers as [$p,$pipes]){$results[]=json_decode(stream_get_contents($pipes[1]),true);$stderr=stream_get_contents($pipes[2]);fclose($pipes[1]);fclose($pipes[2]);if(proc_close($p)!==0)throw new RuntimeException($stderr);}
    foreach($results as $r)if(($r['status']??0)!==200)throw new RuntimeException(json_encode($results));return array_column($results,'result');
}
$count=fn()=>(int)$db->query('SELECT COUNT(*) FROM asistencias')->fetchColumn();
$token=tokenFor($db,$fixture);$op=operation();$before=$count();$result=race([['token'=>$token,'operation'=>$op],['token'=>$token,'operation'=>$op]]);
if($count()!==$before+1||$result[0]['asistencia_id']!==$result[1]['asistencia_id'])throw new RuntimeException('Repeated operation duplicated attendance');
echo "PASS: dos solicitudes simultáneas con la misma operación recuperan una única asistencia.\n";
$token=tokenFor($db,$fixture);$before=$count();$result=race([['token'=>$token,'operation'=>operation()],['token'=>$token,'operation'=>operation()]]);
$duplicates=array_column($result,'duplicado');sort($duplicates);
if($count()!==$before+1||$duplicates!==[false,true])throw new RuntimeException('Repeated QR duplicated attendance');
echo "PASS: distintas operaciones simultáneas del mismo QR producen una asistencia y un duplicado.\n";
$first=tokenFor($db,$fixture);$second=tokenFor($db,$fixture);$before=$count();$result=race([['token'=>$first,'operation'=>operation()],['token'=>$second,'operation'=>operation()]]);
if($count()!==$before+2||$result[0]['duplicado']||$result[1]['duplicado'])throw new RuntimeException('Different students lost');
echo "PASS: dos estudiantes simultáneos conservan ambas asistencias.\n";
$token=tokenFor($db,$fixture);$before=$count();
$db->exec("CREATE TRIGGER fail_qr_operation BEFORE INSERT ON operaciones_qr FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Isolated rollback test'");
try{try{(new App\Models\Attendance())->scanQr($token,$fixture['accounts']['AUXILIAR']['id'],operation());throw new RuntimeException('Expected failure');}catch(PDOException $e){}if($count()!==$before)throw new RuntimeException('Partial attendance commit');}
finally{$db->exec('DROP TRIGGER fail_qr_operation');}
echo "PASS: fallo de persistencia de operación revierte también la asistencia.\n";

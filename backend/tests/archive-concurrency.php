<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
use App\Core\Database;
use App\Core\HttpException;
use App\Models\Student;
use App\Models\User;
$f=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$f['database']??''))throw new RuntimeException('Unsafe fixture');
putenv('DB_NAME='.$f['database']);$db=Database::getConnection();
if($db->query('SELECT DATABASE()')->fetchColumn()!==$f['database'])throw new RuntimeException('Wrong database');
$actor=$f['accounts']['ADMINISTRADOR']['id'];
if(($argv[1]??'')==='worker'){
    $in=json_decode(stream_get_contents(STDIN),true);
    try {
        if($in['kind']==='student')(new Student($db))->archive($in['id'],$in['revision'],$actor);
        else (new User($db))->archive($in['id'],['revision'=>$in['revision']],$actor);
        echo '200';
    }catch(HttpException $e){echo $e->status;}catch(Throwable $e){echo '500';}exit;
}
function archiveRace(array $input):void {
    $workers=[];
    for($i=0;$i<2;$i++){
        $process=proc_open([PHP_BINARY,__FILE__,'worker'],[['pipe','r'],['pipe','w'],['pipe','w']],$pipes);
        if(!is_resource($process))throw new RuntimeException('Worker unavailable');
        fwrite($pipes[0],json_encode($input));fclose($pipes[0]);$workers[]=[$process,$pipes];
    }
    $statuses=[];
    foreach($workers as[$process,$pipes]){$statuses[]=(int)stream_get_contents($pipes[1]);fclose($pipes[1]);$errors=stream_get_contents($pipes[2]);fclose($pipes[2]);$exit=proc_close($process);if($exit!==0||$errors!=='')throw new RuntimeException('Worker failure');}
    sort($statuses);if($statuses!==[200,404])throw new RuntimeException('Unexpected concurrent results: '.json_encode($statuses));
    echo 'PASS: eliminación simultánea '.$input['kind']." produce 200/404, sin cambios parciales.\n";
}
$suffix=bin2hex(random_bytes(4));$c=$f['catalog'];
$student=(new Student($db))->create(['estudiante'=>['nombres'=>'Concurrencia','apellidos'=>'Archivo','tipo_documento'=>'CE','numero_documento'=>'ARC-'.$suffix],'apoderado'=>['nombres'=>'Apoderado','apellidos'=>'Archivo','tipo_documento'=>'CE','numero_documento'=>'APA-'.$suffix,'telefono'=>'999999999','parentesco'=>'Madre','es_principal'=>true],'matricula'=>['anio_escolar_id'=>$c['year'],'nivel_id'=>$c['level'],'grado_id'=>$c['grade'],'seccion_id'=>$c['section']]]);
archiveRace(['kind'=>'student','id'=>$student['estudiante']['id'],'revision'=>$student['revision']]);
$role=(int)$db->query("SELECT id FROM roles WHERE UPPER(nombre)='DOCENTE'")->fetchColumn();$password=bin2hex(random_bytes(18));
$user=(new User($db))->create(['persona'=>['nombres'=>'Concurrencia','apellidos'=>'Cuenta','tipo_documento'=>'CE','numero_documento'=>'USR-'.$suffix],'username'=>'arc_'.$suffix,'rol_id'=>$role,'password'=>$password,'password_confirmation'=>$password],$actor);
archiveRace(['kind'=>'user','id'=>$user['usuario']['id'],'revision'=>$user['revision']]);

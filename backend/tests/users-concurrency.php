<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
use App\Models\User;
use App\Core\HttpException;
$fixture=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database']??''))exit(1);
putenv('DB_NAME='.$fixture['database']);
if(($argv[1]??'')==='worker') {
    $input=json_decode(stream_get_contents(STDIN),true);
    try {
        $model=new User();
        if($input['action']==='create')$model->create($input['data'],$input['actor']);
        else $model->setState($input['target'],$input['data'],$input['actor']);
        echo json_encode(['status'=>$input['action']==='create' ? 201 : 200]);
    }catch(HttpException $e){echo json_encode(['status'=>$e->status]);}
    catch(Throwable $e){echo json_encode(['status'=>500]);exit(1);}
    exit;
}
function race(array $inputs):array {
    $workers=[];
    foreach($inputs as $input){$pipes=[];$process=proc_open([PHP_BINARY,__FILE__,'worker'],[['pipe','r'],['pipe','w'],['pipe','w']],$pipes);if(!is_resource($process))throw new RuntimeException('Worker unavailable');fwrite($pipes[0],json_encode($input));fclose($pipes[0]);$workers[]=[$process,$pipes];}
    $codes=[];foreach($workers as [$process,$pipes]){$response=json_decode(stream_get_contents($pipes[1]),true);fclose($pipes[1]);stream_get_contents($pipes[2]);fclose($pipes[2]);proc_close($process);$codes[]=$response['status']??500;}sort($codes);return $codes;
}
try {
    $db=App\Core\Database::getConnection();$model=new User($db);$original=$fixture['accounts']['ADMINISTRADOR']['id'];$roles=[];foreach($model->roles()as$r)$roles[strtoupper($r['nombre'])]=$r['id'];
    $input=function(string $suffix,int $role) { $password=bin2hex(random_bytes(18));return ['persona'=>['nombres'=>'Cuenta de concurrencia','apellidos'=>'Ficticia','tipo_documento'=>'PRUEBA','numero_documento'=>'RACE-'.strtoupper($suffix)],'username'=>'race_'.$suffix,'rol_id'=>$role,'password'=>$password,'password_confirmation'=>$password]; };
    $unique=bin2hex(random_bytes(4));$data=$input($unique,$roles['DOCENTE']);
    $codes=race([['action'=>'create','data'=>$data,'actor'=>$original],['action'=>'create','data'=>$data,'actor'=>$original]]);
    if($codes!==[201,409])throw new RuntimeException('Duplicate creation race');
    $stmt=$db->prepare('SELECT COUNT(*) FROM usuarios WHERE username=?');$stmt->execute([$data['username']]);if((int)$stmt->fetchColumn()!==1)throw new RuntimeException('Duplicate row');
    echo "PASS: altas de usuario simultáneas dejan una sola cuenta (201/409).\n";
    $a=$model->create($input($unique.'a',$roles['ADMINISTRADOR']),$original);$b=$model->create($input($unique.'b',$roles['ADMINISTRADOR']),$original);$aId=(int)$a['usuario']['id'];$bId=(int)$b['usuario']['id'];
    $self=$model->detail($original);$model->setState($original,['estado'=>false,'revision'=>$self['revision']],$aId);
    $codes=race([
        ['action'=>'state','actor'=>$aId,'target'=>$bId,'data'=>['estado'=>false,'revision'=>$b['revision']]],
        ['action'=>'state','actor'=>$bId,'target'=>$aId,'data'=>['estado'=>false,'revision'=>$a['revision']]]
    ]);
    if($codes!==[200,403])throw new RuntimeException('Concurrent admin state');
    $stmt=$db->prepare("SELECT u.id FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE UPPER(r.nombre)='ADMINISTRADOR' AND u.estado=1");$stmt->execute();$remaining=$stmt->fetchAll();
    if(count($remaining)!==1)throw new RuntimeException('No single remaining admin');
    echo "PASS: dos administradores intentan desactivarse mutuamente; permanece uno habilitado (200/403).\n";
    $again=$model->detail($original);$model->setState($original,['estado'=>true,'revision'=>$again['revision']],(int)$remaining[0]['id']);
    echo "PASS: cuenta administradora original de pruebas restablecida sin modificar la base institucional.\n";
}catch(Throwable $e){fwrite(STDERR,"FAIL: concurrencia de cuentas en base aislada.\n");exit(1);}

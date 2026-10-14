<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
$fixture=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database']??''))exit(1);
putenv('DB_NAME='.$fixture['database']);
$db=App\Core\Database::getConnection();
$model=new App\Models\Student($db);
$relationId=null;
try {
    try {$model->guardian('OTRO','APODERADO-UNO');throw new RuntimeException('Tipo no rechazado');}
    catch(App\Core\HttpException $e){if($e->status!==409)throw $e;echo "PASS: documento con otro tipo presenta conflicto.\n";}
    $detail=$model->detail($fixture['studentId']);$guardian=$detail['apoderados'][0];
    $query=$db->prepare('SELECT id FROM apoderados WHERE id<>? LIMIT 1');$query->execute([$guardian['apoderado_id']]);$other=$query->fetchColumn();
    $query=$db->prepare("INSERT INTO estudiante_apoderado (estudiante_id,apoderado_id,parentesco,es_principal) VALUES (?,?,'Prueba',1)");$query->execute([$fixture['studentId'],$other]);$relationId=(int)$db->lastInsertId();
    $detail=$model->detail($fixture['studentId']);
    $student=[];foreach(['nombres','apellidos','tipo_documento','numero_documento','genero','correo','telefono','codigo_estudiante'] as $key)$student[$key]=$detail['estudiante'][$key];
    $input=['estudiante'=>$student,'apoderado'=>array_merge($guardian,['es_principal'=>true]),'revision'=>$detail['revision']];
    try{$model->update($fixture['studentId'],$input);throw new RuntimeException('Principales ambiguos no rechazados');}
    catch(App\Core\HttpException $e){if($e->status!==409)throw $e;echo "PASS: varios apoderados principales bloquean edición sin elegir arbitrariamente.\n";}
}catch(Throwable $e){fwrite(STDERR,"FAIL: revisión de casos límite.\n");$failed=true;}
finally{if($relationId){$query=$db->prepare('DELETE FROM estudiante_apoderado WHERE id=? AND estudiante_id=?');$query->execute([$relationId,$fixture['studentId']]);}}
if(isset($failed))exit(1);

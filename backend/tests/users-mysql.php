<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
use App\Models\User;
use App\Core\HttpException;
$fixture=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database']??''))exit(1);
putenv('DB_NAME='.$fixture['database']);
function verify(bool $condition,string $label):void{if(!$condition)throw new RuntimeException($label);echo "PASS: $label\n";}
function denied(callable $fn,int $status,string $label):void{try{$fn();}catch(HttpException $e){verify($e->status===$status,$label);return;}throw new RuntimeException($label);}
try{
 $db=App\Core\Database::getConnection();$model=new User($db);$actor=$fixture['accounts']['ADMINISTRADOR']['id'];
 $roles=[];foreach($model->roles()as$r)$roles[strtoupper($r['nombre'])]=(int)$r['id'];
 $password=bin2hex(random_bytes(16));
 $input=function(string $suffix,string $role='DOCENTE')use($password,$roles):array{return ['persona'=>['nombres'=>'Personal ficticio','apellidos'=>'Prueba '.$suffix,'tipo_documento'=>'PRUEBA','numero_documento'=>'USR-'.$suffix,'genero'=>null,'correo'=>null,'telefono'=>null],'username'=>'usuario_'.$suffix,'rol_id'=>$roles[$role],'password'=>$password,'password_confirmation'=>$password];};
 $created=$model->create($input('docente'),$actor,true);$id=(int)$created['usuario']['id'];
 verify(strtoupper($created['usuario']['rol'])==='DOCENTE','Docente creado como usuario y persona, sin tabla adicional');
 verify(!str_contains(json_encode($created),'password') && !str_contains(json_encode($created),$password),'Respuesta no expone contraseña ni hash');
 $q=$db->prepare('SELECT password_hash FROM usuarios WHERE id=?');$q->execute([$id]);$hash=$q->fetchColumn();verify(password_verify($password,$hash) && $hash!==$password,'Contraseña guardada con password_hash');
 verify($model->listing(['q'=>'usuario_docente'],true)['total']===1,'Listado y búsqueda de docentes reales');
 denied(fn()=>$model->create($input('docente'),$actor,true),409,'Persona/cuenta duplicada rechazada');
 $duplicate=$input('duplicado');$duplicate['username']='usuario_docente';$before=(int)$db->query('SELECT COUNT(*) FROM personas')->fetchColumn();
 denied(fn()=>$model->create($duplicate,$actor),409,'Username duplicado respaldado por MySQL');
 verify((int)$db->query('SELECT COUNT(*) FROM personas')->fetchColumn()===$before,'Rollback de persona nueva ante duplicado de cuenta');
 $short=$input('corta');$short['password']=$short['password_confirmation']='corta';denied(fn()=>$model->create($short,$actor),422,'Contraseña corta rechazada');
 $bad=$input('confirmacion');$bad['password_confirmation']='no coincide';denied(fn()=>$model->create($bad,$actor),422,'Confirmación incorrecta rechazada');
 $bad=$input('correo');$bad['persona']['correo']='correo inválido';denied(fn()=>$model->create($bad,$actor),422,'Correo inválido rechazado');
 denied(fn()=>$model->create($input('otro','AUXILIAR'),$actor,true),422,'API de docentes rechaza otro rol');
 denied(fn()=>$model->detail($actor,true),404,'Detalle de docentes no devuelve cuenta de otro rol');
 $edit=$input('docente');unset($edit['password'],$edit['password_confirmation']);$edit['persona']['nombres']='Docente editado';$edit['revision']=$created['revision'];
 $updated=$model->update($id,$edit,$actor,true);verify($updated['usuario']['nombres']==='Docente editado','Edición de datos personales y de cuenta');
 $q->execute([$id]);verify($q->fetchColumn()===$hash,'Contraseña vacía/omitida conserva el hash existente');
 denied(fn()=>$model->update($id,$edit,$actor),409,'Revisión antigua no sobrescribe cambios');
 $reset=$edit;$reset['revision']=$updated['revision'];$newPassword=bin2hex(random_bytes(16));$reset['password']=$reset['password_confirmation']=$newPassword;
 $updated=$model->update($id,$reset,$actor,true);$q->execute([$id]);verify(password_verify($newPassword,$q->fetchColumn()),'Cambio de contraseña persiste un hash nuevo');
 $course=$db->prepare("INSERT INTO cursos (nombre,nivel_id) VALUES ('Curso de prueba',?)");$course->execute([$fixture['catalog']['level']]);$courseId=(int)$db->lastInsertId();
 $stmt=$db->prepare('INSERT INTO asignaciones_docentes (usuario_id,curso_id,seccion_id,anio_escolar_id) VALUES (?,?,?,?)');$stmt->execute([$id,$courseId,$fixture['catalog']['section'],$fixture['catalog']['year']]);$assignment=(int)$db->lastInsertId();
 $stmt=$db->prepare('INSERT INTO tutorias (usuario_id,seccion_id,anio_escolar_id) VALUES (?,?,?)');$stmt->execute([$id,$fixture['catalog']['section'],$fixture['catalog']['year']]);
 $stmt=$db->prepare("INSERT INTO horarios_clase (asignacion_docente_id,dia_semana,hora_inicio,hora_fin) VALUES (?,1,'08:00','09:00')");$stmt->execute([$assignment]);
 $current=$model->detail($id,true);verify(count($current['asignaciones'])===1 && count($current['tutorias'])===1,'Detalle muestra asignaciones y tutorías reales');
 $change=$edit;$change['revision']=$current['revision'];$change['rol_id']=$roles['AUXILIAR'];denied(fn()=>$model->update($id,$change,$actor),409,'No se cambia rol de docente con asignaciones históricas');
 $disabled=$model->setState($id,['estado'=>false,'revision'=>$current['revision']],$actor,true);
 verify((int)$disabled['usuario']['estado']===0 && $disabled['asignaciones']===$current['asignaciones'] && $disabled['tutorias']===$current['tutorias'],'Desactivación conserva asignaciones y tutorías');
 verify((int)$db->query('SELECT COUNT(*) FROM horarios_clase')->fetchColumn()===1,'Desactivación conserva horarios relacionados');
 $active=$model->setState($id,['estado'=>true,'revision'=>$disabled['revision']],$actor,true);verify((int)$active['usuario']['estado']===1,'Reactivación de docente');
 $self=$model->detail($actor);denied(fn()=>$model->setState($actor,['estado'=>false,'revision'=>$self['revision']],$actor),409,'No se desactiva el propio administrador');
 $selfInput=$input('self','AUXILIAR');$selfInput['revision']=$self['revision'];unset($selfInput['password'],$selfInput['password_confirmation']);denied(fn()=>$model->update($actor,$selfInput,$actor),409,'No se retira el rol del propio administrador');
 $person=$input('reutilizada');$stmt=$db->prepare('INSERT INTO personas (nombres,apellidos,tipo_documento,numero_documento) VALUES (?,?,?,?)');$p=$person['persona'];$stmt->execute([$p['nombres'],$p['apellidos'],$p['tipo_documento'],$p['numero_documento']]);$pid=(int)$db->lastInsertId();$before=(int)$db->query('SELECT COUNT(*) FROM personas')->fetchColumn();
 $reused=$model->create($person,$actor,true);verify((int)$reused['usuario']['persona_id']===$pid && (int)$db->query('SELECT COUNT(*) FROM personas')->fetchColumn()===$before,'Persona existente reutilizada sin duplicar');
 $p2=$input('conflicto');$p=$p2['persona'];$stmt->execute([$p['nombres'],$p['apellidos'],$p['tipo_documento'],$p['numero_documento']]);$p2['persona']['nombres']='Nombre diferente';denied(fn()=>$model->create($p2,$actor),409,'Conflicto de persona no sobrescribe datos compartidos');
 $stmt=$db->prepare('INSERT INTO apoderados (persona_id) VALUES (?)');$stmt->execute([$pid]);$current=$model->detail((int)$reused['usuario']['id']);$pedit=$person;unset($pedit['password'],$pedit['password_confirmation']);$pedit['revision']=$current['revision'];$pedit['persona']['nombres']='Cambio compartido';denied(fn()=>$model->update((int)$current['usuario']['id'],$pedit,$actor),409,'Edición protege persona compartida con apoderado');
 denied(fn()=>$model->create($input('sinpermiso'),$fixture['accounts']['DOCENTE']['id']),403,'Modelo revalida administrador dentro de la transacción');
 $empty=$model->listing(['q'=>'sin_resultados_'.bin2hex(random_bytes(4))]);verify($empty['items']===[] && $empty['total']===0,'Listado vacío no inventa registros');
 $fixture['userCrudTeacherId']=$id;file_put_contents(__DIR__.'/../../.temp/student-tests/fixture.json',json_encode($fixture));
 echo "Pruebas de usuarios completadas exclusivamente en la base aislada.\n";
}catch(Throwable $e){fwrite(STDERR,'FAIL: '.($e instanceof PDOException ? 'Error MySQL en pruebas aisladas' : $e->getMessage())."\n");exit(1);}

<?php
if (PHP_SAPI!=='cli') exit;
require __DIR__.'/../bootstrap.php';
use App\Core\Database;
use App\Core\HttpException;
use App\Models\Student;
use App\Models\User;
use App\Models\AttendanceReport;
$f=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$f['database']??'')) throw new RuntimeException('Unsafe fixture');
putenv('DB_NAME='.$f['database']);$db=Database::getConnection();
if($db->query('SELECT DATABASE()')->fetchColumn()!==$f['database']) throw new RuntimeException('Wrong database');
function checkArchive(bool $ok,string $label):void {if(!$ok)throw new RuntimeException($label);echo "PASS: $label\n";}
function deniedArchive(callable $fn,int $status):void {try{$fn();}catch(HttpException $e){checkArchive($e->status===$status,"Operación rechazada con $status (recibido {$e->status})");return;}throw new RuntimeException('Unexpected success');}
$students=new Student($db);$users=new User($db);$id=$f['studentId'];$actor=$f['accounts']['ADMINISTRADOR']['id'];
$suffix=bin2hex(random_bytes(4));$c=$f['catalog'];
$created=$students->create(['estudiante'=>['nombres'=>'Histórico','apellidos'=>'Archivo '.$suffix,'tipo_documento'=>'CE','numero_documento'=>'HIST-'.$suffix],'apoderado'=>['nombres'=>'Apoderado','apellidos'=>'Histórico','tipo_documento'=>'CE','numero_documento'=>'HA-'.$suffix,'telefono'=>'999999999','parentesco'=>'Padre','es_principal'=>true],'matricula'=>['anio_escolar_id'=>$c['year'],'nivel_id'=>$c['level'],'grado_id'=>$c['grade'],'seccion_id'=>$c['section']]]);
$id=(int)$created['estudiante']['id'];$current=$students->detail($id);
$role=(int)$db->query("SELECT id FROM roles WHERE UPPER(nombre)='DOCENTE'")->fetchColumn();$password=bin2hex(random_bytes(18));
$ownTeacher=$users->create(['persona'=>['nombres'=>'Docente histórico','apellidos'=>'Archivo '.$suffix,'tipo_documento'=>'CE','numero_documento'=>'HT-'.$suffix],'username'=>'hist_'.$suffix,'rol_id'=>$role,'password'=>$password,'password_confirmation'=>$password],$actor);
$target=(int)$ownTeacher['usuario']['id'];
$db->prepare('INSERT INTO apoderados (persona_id) VALUES (?)')->execute([$ownTeacher['usuario']['persona_id']]);
$guardianId=(int)$db->lastInsertId();$child=$f['attendance']['students'][0]['id'];
$db->prepare("INSERT INTO estudiante_apoderado (estudiante_id,apoderado_id,parentesco,es_principal) VALUES (?,?,'Tutor',0)")->execute([$child,$guardianId]);
checkArchive((bool)array_filter($students->detail($child)['apoderados'],fn($p)=>(int)$p['persona_id']===(int)$ownTeacher['usuario']['persona_id']),'La persona compartida aparece como apoderado antes de eliminar');
$source=$db->query('SELECT curso_id,seccion_id,anio_escolar_id FROM asignaciones_docentes ORDER BY id LIMIT 1')->fetch();
if(!$source)throw new RuntimeException('Run academic fixtures first');
$db->prepare('INSERT INTO asignaciones_docentes (usuario_id,curso_id,seccion_id,anio_escolar_id) VALUES (?,?,?,?)')->execute([$target,$source['curso_id'],$source['seccion_id'],$source['anio_escolar_id']]);

$engines=$db->query('SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()')->fetchAll();
checkArchive(!array_filter($engines,fn($r)=>strtoupper($r['ENGINE']??'')!=='INNODB'),'Tablas de prueba transaccionales InnoDB');
$foreignKeys=$db->query('SELECT TABLE_NAME,REFERENCED_TABLE_NAME,DELETE_RULE FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE()')->fetchAll();
checkArchive(count($foreignKeys)>=20 && !array_filter($foreignKeys,fn($r)=>$r['DELETE_RULE']==='CASCADE'),'Claves foráneas presentes y sin eliminación en cascada');
foreach (['estudiantes'=>$id,'usuarios'=>$target] as $table=>$key) {
    $db->beginTransaction();
    try {
        try {$q=$db->prepare("DELETE FROM $table WHERE id=?");$q->execute([$key]);throw new RuntimeException('FK allowed deletion');}
        catch(PDOException $e) {checkArchive(($e->errorInfo[1]??null)===1451,"FK impide borrado físico de $table con historial");}
    } finally {$db->rollBack();}
}
// Historical attendance from a previous date, attributed to the teacher being archived.
$past=date('Y-m-d',strtotime('-1 day'));
$q=$db->prepare('SELECT id FROM calendario_escolar WHERE anio_escolar_id=? AND fecha=?');$q->execute([$f['catalog']['year'],$past]);$calendar=$q->fetchColumn();
if(!$calendar){$db->prepare("INSERT INTO calendario_escolar (anio_escolar_id,fecha,modalidad) VALUES (?,?,'PRESENCIAL')")->execute([$f['catalog']['year'],$past]);$calendar=$db->lastInsertId();}
$db->prepare("INSERT INTO asistencias (matricula_id,calendario_escolar_id,estado,tipo_registro,registrado_por_usuario_id) VALUES (?,?,'JUSTIFICADO','DOCENTE',?)")->execute([$current['matriculas'][0]['id'],$calendar,$target]);
$historicalId=$db->lastInsertId();
$db->prepare('INSERT INTO justificaciones (asistencia_id,motivo,registrado_por_usuario_id) VALUES (?,?,?)')->execute([$historicalId,'Justificación histórica de prueba',$target]);
$history=function()use($db){$rows=[];foreach(['personas','apoderados','matriculas','asistencias','justificaciones','estudiante_apoderado','asignaciones_docentes','tutorias','horarios_clase','codigos_qr'] as $table)$rows[$table]=$db->query("SELECT * FROM $table ORDER BY id")->fetchAll();return $rows;};
$historyBefore=$history();

$filters=['anio_escolar_id'=>$f['catalog']['year'],'fecha_inicio'=>$past,'fecha_fin'=>date('Y-m-d'),'estudiante_id'=>$id];
$before=(new AttendanceReport($db))->listing($filters);checkArchive(count($before['items'])>0,'Hay asistencia histórica antes de eliminar');
$counts=function()use($db){$result=[];foreach(['personas','estudiantes','matriculas','asistencias','justificaciones','estudiante_apoderado']as$t)$result[$t]=$db->query("SELECT COUNT(*) FROM $t")->fetchColumn();return $result;};$initial=$counts();
deniedArchive(fn()=>$students->archive($id,$current['revision'],$f['accounts']['DOCENTE']['id']),403);
deniedArchive(fn()=>$students->archive($id,str_repeat('0',64),$actor),409);
$students->archive($id,$current['revision'],$actor);
checkArchive($history()===$historyBefore,'Contenido histórico y referencias intactos al archivar estudiante');
checkArchive($counts()===$initial,'Eliminación conserva todas las filas y relaciones históricas');
checkArchive((new AttendanceReport($db))->listing($filters)===$before,'Reporte histórico idéntico después de eliminar');
deniedArchive(fn()=>$students->detail($id),404);
checkArchive($students->listing(['q'=>$current['estudiante']['numero_documento']])['total']===0,'Estudiante eliminado oculto en búsqueda operativa');
deniedArchive(fn()=>$students->guardian($current['estudiante']['tipo_documento'],$current['estudiante']['numero_documento']),409);
$self=$users->detail($actor);deniedArchive(fn()=>$users->archive($actor,['revision'=>$self['revision']],$actor),409);
// Force failure on the second write to verify the account is not partially archived.
$account=$users->detail($target);
$teacherHistory=['asignaciones'=>$account['asignaciones'],'tutorias'=>$account['tutorias']];
$db->exec("CREATE TRIGGER test_archive_rollback BEFORE UPDATE ON estudiantes FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Forced archive failure'");
try {
    // A shared student identity exercises both updates in the same transaction.
    $db->prepare("INSERT INTO estudiantes (persona_id,codigo_estudiante,estado) VALUES (?,?,'ACTIVO')")->execute([$account['usuario']['persona_id'],'SHARED-'.bin2hex(random_bytes(3))]);
    $sharedId=(int)$db->lastInsertId();
    $account=$users->detail($target);
    $sharedRevision=$students->detail($sharedId)['revision'];
    deniedArchive(fn()=>$students->archive($sharedId,$sharedRevision,$actor),409);
    try{$users->archive($target,['revision'=>$account['revision']],$actor);throw new RuntimeException('Expected rollback');}catch(PDOException $e){}
    checkArchive((int)$users->detail($target)['usuario']['estado']===1,'Fallo forzado revierte eliminación de cuenta y persona vinculada');
} finally {$db->exec('DROP TRIGGER test_archive_rollback');}
$users->archive($target,['revision'=>$account['revision']],$actor);
deniedArchive(fn()=>$users->detail($target),404);
deniedArchive(fn()=>$users->setState($target,['estado'=>true,'revision'=>$account['revision']],$actor),404);
checkArchive(!User::enabled($users->byId($target)),'Cuenta eliminada no puede autenticarse');
checkArchive($users->listing(['q'=>$account['usuario']['username']])['total']===0,'Cuenta eliminada oculta incluso en filtros habituales');
$s=$db->prepare('SELECT estado FROM estudiantes WHERE persona_id=?');$s->execute([$account['usuario']['persona_id']]);checkArchive($s->fetchColumn()==='ELIMINADO','Identidad compartida también retirada del registro de estudiantes');
checkArchive($history()===$historyBefore,'Todas las filas históricas idénticas también después de eliminar docente');
checkArchive(!array_filter($students->detail($child)['apoderados'],fn($p)=>(int)$p['persona_id']===(int)$ownTeacher['usuario']['persona_id']),'Datos archivados ocultos también en apoderados de otro estudiante');
checkArchive((new AttendanceReport($db))->listing($filters)===$before,'Reporte de fechas anteriores idéntico tras eliminar estudiante y docente');
$academic=new App\Models\Academic($db);
checkArchive(!array_filter($academic->catalog()['docentes'],fn($u)=>(int)$u['id']===$target),'Docente eliminado ausente del catálogo académico');
checkArchive($academic->listing('asignaciones_docentes',['usuario_id'=>$target])['items']===[],'Asignaciones del docente ocultas en gestión operativa');
foreach($teacherHistory['asignaciones'] as $assignment) {
    $assignmentId=(int)$assignment['id'];
    deniedArchive(fn()=>$academic->detail('asignaciones_docentes',$assignmentId),404);
    $query=$db->prepare('SELECT * FROM asignaciones_docentes WHERE id=?');$query->execute([$assignmentId]);$raw=$query->fetch();$raw['revision']=hash('sha256',json_encode($raw));
    deniedArchive(fn()=>$academic->finish($assignmentId,['revision'=>$raw['revision']],$actor),404);
    deniedArchive(fn()=>$academic->save('asignaciones_docentes',$raw,$actor,$assignmentId),404);
}
checkArchive($history()===$historyBefore,'Peticiones académicas directas no alteran relaciones archivadas');

deniedArchive(fn()=>(new App\Models\Attendance($db))->save(['registros'=>[['matricula_id'=>$current['matriculas'][0]['id'],'estado'=>'PRESENTE','revision'=>null]]],$target),403);
checkArchive(!array_filter((new App\Models\Attendance($db))->listing(['anio_escolar_id'=>$f['catalog']['year'],'seccion_id'=>$current['matriculas'][0]['seccion_id'],'fecha'=>date('Y-m-d')],$actor)['items'],fn($r)=>(int)$r['matricula_id']===(int)$current['matriculas'][0]['id']),'Estudiante eliminado no aparece en lista operativa de hoy');
echo "PASS: archivo lógico, integridad histórica, privacidad operativa y rollback; solo base aislada.\n";

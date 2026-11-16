<?php
// Uses only the independent fixture created by system-updates.php.
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
use App\Models\{Student,Attendance,AttendanceReport};
use App\Services\{ReportWorkbook,ReportPdf};
use App\Core\HttpException;
$f=json_decode(file_get_contents(__DIR__.'/../../.temp/system-updates.json'),true);
if(!preg_match('/^sigae_test_updates_[a-z0-9_]+$/',$f['database']??''))throw new RuntimeException('Unsafe fixture');
putenv('DB_NAME='.$f['database']);$db=App\Core\Database::getConnection();
function check(bool $ok,string $name):void {if(!$ok)throw new RuntimeException($name);echo "PASS: $name\n";}
function denied(callable $fn,string $name):void {try{$fn();}catch(HttpException $e){check(in_array($e->status,[403,409,422],true),$name);return;}throw new RuntimeException($name);}
$insert=function($sql,$args=[])use($db){$q=$db->prepare($sql);$q->execute($args);return (int)$db->lastInsertId();};
$today=date('Y-m-d');$yesterday=date('Y-m-d',strtotime('-1 day'));$start=date('Y').'-01-01';
// Model writes manage transactions themselves. The fixture is isolated and retained for HTTP tests.
$suffix=bin2hex(random_bytes(3));
$grade=(int)$db->query('SELECT MAX(id) FROM grados')->fetchColumn();$sections=[];
foreach(['H18A','H18B','H18C']as$n){$id=$insert('INSERT INTO secciones(grado_id,nombre) VALUES (?,?)',[$grade,$n.$suffix]);$insert('INSERT INTO secciones_periodos(seccion_id,anio_escolar_id) VALUES (?,?)',[$id,$f['year']]);$sections[]=$id;}
$actors=[];foreach(['A','B','NONE']as$n){$pid=$insert("INSERT INTO personas(nombres,apellidos,tipo_documento,numero_documento) VALUES (?,'History','TEST',?)",[$n,'H18-'.$n.$suffix]);$actors[$n]=$insert("INSERT INTO usuarios(persona_id,rol_id,username,password_hash) SELECT ?,id,?,? FROM roles WHERE nombre='DOCENTE'",[$pid,'history18_'.$n.$suffix,password_hash('test-only',PASSWORD_DEFAULT)]);}
foreach([['A',0],['B',1],['A',2]]as[$n,$i])$insert('INSERT INTO tutorias(usuario_id,seccion_id,anio_escolar_id) VALUES (?,?,?)',[$actors[$n],$sections[$i],$f['year']]);
$pid=$insert("INSERT INTO personas(nombres,apellidos,tipo_documento,numero_documento,telefono,correo) VALUES ('History','Student','TEST','H18-S$suffix','900000000','test@example.invalid')");
$sid=$insert("INSERT INTO estudiantes(persona_id,codigo_estudiante,estado) VALUES (?,'H18-S$suffix','ACTIVO')",[$pid]);
$mid=$insert("INSERT INTO matriculas(estudiante_id,seccion_id,anio_escolar_id,fecha_matricula) VALUES (?,?,?,?)",[$sid,$sections[0],$f['year'],$start]);
$insert("INSERT INTO codigos_qr(estudiante_id,codigo_hash) VALUES (?,'history18-qr$suffix')",[$sid]);
$days=[];foreach([$yesterday,$today]as$date){$insert("INSERT IGNORE INTO calendario_escolar(anio_escolar_id,fecha,modalidad) VALUES (?,?,'VIRTUAL')",[$f['year'],$date]);$q=$db->prepare('SELECT id FROM calendario_escolar WHERE fecha=?');$q->execute([$date]);$days[$date]=(int)$q->fetchColumn();}
$insert("INSERT INTO asistencias(matricula_id,calendario_escolar_id,estado,tipo_registro) VALUES (?,?,'PRESENTE','MANUAL')",[$mid,$days[$yesterday]]);
$students=new Student($db);$attendance=new Attendance($db);$reports=new AttendanceReport($db);
$body=function()use($students,$sid){$d=$students->detail($sid);return ['estudiante'=>array_intersect_key($d['estudiante'],array_flip(['nombres','apellidos','tipo_documento','numero_documento','genero','correo','telefono'])),'revision'=>$d['revision']];};
$base=['tipo'=>'rango','fecha_inicio'=>$yesterday,'fecha_fin'=>$today];$actor=fn($n)=>['id'=>$actors[$n],'rol'=>'DOCENTE'];
denied(fn()=>$reports->listing([...$base,'tipo'=>'bimestral'],'detallado',$actor('A')),'API model rejects bimestral');
denied(fn()=>$reports->listing([...$base,'seccion_id'=>$sections[1]],'detallado',$actor('A')),'Teacher cannot inject section');
check($reports->listing($base,'detallado',$actor('NONE'))['items']===[],'No tutorship does not broaden scope');
check(count($reports->listing($base,'detallado',$actor('A'))['items'])===1,'Multiple tutorships do not duplicate records');
$detail=$students->teacherDetail($sid,$actors['A']);check($detail['estudiante']['telefono']==='900000000'&&!isset($detail['codigos_qr'],$detail['revision']),'Full personal details without QR or revision');
denied(fn()=>$students->teacherDetail($sid,$actors['B']),'Foreign student detail denied');
$conflict=$insert("INSERT INTO asistencias(matricula_id,calendario_escolar_id,estado,tipo_registro) VALUES (?,?,'FALTA','MANUAL')",[$mid,$days[$today]]);
denied(fn()=>$students->update($sid,[...$body(),'cambio_seccion'=>['seccion_id'=>$sections[1],'fecha_efectiva'=>$today]]),'Transfer rejects incompatible existing attendance');
check(count($students->detail($sid)['matriculas'])===1,'Transfer conflict is atomic');$db->exec('DELETE FROM asistencias WHERE id='.$conflict);
$result=$students->update($sid,[...$body(),'cambio_seccion'=>['seccion_id'=>$sections[1],'fecha_efectiva'=>$today]]);
$new=array_values(array_filter($result['matriculas'],fn($m)=>$m['fecha_fin']===null))[0];
denied(fn()=>$students->update($sid,[...$body(),'cambio_seccion'=>['seccion_id'=>$sections[0],'fecha_efectiva'=>$yesterday]]),'Overlapping effective date rejected');
denied(fn()=>$students->update($sid,[...$body(),'cambio_seccion'=>['seccion_id'=>$sections[0],'fecha_efectiva'=>date('Y-m-d',strtotime('+1 day'))]]),'Future transfer rejected');
try{$insert('INSERT INTO matriculas(estudiante_id,seccion_id,anio_escolar_id) VALUES (?,?,?)',[$sid,$sections[0],$f['year']]);throw new RuntimeException('Duplicate active link accepted');}catch(PDOException $e){check($e->getCode()==='23000','Database rejects duplicate active link');}
check(count($result['matriculas'])===2&&$new['seccion_id']==$sections[1],'Transfer appends link with same student');
check((int)$db->query('SELECT matricula_id FROM asistencias WHERE matricula_id='.$mid)->fetchColumn()===$mid,'Past attendance keeps original link');
check((int)$db->query('SELECT COUNT(*) FROM codigos_qr WHERE estudiante_id='.$sid)->fetchColumn()===1,'QR retained without duplication');
denied(fn()=>$students->teacherDetail($sid,$actors['A']),'Historical teacher cannot open current full student details');
check($students->teacherDetail($sid,$actors['B'])['estudiante']['id']==$sid,'Current teacher can read full details');
foreach([0,1]as$i){$list=$attendance->listing(['fecha'=>$today,'seccion_id'=>$sections[$i]],$actors[$i===0?'A':'B']);check(count(array_filter($list['items'],fn($r)=>$r['estudiante_id']==$sid))===($i===0?0:1),'Daily list reflects effective section '.$i);}
denied(fn()=>$attendance->save(['fecha'=>$today,'anio_escolar_id'=>$f['year'],'seccion_id'=>$sections[0],'registros'=>[['matricula_id'=>$mid,'estado'=>'PRESENTE','revision'=>null]]],$actors['A']),'Cannot write after link end');
$insert("INSERT INTO asistencias(matricula_id,calendario_escolar_id,estado,tipo_registro) VALUES (?,?,'TARDANZA','MANUAL')",[$new['id'],$days[$today]]);
foreach(['A','B']as$n){$r=$reports->listing($base,'detallado',$actor($n));check(count($r['items'])===1&&count($r['matrices'])===1,'Report and matrix isolate section '.$n);$cells=$r['matrices'][0]['estudiantes'][0]['celdas'];check($cells[$n==='A'?0:1]['estado']!==null&&$cells[$n==='A'?1:0]['estado']===null,'Matrix respects link dates '.$n);check(str_starts_with((new ReportPdf())->build($r),'%PDF')&&str_starts_with((new ReportWorkbook())->build($r),'PK'),'PDF and Excel render authorized report '.$n);}
$r=$reports->listing($base,'detallado');check(count(array_filter($r['items'],fn($i)=>$i['estudiante_id']==$sid))===2,'Institutional report retains both histories');
$long=$reports->listing([...$base,'fecha_inicio'=>$start],'detallado',$actor('B'));check(count($long['matrices'])===1&&$long['matrices'][0]['mes']===date('Y-m'),'New section roster excludes months before membership');
$month=$reports->listing([...$base,'tipo'=>'mensual','fecha_inicio'=>$today,'fecha_fin'=>$today]);check($month['filtros']['fecha_inicio']===date('Y-m-01'),'Monthly normalized by server');
$db->prepare('UPDATE tutorias SET finalizado_en=NOW() WHERE usuario_id=?')->execute([$actors['B']]);check($reports->listing($base,'detallado',$actor('B'))['items']===[],'Revocation removes report access');
denied(fn()=>$students->teacherDetail($sid,$actors['B']),'Revocation removes detail access');
$f['historySuffix']=$suffix;file_put_contents(__DIR__.'/../../.temp/system-updates.json',json_encode($f));
echo "Isolated history/report cases completed.\n";

<?php
if (PHP_SAPI!=='cli') exit;
require __DIR__.'/../bootstrap.php';
use App\Models\Student;
use App\Core\HttpException;

function check(bool $condition,string $label): void { if (!$condition) throw new RuntimeException($label); echo "PASS: $label\n"; }
function rejects(callable $fn,int $status,string $label): void {
    try { $fn(); } catch(HttpException $e) { check($e->status===$status,$label); return; }
    throw new RuntimeException($label);
}
try {
    // Read configured connection, but create/write only a fresh named test database.
    $source=App\Core\Database::getConnection();
    $config=require __DIR__.'/../config/database.php';
    $name='sigae_test_'.date('Ymd_His').'_'.bin2hex(random_bytes(3));
    if (!preg_match('/^sigae_test_[a-z0-9_]+$/',$name)) throw new RuntimeException('Unsafe test name');
    $source->exec('CREATE DATABASE `'.$name.'` CHARACTER SET utf8mb4');
    $db=new PDO("mysql:host={$config['host']};port={$config['port']};dbname=$name;charset=utf8mb4",$config['username'],$config['password'],$config['options']);
    $sql=file_get_contents(__DIR__.'/../../database/bd.sql');
    $sql=preg_replace('/--[^\r\n]*/','',$sql);
    $sql=preg_replace('/CREATE DATABASE.*?;|USE\s+\w+\s*;/is','',$sql);
    foreach(explode(';',$sql) as $statement) if(trim($statement)!=='') {
        if (stripos(trim($statement),'CREATE TABLE')!==0) throw new RuntimeException('Unexpected DDL');
        $db->exec(trim($statement));
    }
    $insert=function(string $sql,array $params=[])use($db):int{$stmt=$db->prepare($sql);$stmt->execute($params);return (int)$db->lastInsertId();};
    $year=$insert('INSERT INTO anios_escolares (anio,fecha_inicio,fecha_fin,estado) VALUES (?,?,?,1)',[(int)date('Y'),date('Y').'-01-01',date('Y').'-12-31']);
    $future=$insert('INSERT INTO anios_escolares (anio,fecha_inicio,fecha_fin,estado) VALUES (?,?,?,1)',[(int)date('Y')+1,((int)date('Y')+1).'-01-01',((int)date('Y')+1).'-12-31']);
    $closed=$insert('INSERT INTO anios_escolares (anio,fecha_inicio,fecha_fin,estado) VALUES (?,?,?,0)',[(int)date('Y')-1,((int)date('Y')-1).'-01-01',((int)date('Y')-1).'-12-31']);
    $level=$insert("INSERT INTO niveles (nombre) VALUES ('Nivel de prueba')");
    $otherLevel=$insert("INSERT INTO niveles (nombre) VALUES ('Otro nivel de prueba')");
    $grade=$insert("INSERT INTO grados (nivel_id,nombre) VALUES (?,'Grado prueba')",[$level]);
    $otherGrade=$insert("INSERT INTO grados (nivel_id,nombre) VALUES (?,'Otro grado')",[$otherLevel]);
    $section=$insert("INSERT INTO secciones (grado_id,nombre) VALUES (?,'A')",[$grade]);
    $otherSection=$insert("INSERT INTO secciones (grado_id,nombre) VALUES (?,'B')",[$otherGrade]);
    $accounts=[];
    foreach(['ADMINISTRADOR','AUXILIAR','DOCENTE'] as $role) {
        $roleId=$insert('INSERT INTO roles (nombre) VALUES (?)',[$role]);
        $personId=$insert("INSERT INTO personas (nombres,apellidos,tipo_documento,numero_documento) VALUES (?,'Prueba','PRUEBA',?)",[$role,'CUENTA-'.$role]);
        $username='test_'.strtolower($role).'_'.bin2hex(random_bytes(3)); $password=bin2hex(random_bytes(20));
        $id=$insert('INSERT INTO usuarios (persona_id,rol_id,username,password_hash,estado) VALUES (?,?,?,?,1)',[$personId,$roleId,$username,password_hash($password,PASSWORD_DEFAULT)]);
        $accounts[$role]=['id'=>$id,'username'=>$username,'password'=>$password];
    }
    $model=new Student($db);
    $guardian=['nombres'=>'Apoderada','apellidos'=>'Ficticia','tipo_documento'=>'PRUEBA','numero_documento'=>'APODERADO-UNO','telefono'=>'000000000','correo'=>null,'es_principal'=>true,'parentesco'=>'Madre'];
    $input=function(string $suffix,?array $g=null,?int $y=null)use($guardian,$year,$level,$grade,$section):array{return ['estudiante'=>['nombres'=>'Estudiante','apellidos'=>'Ficticio '.$suffix,'tipo_documento'=>'PRUEBA','numero_documento'=>'ALUMNO-'.$suffix,'codigo_estudiante'=>'COD-'.$suffix,'genero'=>null,'correo'=>null,'telefono'=>null],'apoderado'=>$g ?? $guardian,'matricula'=>['anio_escolar_id'=>$y ?? $year,'nivel_id'=>$level,'grado_id'=>$grade,'seccion_id'=>$section]];};
    $counts=function()use($db):array{$values=[];foreach(['personas','estudiantes','apoderados','estudiante_apoderado','matriculas','asistencias','justificaciones']as$t)$values[$t]=(int)$db->query('SELECT COUNT(*) FROM '.$t)->fetchColumn();return $values;};
    $first=$model->create($input('UNO')); $id=(int)$first['estudiante']['id'];
    check(count($first['matriculas'])===1 && count($first['apoderados'])===1 && (int)$first['apoderados'][0]['es_principal']===1,'Registro integral, detalle y apoderado principal');
    $model->create($input('DOS')); $after=$counts();
    check($after['estudiantes']===2 && $after['apoderados']===1 && $after['estudiante_apoderado']===2,'Dos hermanos reutilizan un solo apoderado');
    $extra=$guardian;$extra['numero_documento']='PERSONA-EXISTENTE';$extra['nombres']='Persona';
    $insert('INSERT INTO personas (nombres,apellidos,tipo_documento,numero_documento,telefono) VALUES (?,?,?,?,?)',[$extra['nombres'],$extra['apellidos'],$extra['tipo_documento'],$extra['numero_documento'],$extra['telefono']]);
    $before=$counts();$model->create($input('TRES',$extra));$after=$counts();
    check($after['personas']===$before['personas']+1 && $after['apoderados']===$before['apoderados']+1,'Persona existente se convierte en apoderado sin duplicar ni actualizar');
    rejects(fn()=>$model->create($input('UNO')),409,'Documento de estudiante duplicado rechazado');
    $duplicate=$input('CUATRO');
    $db->prepare('UPDATE estudiantes SET codigo_estudiante=? WHERE id=?')->execute([$duplicate['estudiante']['numero_documento'],$id]);
    rejects(fn()=>$model->create($duplicate),409,'Código generado duplicado rechazado');
    $db->prepare('UPDATE estudiantes SET codigo_estudiante=? WHERE id=?')->execute([$first['estudiante']['numero_documento'],$id]);
    check($first['estudiante']['codigo_estudiante']===$first['estudiante']['numero_documento'],'Código generado en servidor a partir del documento');
    $mismatch=$input('CUATRO');$mismatch['matricula']['seccion_id']=$otherSection;
    rejects(fn()=>$model->create($mismatch),422,'Sección incompatible con grado/nivel rechazada');
    rejects(fn()=>$model->create($input('CUATRO',null,$closed)),422,'Año cerrado rechazado');
    $anticipated=$model->create($input('FUTURO',null,$future));check((int)$anticipated['matriculas'][0]['anio_escolar_id']===$future,'Matrícula anticipada en año activo');
    $conflict=$guardian;$conflict['telefono']='111111111';$before=$counts();
    rejects(fn()=>$model->create($input('CONFLICTO',$conflict)),409,'Conflicto de datos compartidos presentado sin sobrescribir');
    check($counts()===$before,'Rollback conserva conteos tras fallo posterior a insertar estudiante');
    $db->exec("CREATE TRIGGER test_final_failure BEFORE INSERT ON matriculas FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Forced test failure'");
    $before=$counts();$newGuardian=$guardian;$newGuardian['numero_documento']='GUARDIAN-FALLO';
    try{$model->create($input('FALLO',$newGuardian));throw new RuntimeException('Expected final failure');}catch(PDOException $e){}
    check($counts()===$before,'Rollback completo cuando falla la última inserción de matrícula');
    $db->exec('DROP TRIGGER test_final_failure');
    try{$insert('INSERT INTO matriculas (estudiante_id,seccion_id,anio_escolar_id) VALUES (?,?,?)',[$id,$section,$year]);throw new RuntimeException('Expected unique constraint');}catch(PDOException $e){check(($e->errorInfo[1]??0)===1062,'MySQL respalda unicidad de matrícula por estudiante/año');}
    $update=$input('UNO');unset($update['matricula']);$update['revision']=$first['revision'];$update['estudiante']['nombres']='Nombre actualizado';
    $edited=$model->update($id,$update);check($edited['estudiante']['nombres']==='Nombre actualizado' && $edited['matriculas']===$first['matriculas'],'Edición transaccional conserva matrículas');
    rejects(fn()=>$model->update($id,$update),409,'Edición con revisión desactualizada rechazada');
    $unsafe=$update;$unsafe['revision']=$edited['revision'];$unsafe['matricula']=$input('UNO')['matricula'];
    rejects(fn()=>$model->update($id,$unsafe),409,'Cambio de matrícula histórica bloqueado');
    $calendar=$insert("INSERT INTO calendario_escolar (anio_escolar_id,fecha,modalidad) VALUES (?,?,'PRESENCIAL')",[$year,date('Y-m-d')]);
    $attendance=$insert("INSERT INTO asistencias (matricula_id,calendario_escolar_id,estado,tipo_registro) VALUES (?,?,'JUSTIFICADO','MANUAL')",[$first['matriculas'][0]['id'],$calendar]);
    $insert('INSERT INTO justificaciones (asistencia_id,motivo,registrado_por_usuario_id) VALUES (?,?,?)',[$attendance,'Motivo ficticio',$accounts['ADMINISTRADOR']['id']]);
    $before=$counts();$deactivated=$model->deactivate($id,$edited['revision']);
    check($deactivated['estudiante']['estado']==='INACTIVO' && $counts()===$before && $deactivated['matriculas']===$edited['matriculas'],'Desactivación conserva personas, relaciones, matrículas, asistencias y justificaciones');
    rejects(fn()=>$model->create($input('UNO')),409,'No se rematricula un estudiante existente/inactivo mediante registro integral');
    $reloaded=(new Student($db))->detail($id);check($reloaded['estudiante']['estado']==='INACTIVO','Persistencia mediante una nueva consulta');
    // Two independent PHP processes compete on the same document/code in MySQL.
    putenv('DB_NAME='.$name);
    $workers=[];$payload=json_encode($input('SIMULTANEO'));
    for($i=0;$i<2;$i++) {
        $pipes=[];$process=proc_open([PHP_BINARY,__DIR__.'/student-worker.php'],[['pipe','r'],['pipe','w'],['pipe','w']],$pipes);
        if(!is_resource($process))throw new RuntimeException('Worker unavailable');
        fwrite($pipes[0],$payload);fclose($pipes[0]);$workers[]=[$process,$pipes];
    }
    $statuses=[];foreach($workers as [$process,$pipes]){$result=json_decode(stream_get_contents($pipes[1]),true);fclose($pipes[1]);$err=stream_get_contents($pipes[2]);fclose($pipes[2]);proc_close($process);$statuses[]=$result['status']??500;}
    sort($statuses);check($statuses===[201,409],'Solicitudes concurrentes crean un solo estudiante y rechazan el duplicado');
    $search=$model->listing(['q'=>'SIMULTANEO']);check($search['total']===1,'Listado y búsqueda reales sin duplicados');
    $fixtures=['database'=>$name,'accounts'=>$accounts,'catalog'=>['year'=>$year,'future'=>$future,'level'=>$level,'grade'=>$grade,'section'=>$section,'otherSection'=>$otherSection],'studentId'=>$id];
    $dir=__DIR__.'/../../.temp/student-tests';if(!is_dir($dir))mkdir($dir,0700,true);
    file_put_contents($dir.'/fixture.json',json_encode($fixtures));
    echo "Base aislada de pruebas: $name\nLas cuentas aleatorias están únicamente en .temp/student-tests/fixture.json (excluido por .gitignore). No se modificó la base institucional.\n";
}catch(Throwable $e){fwrite(STDERR,'FAIL: '.($e instanceof PDOException ? 'Error MySQL en base de pruebas' : $e->getMessage())."\n");exit(1);}

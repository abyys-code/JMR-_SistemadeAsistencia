<?php
// Ejecutar únicamente con DB_NAME apuntando a una base temporal sigae_test_*.
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',(string)getenv('DB_NAME'))){
    fwrite(STDERR,"La prueba requiere una base temporal sigae_test_*.\n");
    exit(2);
}
require __DIR__.'/../bootstrap.php';

use App\Core\HttpException;
use App\Models\Academic;
use App\Models\Attendance;
use App\Models\StudentQr;

$config=require __DIR__.'/../config/database.php';
$db=new PDO("mysql:host={$config['host']};port={$config['port']};dbname={$config['database']};charset=utf8mb4",$config['username'],$config['password'],$config['options']);
$run=function(string $sql,array $args=[])use($db):int{$s=$db->prepare($sql);$s->execute($args);return (int)$db->lastInsertId();};
$one=function(string $sql,array $args=[])use($db){$s=$db->prepare($sql);$s->execute($args);return $s->fetchColumn();};
$assert=function(bool $condition,string $message):void{if(!$condition)throw new RuntimeException($message);};
$reject=function(callable $operation,string $message):void{
    try{$operation();}catch(HttpException $e){if($e->status===409)return;throw $e;}
    throw new RuntimeException($message);
};
$day=fn(int $offset)=>(new DateTimeImmutable('today'))->modify(sprintf('%+d days',$offset))->format('Y-m-d');
$level=(int)$one("SELECT id FROM niveles WHERE nombre='Secundaria'");
$grade=(int)$one('SELECT id FROM grados WHERE nivel_id=? ORDER BY id LIMIT 1',[$level]);
$section=$run('INSERT INTO secciones (grado_id,nombre) VALUES (?,?)',[$grade,'PR']);
$year=$run('INSERT INTO anios_escolares (anio,fecha_inicio,fecha_fin,estado) VALUES (?,?,?,1)',[(int)date('Y'),$day(-10),$day(10)]);
$run('INSERT INTO secciones_periodos (seccion_id,anio_escolar_id,estado) VALUES (?,?,1)',[$section,$year]);
$person=function(string $name,string $document)use($run):int{return $run('INSERT INTO personas (nombres,apellidos,tipo_documento,numero_documento) VALUES (?,?,?,?)',[$name,'Prueba','PRUEBA',$document]);};
$user=function(string $name,string $role)use($run,$one,$person):int{
    return $run('INSERT INTO usuarios (persona_id,rol_id,username,password_hash,estado) VALUES (?,?,?,?,1)',[$person($name,'TEST-'.$name),(int)$one('SELECT id FROM roles WHERE nombre=?',[$role]),strtolower($name),password_hash('test-only',PASSWORD_DEFAULT)]);
};
$admin=$user('Admin','ADMINISTRADOR');
$aux=$user('Auxiliar','AUXILIAR');
$student=$run('INSERT INTO estudiantes (persona_id,codigo_estudiante,estado) VALUES (?,?,?)',[$person('Estudiante','TEST-EST'),'TEST-001','ACTIVO']);
$enrollment=$run('INSERT INTO matriculas (estudiante_id,seccion_id,anio_escolar_id,fecha_matricula,estado) VALUES (?,?,?,?,?)',[$student,$section,$year,$day(-5).' 08:00:00','MATRICULADO']);
$calendar=[];
foreach([-3,-1,0] as $offset)$calendar[$offset]=$run('INSERT INTO calendario_escolar (anio_escolar_id,fecha,modalidad) VALUES (?,?,?)',[$year,$day($offset),'PRESENCIAL']);
$run('INSERT INTO asistencias (matricula_id,calendario_escolar_id,estado,tipo_registro,registrado_por_usuario_id) VALUES (?,?,?,?,?)',[$enrollment,$calendar[-3],'PRESENTE','MANUAL',$aux]);

$academic=new Academic($db);
$base=['anio_escolar_id'=>$year,'nivel_id'=>$level,'fecha_inicio'=>$day(-2),'fecha_fin'=>$day(2),'hora_entrada'=>'00:00:00','hora_limite_tolerancia'=>'23:58:00','hora_cierre_asistencia'=>'23:59:59'];
$schedule=$academic->save('configuracion_horarios',$base,$admin);
$edit=function(array $changes)use($academic,$admin,$base,&$schedule):array{
    $schedule=$academic->save('configuracion_horarios',array_replace($base,$schedule,$changes,['revision'=>$schedule['revision']]),$admin,(int)$schedule['id']);
    return $schedule;
};
$edit(['fecha_inicio'=>$day(1)]); // Retira la cobertura de hoy sin asistencias.
$assert($academic->dayRules($day(0),$level)['horario']===null,'El escáner debió quedar sin horario durante el recorte.');
$edit(['fecha_inicio'=>$day(-2)]);
$assert($academic->dayRules($day(0),$level)['control_ingreso'],'El escáner no recuperó el horario al ampliar la vigencia.');
$edit(['fecha_fin'=>$day(3)]);
$edit(['fecha_fin'=>$day(2)]);
$reject(fn()=>$edit(['fecha_inicio'=>$day(-3)]),'Se amplió el horario sobre una asistencia previa.');
$reject(fn()=>$academic->save('configuracion_horarios',array_replace($base,['fecha_inicio'=>$day(-4),'fecha_fin'=>$day(-3)]),$admin),'Se creó otro horario sobre una asistencia previa.');
$run('INSERT INTO asistencias (matricula_id,calendario_escolar_id,estado,tipo_registro,registrado_por_usuario_id) VALUES (?,?,?,?,?)',[$enrollment,$calendar[-1],'PRESENTE','MANUAL',$aux]);
$reject(fn()=>$edit(['fecha_inicio'=>$day(0)]),'Se retiró una fecha con asistencia registrada.');
$assert($academic->detail('configuracion_horarios',(int)$schedule['id'])['fecha_inicio']===$day(-2),'El horario cambió tras el rechazo.');

$qr=new StudentQr($db);
$detail=$qr->detail($student);
$issued=$qr->manage($student,'generar',['revision'=>$detail['revision']],$admin);
$assert(is_string($issued['token'])&&str_starts_with($issued['token'],'SIGACE1.'),'No se emitió un QR válido.');
$attendance=new Attendance($db);
$before=$attendance->qrStatus($aux);
$assert($before['habilitado']===true,'El escáner no está habilitado con el horario vigente.');
$operation=['operacion_id'=>'af0c82b4-615a-4f59-8d7a-2035df90c8f1','capturado_en'=>gmdate('Y-m-d\TH:i:s',time()-1).'.000Z'];
$first=$attendance->scanQr($issued['token'],$aux,$operation);
$assert($first['duplicado']===false&&$first['tipo_registro']==='QR','El primer escaneo no registró la asistencia.');
$retry=$attendance->scanQr($issued['token'],$aux,$operation);
$assert(($retry['recuperado']??false)===true&&$retry['asistencia_id']===$first['asistencia_id'],'La relectura no recuperó el mismo registro.');
$duplicate=$attendance->scanQr($issued['token'],$aux);
$assert($duplicate['duplicado']===true,'Un escaneo repetido generó otro registro.');
$stats=$attendance->qrStatistics($aux);
$assert((int)$stats['resumen']['registros']===1,'La estadística del escáner no refleja el ingreso.');
$reject(fn()=>$edit(['fecha_fin'=>$day(-1)]),'Se retiró la fecha de un ingreso QR real.');
$edit(['fecha_fin'=>$day(3)]); // La fecha registrada permanece cubierta.
$assert($attendance->qrStatus($aux)['habilitado']===true,'El escáner dejó de funcionar tras ampliar una fecha libre.');

echo "PASS: MySQL permite mover fechas libres, conserva asistencias y mantiene el escáner QR operativo.\n";

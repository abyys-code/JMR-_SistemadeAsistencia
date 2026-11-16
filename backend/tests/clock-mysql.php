<?php
// Explicitly creates a disposable copy; never writes to the configured source.
require __DIR__.'/../bootstrap.php';
use App\Core\Database;
use App\Models\{Academic,Student,StudentQr,Attendance};
use App\Services\QrCapture;
function ok($value,$label){if(!$value)throw new RuntimeException($label);echo "PASS: $label\n";}
$source=Database::getConnection();$config=require __DIR__.'/../config/database.php';
$snapshot=function(PDO $db){$out=[];foreach(['asistencias','operaciones_qr','matriculas'] as $t){$rows=$db->query("SELECT * FROM `$t` ORDER BY 1")->fetchAll();$out[$t]=hash('sha256',json_encode($rows));}return $out;};
$before=$snapshot($source);
$name='sigae_test_clock_'.date('Ymd_His');$sourceName=$source->query('SELECT DATABASE()')->fetchColumn();
$source->exec("CREATE DATABASE `$name` CHARACTER SET utf8mb4");
$db=new PDO("mysql:host={$config['host']};port={$config['port']};dbname=$name;charset=utf8mb4",$config['username'],$config['password'],$config['options']);
$db->exec('SET FOREIGN_KEY_CHECKS=0');
foreach($source->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN) as $t){$db->exec($source->query("SHOW CREATE TABLE `$t`")->fetch()[ 'Create Table']);$db->exec("INSERT INTO `$t` SELECT * FROM `$sourceName`.`$t`");}
$db->exec('SET FOREIGN_KEY_CHECKS=1');ok($snapshot($db)===$before,'Copia conserva exactamente fechas y horas previas');
for($i=0;$i<2;$i++){$c=new PDO("mysql:host={$config['host']};port={$config['port']};dbname=$name;charset=utf8mb4",$config['username'],$config['password'],$config['options']);ok($c->query('SELECT @@session.time_zone')->fetchColumn()==='-05:00','Nueva conexión PDO fija -05:00');}
$db->beginTransaction();$row=$db->query('SELECT id,fecha_hora_registro,hora_ingreso FROM asistencias LIMIT 1')->fetch();
if($row){$db->prepare("UPDATE asistencias SET fecha_hora_registro='2026-11-15 07:55:00',hora_ingreso='2026-11-15 07:55:00' WHERE id=?")->execute([$row['id']]);$r=$db->query('SELECT fecha_hora_registro,hora_ingreso,UNIX_TIMESTAMP(fecha_hora_registro) AS epoch FROM asistencias WHERE id='.(int)$row['id'])->fetch();ok($r['fecha_hora_registro']===$r['hora_ingreso']&&(int)$r['epoch']===strtotime('2026-11-15 07:55:00 America/Lima'),'TIMESTAMP y DATETIME mantienen 07:55 con instante correcto');}$db->rollBack();
$insert=function($sql,$p=[])use($db){$s=$db->prepare($sql);$s->execute($p);return (int)$db->lastInsertId();};
$accounts=[];foreach(['ADMINISTRADOR','AUXILIAR'] as $role){$p=$insert("INSERT INTO personas(nombres,apellidos,tipo_documento,numero_documento) VALUES (?,'Prueba horaria','PRUEBA',?)",[$role,'CLOCK-'.$role]);$username='clock_'.strtolower($role);$id=$insert('INSERT INTO usuarios(persona_id,rol_id,username,password_hash) SELECT ?,id,?,? FROM roles WHERE nombre=?',[$p,$username,password_hash('RelojPrueba2026',PASSWORD_DEFAULT),$role]);$accounts[$role]=['id'=>$id,'username'=>$username,'password'=>'RelojPrueba2026'];}
$today=date('Y-m-d');$year=App\Services\CurrentSchoolYear::find($db);if(!$year)throw new RuntimeException('La copia necesita un año vigente inequívoco');
$y=(int)$year['id'];$level=(int)$db->query("SELECT id FROM niveles WHERE nombre='Secundaria'")->fetchColumn();$grade=(int)$db->query("SELECT id FROM grados WHERE nivel_id=$level LIMIT 1")->fetchColumn();
$section=$insert("INSERT INTO secciones(grado_id,nombre) VALUES (?,'HORARIO TEST')",[$grade]);$insert('INSERT INTO secciones_periodos(seccion_id,anio_escolar_id,estado) VALUES (?,?,1)',[$section,$y]);
$db->prepare("UPDATE calendario_escolar SET modalidad='PRESENCIAL' WHERE fecha=?")->execute([$today]);if(!$db->query("SELECT COUNT(*) FROM calendario_escolar WHERE fecha='$today'")->fetchColumn())$insert("INSERT INTO calendario_escolar(anio_escolar_id,fecha,modalidad) VALUES (?,?,'PRESENCIAL')",[$y,$today]);
// Only the disposable copy: a whole-day window makes the live demo independent of wall hour.
$db->prepare('DELETE FROM configuracion_horarios WHERE anio_escolar_id=? AND nivel_id=?')->execute([$y,$level]);
$insert("INSERT INTO configuracion_horarios(anio_escolar_id,nivel_id,fecha_inicio,fecha_fin,hora_entrada,hora_limite_tolerancia,hora_cierre_asistencia) VALUES (?,?,?,?,'00:00:00','08:00:00','23:59:59')",[$y,$level,$year['fecha_inicio'],$year['fecha_fin']]);
$students=new Student($db);$qr=new StudentQr($db);$attendance=new Attendance($db);$tokens=[];$ids=[];
foreach([1,2,3] as $n){$s=$students->create(['estudiante'=>['nombres'=>'Reloj '.$n,'apellidos'=>'ESTUDIANTE DE PRUEBA','tipo_documento'=>'DNI','numero_documento'=>'9876500'.$n,'genero'=>'Masculino','tiene_discapacidad'=>0],'matricula'=>['anio_escolar_id'=>$y,'nivel_id'=>$level,'grado_id'=>$grade,'seccion_id'=>$section]]);$sid=$s['estudiante']['id'];$ids[]=$sid;$tokens[]=$qr->manage($sid,'generar',['revision'=>$qr->detail($sid)['revision']],$accounts['ADMINISTRADOR']['id'])['token'];}
$op=['operacion_id'=>'12345678-1234-4123-8123-123456789abc','capturado_en'=>$today.'T12:55:00.000Z'];$received=strtotime($today.' 07:57:00 America/Lima');
$r=$attendance->scanQr($tokens[2],$accounts['AUXILIAR']['id'],$op,$received);ok($r['hora_ingreso']===$today.' 07:55:00'&&$r['estado']==='PRESENTE','Captura 07:55 sincronizada 07:57 conserva puntualidad');
$again=$attendance->scanQr($tokens[2],$accounts['AUXILIAR']['id'],$op,$received+900);ok($again['asistencia_id']===$r['asistencia_id']&&!empty($again['recuperado']),'Idempotencia conserva hora incluso tras expirar ventana');
$stored=$db->query("SELECT capturado_en,recibido_en FROM operaciones_qr WHERE operacion_id='".$op['operacion_id']."'")->fetch();ok(substr($stored['capturado_en'],11)==='07:55:00.000'&&substr($stored['recibido_en'],11)==='07:57:00.000','MySQL conserva captura y recepción distintas sin convertir DATETIME');
foreach([-1,301] as $age){try{QrCapture::validate(['age'=>$age]);throw new RuntimeException('Accepted');}catch(App\Core\HttpException $e){ok($e->status===422,'Captura futura/expirada rechazada');}}
ok($snapshot($source)===$before,'Base original conserva hash de todas sus horas y registros');
$fixture=['database'=>$name,'accounts'=>$accounts,'tokens'=>$tokens,'students'=>$ids,'baseline'=>$before,'source'=>$sourceName];file_put_contents(__DIR__.'/../../.temp/clock-fixture.json',json_encode($fixture));
echo "Copia de prueba: $name\n";

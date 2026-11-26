<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
use App\Models\{Academic,Student,User,Attendance,AttendanceReport};
use App\Services\{StudentImport,ReportWorkbook,ReportPdf};
use App\Core\HttpException;
function check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException($label);echo "PASS: $label\n";}
function rejects(callable $fn,int $status,string $label):void{try{$fn();}catch(HttpException $e){check($e->status===$status,$label);return;}throw new RuntimeException($label);}
function sql(PDO $db,string $file):void{$text=preg_replace('/--[^\r\n]*/','',file_get_contents($file));$text=preg_replace('/CREATE DATABASE.*?;|USE\s+\w+\s*;/is','',$text);foreach(explode(';',$text) as $s)if(trim($s)!=='')$db->exec($s);}
function xlsx(array $rows,bool $withCodes=true):string{
 // Existing fixtures now supply explicit codes; the importer never invents them.
 if($withCodes && !in_array('Codigo',$rows[0],true)){
  $column=array_search('DNI',$rows[0],true);if($column===false)$column=array_search('Documento',$rows[0],true);
  if($column!==false){foreach($rows as $i=>&$row)$row[]=$i===0?'Codigo':$row[$column];unset($row);}
 }

 $file=tempnam(sys_get_temp_dir(),'sigae_xlsx_');$z=new ZipArchive();$z->open($file,ZipArchive::OVERWRITE);$xml='<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
 foreach($rows as $i=>$row){$xml.='<row r="'.($i+1).'">';foreach($row as $j=>$v)$xml.='<c r="'.chr(65+$j).($i+1).'" t="inlineStr"><is><t>'.htmlspecialchars($v,ENT_XML1,'UTF-8').'</t></is></c>';$xml.='</row>';}$xml.='</sheetData></worksheet>';
 $z->addFromString('xl/worksheets/sheet1.xml',$xml);$z->addFromString('xl/workbook.xml','<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Alumnos" sheetId="1" r:id="rId1"/></sheets></workbook>');$z->addFromString('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>');$z->close();return $file;
}
function importFile($importer,$file,$model,$enrollment=null,$preview=true){
 if($preview)return $importer->run($file,$model,$enrollment,true);
 $plan=$importer->run($file,$model,$enrollment,true);
 if($plan['errores']){if(isset($plan['revision']))throw new HttpException('Conflictos de importación.',422,['filas'=>$plan['errores']]);return $plan;}
 return $importer->run($file,$model,$enrollment,false,$plan['revision']);
}
$source=App\Core\Database::getConnection();$config=require __DIR__.'/../config/database.php';
$initial=[];foreach($source->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN) as $t)$initial[$t]=(int)$source->query('SELECT COUNT(*) FROM `'.$t.'`')->fetchColumn();
$name='sigae_test_updates_'.date('Ymd_His').'_'.bin2hex(random_bytes(3));if(!preg_match('/^sigae_test_updates_[a-z0-9_]+$/',$name))exit(1);
$source->exec('CREATE DATABASE `'.$name.'` CHARACTER SET utf8mb4');
$db=new PDO("mysql:host={$config['host']};port={$config['port']};dbname=$name;charset=utf8mb4",$config['username'],$config['password'],$config['options']);
sql($db,__DIR__.'/../../database/sigae_db_actualizada.sql');check(count($db->query('SHOW TABLES')->fetchAll())===22,'SQL completo crea las 22 tablas desde cero');
check((int)$db->query('SELECT COUNT(*) FROM grados')->fetchColumn()===11,'Catálogo fijo: seis grados de Primaria y cinco de Secundaria');
$insert=function(string $q,array $p=[])use($db):int{$s=$db->prepare($q);$s->execute($p);return (int)$db->lastInsertId();};
$accounts=[];foreach(['ADMINISTRADOR','AUXILIAR','DOCENTE'] as $role){$person=$insert('INSERT INTO personas(nombres,apellidos,tipo_documento,numero_documento) VALUES (?,\'Prueba\',\'PRUEBA\',?)',[$role,'USR-'.$role]);$password=bin2hex(random_bytes(16));$id=$insert('INSERT INTO usuarios(persona_id,rol_id,username,password_hash) SELECT ?,id,?,? FROM roles WHERE nombre=?',[$person,'updates_'.strtolower($role),password_hash($password,PASSWORD_DEFAULT),$role]);$accounts[$role]=['id'=>$id,'username'=>'updates_'.strtolower($role),'password'=>$password];}
$admin=$accounts['ADMINISTRADOR']['id'];$aux=$accounts['AUXILIAR']['id'];$teacher=$accounts['DOCENTE']['id'];$academic=new Academic($db);$students=new Student($db);$users=new User($db);$attendance=new Attendance($db);$reports=new AttendanceReport($db);
$today=date('Y-m-d');$year=$academic->save('anios_escolares',['anio'=>(int)date('Y'),'fecha_inicio'=>date('Y').'-01-01','fecha_fin'=>date('Y').'-12-31','estado'=>1],$admin);
$primary=(int)$db->query("SELECT id FROM niveles WHERE nombre='Primaria'")->fetchColumn();$secondary=(int)$db->query("SELECT id FROM niveles WHERE nombre='Secundaria'")->fetchColumn();
rejects(fn()=>$academic->save('configuracion_horarios',['anio_escolar_id'=>$year['id'],'nivel_id'=>$primary,'fecha_inicio'=>$today,'fecha_fin'=>$today,'hora_entrada'=>'07:00','hora_limite_tolerancia'=>'08:00','hora_cierre_asistencia'=>'09:00'],$admin),422,'No se crean horarios de ingreso para Primaria');
$grade=(int)$db->query('SELECT id FROM grados WHERE nivel_id='.$primary.' ORDER BY id LIMIT 1')->fetchColumn();$secGrade=(int)$db->query('SELECT id FROM grados WHERE nivel_id='.$secondary.' ORDER BY id LIMIT 1')->fetchColumn();
$section=$academic->save('secciones',['grado_id'=>$grade,'nombre'=>'A','anio_escolar_id'=>$year['id']],$admin);$other=$academic->save('secciones',['grado_id'=>$grade,'nombre'=>'B','anio_escolar_id'=>$year['id']],$admin);$sec=$academic->save('secciones',['grado_id'=>$secGrade,'nombre'=>'A','anio_escolar_id'=>$year['id']],$admin);
check(count($students->catalog()['secciones_periodos'])===3,'Secciones vinculadas solo al periodo configurado');
rejects(fn()=>$academic->save('niveles',['nombre'=>'Otro'],$admin),403,'Catálogos fijos protegidos en el modelo');
$teacherData=$users->detail($teacher);$userBody=['persona'=>array_intersect_key($teacherData['usuario'],array_flip(['nombres','apellidos','tipo_documento','numero_documento','genero','correo','telefono'])),'username'=>$teacherData['usuario']['username'],'rol_id'=>$teacherData['usuario']['rol_id'],'revision'=>$teacherData['revision'],'tutoria'=>['anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id']]];
$teacherData=$users->update($teacher,$userBody,$admin);check(count($teacherData['tutorias'])===1,'Tutoría de Primaria asignada desde gestión de usuarios');
$enroll=['anio_escolar_id'=>$year['id'],'nivel_id'=>$primary,'grado_id'=>$grade,'seccion_id'=>$section['id']];
$student=['nombres'=>'Juana','apellidos'=>'Alumno Ficticio','tipo_documento'=>'DNI','numero_documento'=>'80000010','genero'=>'Femenino','tiene_discapacidad'=>1,'tipo_discapacidad'=>'Auditiva'];
$first=$students->create(['estudiante'=>$student,'matricula'=>$enroll]);check($first['estudiante']['codigo_estudiante']==='80000010'&&$first['apoderados']===[],'Registro sin apoderado y código interno igual al DNI');
check($students->listing(['discapacidad'=>'1'])['total']===1,'Filtro de discapacidad');
$edit=$students->update($first['estudiante']['id'],['estudiante'=>array_replace($student,['nombres'=>'Juana Editada']),'revision'=>$first['revision']]);check($edit['estudiante']['tiene_discapacidad']==1&&$edit['estudiante']['nombres']==='Juana Editada','Edición conserva discapacidad e historial académico');
$guardian=['nombres'=>'Apoderada','apellidos'=>'Ficticia','numero_documento'=>'80000999','telefono'=>'900000000'];
$second=$students->create(['estudiante'=>array_replace($student,['numero_documento'=>'80000011','tiene_discapacidad'=>null,'tipo_discapacidad'=>null]),'apoderado'=>$guardian,'matricula'=>$enroll]);check(count($second['apoderados'])===1,'Apoderado básico: nombres, apellidos, DNI y teléfono');
rejects(fn()=>$students->create(['estudiante'=>$student,'matricula'=>$enroll]),409,'DNI duplicado rechazado');
$oldSection=$section['id'];$userBody['revision']=$teacherData['revision'];$userBody['tutoria']['seccion_id']=$other['id'];$teacherData=$users->update($teacher,$userBody,$admin);check(count($teacherData['tutorias'])===2&&count(array_filter($teacherData['tutorias'],fn($t)=>$t['finalizado_en']!==null))===1,'Reasignar tutor conserva la asignación anterior finalizada');
$userBody['revision']=$teacherData['revision'];$userBody['tutoria']['seccion_id']=$sec['id'];$teacherData=$users->update($teacher,$userBody,$admin);check(count(array_filter($teacherData['tutorias'],fn($t)=>$t['finalizado_en']===null))===2,'Tutoría de Secundaria permitida sin finalizar Primaria');
$userBody['revision']=$teacherData['revision'];$userBody['tutoria']['seccion_id']=$oldSection;$teacherData=$users->update($teacher,$userBody,$admin);
$day=$academic->save('calendario_escolar',['anio_escolar_id'=>$year['id'],'fecha'=>$today,'modalidad'=>'PRESENCIAL'],$admin);
$list=$attendance->listing(['anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id'],'fecha'=>$today],$teacher);check(count($list['items'])===2&&$list['permisos']['marcar'],'Docente registra sus estudiantes asignados');
rejects(fn()=>$attendance->listing(['anio_escolar_id'=>$year['id'],'seccion_id'=>$other['id'],'fecha'=>$today],$teacher),403,'Docente no consulta secciones ajenas');
$body=['anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id'],'fecha'=>$today,'registros'=>[['matricula_id'=>$first['matriculas'][0]['id'],'estado'=>'FALTA','revision'=>null]]];
rejects(fn()=>$attendance->save($body,$aux),403,'Auxiliar no registra Primaria');
rejects(fn()=>$attendance->listing(['anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id'],'fecha'=>$today],$aux),403,'Auxiliar no consulta Primaria');
$attendance->save($body,$teacher);
$record=array_values(array_filter($attendance->listing(['anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id'],'fecha'=>$today],$teacher)['items'],fn($r)=>(int)$r['matricula_id']===(int)$first['matriculas'][0]['id']))[0];
$justify=['anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id'],'fecha'=>$today,'registros'=>[['matricula_id'=>$first['matriculas'][0]['id'],'estado'=>'JUSTIFICADO','revision'=>$record['revision'],'motivo'=>'Motivo de prueba']]];
$withoutAbsence=$justify;$withoutAbsence['registros'][0]['matricula_id']=$second['matriculas'][0]['id'];$withoutAbsence['registros'][0]['revision']=null;rejects(fn()=>$attendance->save($withoutAbsence,$teacher),409,'Justificación exige falta previamente registrada');
$stale=$justify;$stale['registros'][0]['revision']=str_repeat('0',64);rejects(fn()=>$attendance->save($stale,$teacher),409,'Justificación rechaza revisión desactualizada');
$wrongSection=$justify;$wrongSection['seccion_id']=$other['id'];rejects(fn()=>$attendance->save($wrongSection,$teacher),403,'Docente no justifica en sección no asignada');
rejects(fn()=>$attendance->save(array_replace($justify,['offline_docente'=>true,'propietario_id'=>$teacher]),$teacher),403,'Docente no justifica sin conexión');
$emptyReason=$justify;$emptyReason['registros'][0]['motivo']='';rejects(fn()=>$attendance->save($emptyReason,$teacher),422,'Justificación requiere motivo');
check($attendance->save($justify,$teacher)['guardados']===1,'Docente justifica falta confirmada de Primaria');
check((int)$db->query('SELECT COUNT(*) FROM justificaciones WHERE asistencia_id='.(int)$record['asistencia_id'])->fetchColumn()===1,'Justificación conserva motivo y autor');
check((int)$db->query('SELECT COUNT(*) FROM asistencias')->fetchColumn()===1&&$db->query('SELECT estado_anterior FROM asistencias')->fetchColumn()==='FALTA','Historial de asistencia de Primaria se conserva');
$secStudent=$students->create(['estudiante'=>array_replace($student,['numero_documento'=>'80000012','tiene_discapacidad'=>null,'tipo_discapacidad'=>null]),'matricula'=>['anio_escolar_id'=>$year['id'],'nivel_id'=>$secondary,'grado_id'=>$secGrade,'seccion_id'=>$sec['id']]]);
$scheduleToday=$academic->save('configuracion_horarios',['anio_escolar_id'=>$year['id'],'nivel_id'=>$secondary,'fecha_inicio'=>$today,'fecha_fin'=>$today,'hora_entrada'=>'00:00','hora_limite_tolerancia'=>'00:30','hora_cierre_asistencia'=>'23:59:59'],$admin);
rejects(fn()=>$academic->save('configuracion_horarios',array_replace($scheduleToday,['nivel_id'=>$primary]),$admin,$scheduleToday['id']),422,'No se traslada un horario a Primaria');
$attendance->save(['anio_escolar_id'=>$year['id'],'seccion_id'=>$sec['id'],'fecha'=>$today,'registros'=>[['matricula_id'=>$secStudent['matriculas'][0]['id'],'estado'=>'TARDANZA','hora_ingreso'=>'00:31','revision'=>null]]],$aux);
$secRow=$attendance->listing(['anio_escolar_id'=>$year['id'],'seccion_id'=>$sec['id'],'fecha'=>$today],$teacher)['items'][0];
rejects(fn()=>$attendance->save(['anio_escolar_id'=>$year['id'],'seccion_id'=>$sec['id'],'fecha'=>$today,'registros'=>[['matricula_id'=>$secStudent['matriculas'][0]['id'],'estado'=>'JUSTIFICADO','revision'=>$secRow['revision'],'motivo'=>'Prueba']]],$teacher),403,'Justificación docente no se extiende a Secundaria');
check((int)$db->query('SELECT COUNT(*) FROM asistencias')->fetchColumn()===2,'Docente registra Primaria y auxiliar registra Secundaria');
rejects(fn()=>$academic->save('configuracion_horarios',array_replace($scheduleToday,['hora_limite_tolerancia'=>'00:31']),$admin,$scheduleToday['id']),409,'Horas del horario de hoy protegidas');
if($today<$year['fecha_fin']){
    $tomorrow=date('Y-m-d',strtotime($today.' +1 day'));
    $extended=$academic->save('configuracion_horarios',array_replace($scheduleToday,['fecha_fin'=>$tomorrow]),$admin,$scheduleToday['id']);
    check($extended['fecha_fin']===$tomorrow,'Ampliar extremo futuro conserva asistencia histórica');
    rejects(fn()=>$academic->save('configuracion_horarios',array_replace($extended,['fecha_inicio'=>$tomorrow]),$admin,$extended['id']),409,'No retirar cobertura del día actual');
    rejects(fn()=>$academic->save('configuracion_horarios',$scheduleToday,$admin,$scheduleToday['id']),409,'Revisión obsoleta de horario rechazada');
    rejects(fn()=>$academic->save('configuracion_horarios',array_replace($scheduleToday,['fecha_inicio'=>$tomorrow,'fecha_fin'=>$tomorrow]),$admin),409,'Extremos compartidos se solapan');
    $scheduleToday=$academic->save('configuracion_horarios',array_replace($extended,['fecha_fin'=>$today]),$admin,$extended['id']);
    check($scheduleToday['fecha_fin']===$today&&(int)$db->query('SELECT COUNT(*) FROM asistencias')->fetchColumn()===2,'Reducir extremo futuro conserva asistencias');
}
$auxActor=['rol'=>'AUXILIAR','id'=>$aux];
$scope=\App\Services\AuxiliaryScope::level($db);check($scope===$secondary,'Política resuelve Secundaria');
rejects(fn()=>\App\Services\AuxiliaryScope::student($db,(int)$first['estudiante']['id'],$year['id']),403,'Ficha Primaria denegada');
\App\Services\AuxiliaryScope::student($db,(int)$secStudent['estudiante']['id'],$year['id']);
check(count($students->listing(['anio_escolar_id'=>$year['id']],true)['items'])===1,'Listado auxiliar solo muestra Secundaria');
$db->prepare("UPDATE matriculas SET estado='RETIRADO' WHERE id=?")->execute([$secStudent['matriculas'][0]['id']]);
rejects(fn()=>\App\Services\AuxiliaryScope::student($db,(int)$secStudent['estudiante']['id'],$year['id']),403,'Matrícula secundaria no vigente no autoriza ficha');
check($students->listing(['anio_escolar_id'=>$year['id']],true)['total']===0,'Padrón auxiliar excluye matrícula no vigente');
$db->prepare("UPDATE matriculas SET estado='MATRICULADO' WHERE id=?")->execute([$secStudent['matriculas'][0]['id']]);
check(count($attendance->catalog($aux)['secciones'])===1,'Catálogo auxiliar solo incluye Secundaria');
$filter=['anio_escolar_id'=>$year['id'],'fecha_inicio'=>$today,'fecha_fin'=>$today];$scopedReport=$reports->listing($filter,'detallado',$auxActor);check(count($scopedReport['items'])===1&&count($scopedReport['padron'])===1,'Reporte auxiliar excluye Primaria');$general=$reports->listing($filter);$detail=$reports->listing($filter,'detallado');
check(count(array_filter($detail['items'],fn($r)=>(int)$r['matricula_id']===(int)$first['matriculas'][0]['id']&&$r['motivo_justificacion']==='Motivo de prueba'))===1,'Reporte detallado incluye el motivo de justificación');
check($general['resumen']['registros']===2&&$general['resumen']['estados']['JUSTIFICADO']===1&&$general['resumen']['estados']['FALTA']===0,'Consolidado cuenta el estado actualizado una sola vez');
check(count($detail['matrices'])===2&&count($detail['padron'])===3,'Detalle incluye padrón con alumnos sin registro y sus aulas');
foreach([$general,$detail] as $report){$pdf=(new ReportPdf())->build($report);check(str_starts_with($pdf,'%PDF-1.4')&&str_contains($pdf,'startxref'),'Exportación PDF válida: '.$report['vista']);$bytes=(new ReportWorkbook())->build($report);$tmp=tempnam(sys_get_temp_dir(),'sigae_export_');file_put_contents($tmp,$bytes);$zip=new ZipArchive();check($zip->open($tmp)===true&&$zip->locateName('xl/workbook.xml')!==false,'Excel contiene estructura XLSX: '.$report['vista']);$zip->close();unlink($tmp);}
check($reports->listing($filter+['q'=>'80000012'])['resumen']['registros']===1,'Búsqueda por DNI se aplica al reporte');
$importer=new StudentImport();$file=xlsx([['DNI','Apellidos y nombres','Nivel','Grado','Seccion'],['80000020','Quispe, Pedro','Primaria','1','A'],['80000020','Quispe, Pedro','Primaria','1','A'],['80000021','Vargas, Rosa','Primaria','','A']]);
try{rejects(fn()=>importFile($importer,$file,$students),422,'Importación exige año');$import=importFile($importer,$file,$students,['anio_escolar_id'=>$year['id']],true);check(count($import['errores'])>=1&&$students->listing(['q'=>'80000020'])['total']===0,'Errores de fila impiden toda escritura');}finally{unlink($file);}
$file=xlsx([['Documento','Tipo de documento','Apellidos','Nombres','Nivel','Grado','Seccion'],['000012345678','CE','Prueba','Extranjero','Primaria','1','A']]);
try{$preview=importFile($importer,$file,$students,['anio_escolar_id'=>$year['id']]);check(($preview['acciones']['nuevo']??0)===1&&$students->listing(['q'=>'000012345678'])['total']===0,'Previsualización valida documento extranjero sin persistir');$done=importFile($importer,$file,$students,['anio_escolar_id'=>$year['id']],false);check(($done['acciones']['nuevo']??0)===1,'Confirmación crea identidad y matrícula');$repeat=importFile($importer,$file,$students,['anio_escolar_id'=>$year['id']],false);check(($repeat['acciones']['existente']??0)===1&&$students->listing(['q'=>'000012345678'])['total']===1,'Reimportación es idempotente');}finally{unlink($file);}
$students->deactivate($first['estudiante']['id'],$students->detail($first['estudiante']['id'])['revision']);check($students->listing(['q'=>'80000010'])['total']===0,'Padrón habitual oculta estudiantes inactivos');
rejects(fn()=>$academic->save('secciones',['grado_id'=>$grade,'nombre'=>'A','anio_escolar_id'=>$year['id'],'estado'=>0],$admin,$section['id']),409,'No retirar un aula con matrículas del periodo');
$qrKey=bin2hex(random_bytes(32));putenv('QR_TOKEN_KEY='.$qrKey);$qr=new App\Models\StudentQr($db);$initialQr=$qr->detail($second['estudiante']['id']);$issued=$qr->manage($second['estudiante']['id'],'generar',['revision'=>$initialQr['revision']],$admin);$refreshed=$qr->detail($second['estudiante']['id']);
check($issued['token']===$refreshed['token']&&$issued['qr']['id']===$refreshed['qr']['id'],'Actualizar PNG recupera el QR existente sin cambiar su contenido ni validez');
rejects(fn()=>$qr->manage($second['estudiante']['id'],'regenerar',['revision'=>$refreshed['revision']],$admin),422,'Regeneración retirada de las operaciones permitidas');
$httpImport=xlsx([['DNI','Apellidos y nombres','Nivel','Grado','Seccion'],['82000090','Archivo, Ficticio HTTP','Primaria','1','A']]);copy($httpImport,__DIR__.'/../../.temp/system-import.xlsx');unlink($httpImport);
$future=(int)date('Y')+1;$futureYear=$academic->save('anios_escolares',['anio'=>$future,'fecha_inicio'=>"$future-01-01",'fecha_fin'=>"$future-12-31",'estado'=>1],$admin);
$futureSchedule=$academic->save('configuracion_horarios',['anio_escolar_id'=>$futureYear['id'],'nivel_id'=>$secondary,'fecha_inicio'=>"$future-03-10",'fecha_fin'=>"$future-03-20",'hora_entrada'=>'07:00','hora_limite_tolerancia'=>'08:00','hora_cierre_asistencia'=>'09:00'],$admin);
$futureSchedule=$academic->save('configuracion_horarios',array_replace($futureSchedule,['fecha_inicio'=>"$future-03-05",'fecha_fin'=>"$future-03-25"]),$admin,$futureSchedule['id']);
check($futureSchedule['fecha_inicio']==="$future-03-05"&&$futureSchedule['fecha_fin']==="$future-03-25",'Ampliar ambos extremos futuros');
$futureSchedule=$academic->save('configuracion_horarios',array_replace($futureSchedule,['fecha_inicio'=>"$future-03-10",'fecha_fin'=>"$future-03-20"]),$admin,$futureSchedule['id']);
check($futureSchedule['fecha_inicio']==="$future-03-10"&&$futureSchedule['fecha_fin']==="$future-03-20",'Reducir ambos extremos futuros');
$neighbor=$academic->save('configuracion_horarios',array_replace($futureSchedule,['fecha_inicio'=>"$future-03-21",'fecha_fin'=>"$future-03-30"]),$admin);
rejects(fn()=>$academic->save('configuracion_horarios',array_replace($futureSchedule,['fecha_fin'=>"$future-03-21"]),$admin,$futureSchedule['id']),409,'Edición no invade horario consecutivo');
check($neighbor['fecha_inicio']==="$future-03-21",'Periodos consecutivos permitidos');
check((int)$db->query('SELECT COUNT(*) FROM grados')->fetchColumn()===11,'Nuevo año reutiliza once grados sin duplicarlos');
$catalog=$academic->catalog();$configuration=array_map(fn($g)=>['id'=>$g['id'],'A'=>false,'B'=>false],$catalog['grados']);
// INSERT ... SELECT does not guarantee the same generated grade IDs across engines.
$configuredGrade=array_search($grade,array_map(fn($g)=>(int)$g['id'],$configuration),true);
check($configuredGrade!==false,'La configuración identifica explícitamente el grado de Primaria');
$configuration[$configuredGrade]['B']=true;$configBody=['anio_escolar_id'=>$futureYear['id'],'revision'=>$catalog['revision_secciones'][$futureYear['id']],'grados'=>$configuration];
check($academic->configureSections($configBody,$admin)['actualizadas']===1,'Configuración masiva admite solo B y grados sin secciones');
rejects(fn()=>$academic->configureSections($configBody,$admin),409,'Configuración simultánea obsoleta rechazada');
$configBody['revision']=$academic->catalog()['revision_secciones'][$futureYear['id']];check($academic->configureSections($configBody,$admin)['actualizadas']===0,'Guardar repetidamente es idempotente');
$continuity=xlsx([['DNI','Apellidos y nombres','Nivel','Grado','Seccion'],['80000011','Alumno Ficticio, Juana','Primaria','1','B']]);
try{$r=importFile($importer,$continuity,$students,['anio_escolar_id'=>$futureYear['id']],false);check(($r['acciones']['continuidad']??0)===1&&count($students->detail($second['estudiante']['id'])['matriculas'])===2,'Continuidad reutiliza identidad y conserva matrícula anterior');check($qr->detail($second['estudiante']['id'])['token']===$issued['token'],'Continuidad conserva QR');}finally{unlink($continuity);}

check((int)$db->query('SELECT COUNT(*) FROM matriculas WHERE anio_escolar_id='.$futureYear['id'])->fetchColumn()===1&&(int)$db->query('SELECT COUNT(*) FROM tutorias WHERE anio_escolar_id='.$futureYear['id'])->fetchColumn()===0,'Periodo contiene solo la continuidad importada y no copia tutorías');
check((int)$db->query('SELECT COUNT(*) FROM secciones_periodos WHERE anio_escolar_id='.$year['id'].' AND estado=1')->fetchColumn()===3,'La configuración del año anterior permanece intacta');
rejects(fn()=>$academic->save('secciones',['grado_id'=>$grade,'nombre'=>'C','anio_escolar_id'=>$futureYear['id']],$admin),422,'Secciones fuera de A/B rechazadas');
$currentBody=['anio_escolar_id'=>$year['id'],'revision'=>$academic->catalog()['revision_secciones'][$year['id']],'grados'=>array_map(fn($g)=>['id'=>$g['id'],'A'=>false,'B'=>false],$catalog['grados'])];
rejects(fn()=>$academic->configureSections($currentBody,$admin),409,'Deshabilitación con historial bloqueada sin cambios parciales');
$uniqueConfig=$configBody;$uniqueConfig['revision']=$academic->catalog()['revision_secciones'][$futureYear['id']];$uniqueIndex=array_search((int)$db->query("SELECT id FROM grados WHERE nivel_id=$primary AND nombre LIKE '2%'")->fetchColumn(),array_map(fn($g)=>(int)$g['id'],$uniqueConfig['grados']),true);$uniqueConfig['grados'][$uniqueIndex]['Única']=true;check($academic->configureSections($uniqueConfig,$admin)['actualizadas']===1,'Sección única se configura explícitamente');
$uniqueGrade=$uniqueConfig['grados'][$uniqueIndex]['id'];rejects(fn()=>$academic->save('secciones',['grado_id'=>$uniqueGrade,'nombre'=>'A','anio_escolar_id'=>$futureYear['id']],$admin),409,'No se mezcla sección única con A en el mismo periodo');
$uniqueFile=xlsx([['Documento','Tipo de documento','Apellidos','Nombres','Nivel','Grado'],['000009876543','CE','Prueba','Unica','Primaria','2']]);try{$u=importFile($importer,$uniqueFile,$students,['anio_escolar_id'=>$futureYear['id']],false);check(($u['acciones']['nuevo']??0)===1,'Importación reconoce sección única explícitamente configurada');}finally{unlink($uniqueFile);}

$teacherNow=$users->detail($teacher);$passwordBody=['persona'=>array_intersect_key($teacherNow['usuario'],array_flip(['nombres','apellidos','tipo_documento','numero_documento','genero','correo','telefono'])),'username'=>$teacherNow['usuario']['username'],'rol_id'=>$teacherNow['usuario']['rol_id'],'revision'=>$teacherNow['revision'],'password'=>'abc12','password_confirmation'=>'abc12'];
rejects(fn()=>$users->update($teacher,$passwordBody,$admin),422,'Contraseña de cinco caracteres rechazada');
$passwordBody['password']=$passwordBody['password_confirmation']=str_repeat('á',37);rejects(fn()=>$users->update($teacher,$passwordBody,$admin),422,'Contraseña de más de 72 bytes rechazada');
$passwordBody['password']=$passwordBody['password_confirmation']='Abc123';$users->update($teacher,$passwordBody,$admin);$accounts['DOCENTE']['password']='Abc123';
$hash=$db->query('SELECT password_hash FROM usuarios WHERE id='.$teacher)->fetchColumn();check(password_verify('Abc123',$hash),'Contraseña de seis caracteres aceptada y almacenada como hash');
rejects(fn()=>$attendance->qrStatus($admin),403,'Modelo rechaza control QR del administrador');
(static function(array $context){extract($context);require __DIR__.'/improvements-cases.php';})(get_defined_vars());
(static function(array $context){extract($context);require __DIR__.'/offline-cases.php';})(get_defined_vars());
(static function(array $context){extract($context);require __DIR__.'/import-transition-cases.php';})(get_defined_vars());
$qr->manage($secStudent['estudiante']['id'],'generar',['revision'=>$qr->detail($secStudent['estudiante']['id'])['revision']],$admin);
$fixture=['secondary'=>$secondary,'secondaryStudent'=>$secStudent['estudiante']['id'],'database'=>$name,'qr_key'=>$qrKey,'accounts'=>$accounts,'year'=>$year['id'],'primary'=>$primary,'grade'=>$grade,'section'=>$section['id'],'student'=>$second['estudiante']['id']];
(static function(array $context){extract($context);require __DIR__.'/admin-account-cases.php';})(get_defined_vars());
(static function(array $context){extract($context);require __DIR__.'/qr-levels-cases.php';})(get_defined_vars());
(static function(array $context){extract($context);require __DIR__.'/qr-statistics-cases.php';})(get_defined_vars());
(static function(array $context){extract($context);require __DIR__.'/user-activation-cases.php';})(get_defined_vars());
(static function(array $context){extract($context);require __DIR__.'/import-guardians-cases.php';})(get_defined_vars());
$past=(int)date('Y')-1;
$pastYear=$insert('INSERT INTO anios_escolares(anio,fecha_inicio,fecha_fin,estado) VALUES (?,?,?,0)',[$past,"$past-01-01","$past-12-31"]);
$insert('INSERT INTO secciones_periodos(seccion_id,anio_escolar_id,estado) VALUES (?,?,0)',[$sec['id'],$pastYear]);
$insert('INSERT INTO secciones_periodos(seccion_id,anio_escolar_id,estado) VALUES (?,?,0)',[$section['id'],$pastYear]);
$pastSecondary=$insert("INSERT INTO matriculas(estudiante_id,seccion_id,anio_escolar_id,fecha_matricula,fecha_fin,estado) VALUES (?,?,?,?,?,'RETIRADO')",[$secStudent['estudiante']['id'],$sec['id'],$pastYear,"$past-03-01 00:00:00","$past-07-15"]);
$insert("INSERT INTO matriculas(estudiante_id,seccion_id,anio_escolar_id,fecha_matricula,fecha_fin,estado) VALUES (?,?,?,?,?,'RETIRADO')",[$first['estudiante']['id'],$section['id'],$pastYear,"$past-03-01 00:00:00","$past-07-15"]);
\App\Services\AuxiliaryScope::student($db,(int)$secStudent['estudiante']['id'],$pastYear);
check($students->listing(['anio_escolar_id'=>$pastYear],true)['total']===1,'Auxiliar encuentra matrícula histórica de Secundaria retirada en julio');
check(count($students->detail((int)$secStudent['estudiante']['id'])['matriculas'])===2,'Ficha conserva matrícula histórica retirada junto a la vigente');
rejects(fn()=>\App\Services\AuxiliaryScope::student($db,(int)$first['estudiante']['id'],$pastYear),403,'Matrícula histórica solo en Primaria permanece bloqueada');
$db->prepare('UPDATE matriculas SET fecha_matricula=?,fecha_fin=? WHERE id=?')->execute(["$past-01-01 00:00:00","$past-01-01",$pastSecondary]);
\App\Services\AuxiliaryScope::student($db,(int)$secStudent['estudiante']['id'],$pastYear);
$next=$past+1;
$db->prepare('UPDATE matriculas SET fecha_matricula=?,fecha_fin=? WHERE id=?')->execute(["$next-01-01 00:00:00","$next-01-01",$pastSecondary]);
rejects(fn()=>\App\Services\AuxiliaryScope::student($db,(int)$secStudent['estudiante']['id'],$pastYear),403,'Intervalo fuera del periodo no autoriza historial');
$db->prepare('UPDATE matriculas SET fecha_matricula=?,fecha_fin=? WHERE id=?')->execute(["$past-03-01 00:00:00","$past-07-15",$pastSecondary]);
$insert("INSERT INTO matriculas(estudiante_id,seccion_id,anio_escolar_id,fecha_matricula,fecha_fin,estado) VALUES (?,?,?,?,?,'RETIRADO')",[$secStudent['estudiante']['id'],$sec['id'],$pastYear,"$past-07-16 00:00:00","$past-10-01"]);
check($students->listing(['anio_escolar_id'=>$pastYear],true)['total']===1&&count($students->listing(['anio_escolar_id'=>$pastYear],true)['items'])===1,'Tras dos matrículas de Secundaria en un año el alumno aparece una sola vez');
if(!is_dir(__DIR__.'/../../.temp'))mkdir(__DIR__.'/../../.temp');file_put_contents(__DIR__.'/../../.temp/system-updates.json',json_encode($fixture));
foreach($initial as $t=>$count)check((int)$source->query('SELECT COUNT(*) FROM `'.$t.'`')->fetchColumn()===$count,'Base institucional intacta: '.$t);
echo "Base independiente creada; fixture temporal excluido de Git.\n";


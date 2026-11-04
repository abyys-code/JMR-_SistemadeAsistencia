<?php
use App\Models\User;
// Runs only inside the isolated database created by system-updates.php.
if(!isset($db)||!preg_match('/^sigae_test_updates_[a-z0-9_]+$/',(string)$db->query('SELECT DATABASE()')->fetchColumn()))throw new RuntimeException('Isolated database required');

$teacherCatalog=$attendance->catalog($teacher);
check(count($teacherCatalog['anios'])===1&&(int)$teacherCatalog['anio_vigente_id']===(int)$year['id'],'Docente obtiene solo el año vigente');
rejects(fn()=>$attendance->listing(['anio_escolar_id'=>$futureYear['id'],'fecha'=>$today],$teacher),403,'Docente no consulta otro año manipulando la API');
check(count($attendance->listing(['fecha'=>$today,'seccion_id'=>$section['id']],$teacher)['items'])>0,'Docente consulta su aula sin seleccionar año');
rejects(fn()=>$reports->listing(['anio_escolar_id'=>$futureYear['id'],'fecha_inicio'=>$today,'fecha_fin'=>$today]),403,'Reportes restringidos al año vigente en backend');
check($students->listing(['q'=>'80000011'])['items'][0]['genero']==='Femenino','Sexo incluido en el padrón');

$sharedPerson=$insert("INSERT INTO personas(nombres,apellidos,tipo_documento,numero_documento,genero) VALUES ('Identidad','Compartida','DNI','83000001','Femenino')");
$sharedStudent=$insert("INSERT INTO estudiantes(persona_id,codigo_estudiante,estado) VALUES (?,'83000001','INACTIVO')",[$sharedPerson]);
$sharedGuardian=$insert('INSERT INTO apoderados(persona_id) VALUES (?)',[$sharedPerson]);
$family=$insert("INSERT INTO estudiante_apoderado(estudiante_id,apoderado_id,parentesco,es_principal) VALUES (?,?,'Madre',0)",[$second['estudiante']['id'],$sharedGuardian]);
$sharedUser=$insert("INSERT INTO usuarios(persona_id,rol_id,username,password_hash) SELECT ?,id,'shared_aux',? FROM roles WHERE nombre='AUXILIAR'",[$sharedPerson,password_hash('Initial123',PASSWORD_DEFAULT)]);
$identity=$db->query('SELECT * FROM personas WHERE id='.$sharedPerson)->fetch();
$academicBefore=$db->query('SELECT * FROM estudiantes WHERE id='.$sharedStudent)->fetch();
$familyBefore=$db->query('SELECT * FROM estudiante_apoderado WHERE id='.$family)->fetch();
$oldCredential=User::credentialVersion($users->byId($sharedUser));
$users->archive($sharedUser,['revision'=>$users->detail($sharedUser)['revision']],$admin);
check($db->query('SELECT * FROM estudiantes WHERE id='.$sharedStudent)->fetch()===$academicBefore,'Archivar cuenta no cambia el estado académico');
check((int)$users->person('DNI','83000001')['usuario_estado']===2,'Búsqueda por documento incluye cuenta archivada');
check(count(array_filter($students->detail($second['estudiante']['id'])['apoderados'],fn($a)=>(int)$a['apoderado_id']===$sharedGuardian))===1,'Cuenta archivada no oculta el parentesco');
check($students->guardian('DNI','83000001')['persona_id']==$sharedPerson,'Apoderado se recupera sin depender del estado de su cuenta');
$recovery=$users->detail($sharedUser,false,true);
$reactivate=['persona'=>array_intersect_key($recovery['usuario'],array_flip(['nombres','apellidos','tipo_documento','numero_documento','genero','correo','telefono'])),'revision'=>$recovery['revision'],'username'=>'shared_aux_reactivated','rol_id'=>$recovery['usuario']['rol_id'],'password'=>'Renewed123','password_confirmation'=>'Renewed123'];
$restored=$users->reactivate($sharedUser,$reactivate,$admin);
check((int)$restored['usuario']['id']===$sharedUser&&(int)$restored['usuario']['persona_id']===$sharedPerson,'Reactivación reutiliza cuenta e identidad');
rejects(fn()=>$users->reactivate($sharedUser,$reactivate,$admin),409,'Reactivación repetida con revisión obsoleta rechazada');
check($db->query('SELECT * FROM personas WHERE id='.$sharedPerson)->fetch()===$identity&&$db->query('SELECT * FROM estudiantes WHERE id='.$sharedStudent)->fetch()===$academicBefore&&$db->query('SELECT * FROM estudiante_apoderado WHERE id='.$family)->fetch()===$familyBefore,'Reactivación preserva identidad, estado académico y vínculo familiar');
check(User::credentialVersion($users->byId($sharedUser))!==$oldCredential,'Reactivación invalida credenciales de sesiones anteriores');
$current=$users->setState($sharedUser,['estado'=>false,'revision'=>$restored['revision']],$admin);
$users->setState($sharedUser,['estado'=>true,'revision'=>$current['revision']],$admin);
check($db->query('SELECT * FROM estudiantes WHERE id='.$sharedStudent)->fetch()===$academicBefore,'Desactivar y habilitar cuenta conserva estado académico');
$newBody=$reactivate;unset($newBody['revision']);$newBody['username']='new_aux_from_student';$newBody['persona']=array_replace($newBody['persona'],['numero_documento'=>'83000002']);
$oldPerson=$insert("INSERT INTO personas(nombres,apellidos,tipo_documento,numero_documento,genero) VALUES ('Identidad','Compartida','DNI','83000002','Femenino')");
$insert("INSERT INTO estudiantes(persona_id,codigo_estudiante,estado) VALUES (?,'83000002','ELIMINADO')",[$oldPerson]);
$newAccount=$users->create($newBody,$admin);check((int)$newAccount['usuario']['persona_id']===$oldPerson,'Exalumno archivado puede tener cuenta sin duplicar persona');

$sexBad=$newBody;$sexBad['persona']['numero_documento']='83000003';$sexBad['persona']['genero']='Inventado';$sexBad['username']='invalid_sex';
rejects(fn()=>$users->create($sexBad,$admin),422,'Sexo nuevo inválido rechazado en servidor');

$received=microtime(true);$captureTime=$received-120;
$captureText=DateTimeImmutable::createFromFormat('U.u',sprintf('%.6F',$captureTime))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.v\Z');
$uuid=fn()=>sprintf('%s-%s-4%s-8%s-%s',bin2hex(random_bytes(4)),bin2hex(random_bytes(2)),bin2hex(random_bytes(2))[0].substr(bin2hex(random_bytes(2)),0,2),substr(bin2hex(random_bytes(2)),0,3),bin2hex(random_bytes(6)));
$captureData=['operacion_id'=>$uuid(),'capturado_en'=>$captureText];
$parsed=App\Services\QrCapture::parse($captureData,$received);App\Services\QrCapture::validate($parsed);
$expired=$parsed;$expired['age']=300.001;rejects(fn()=>App\Services\QrCapture::validate($expired),422,'Captura fuera de cinco minutos rechazada');
$boundary=$parsed;$boundary['age']=300;App\Services\QrCapture::validate($boundary);check(true,'Captura en límite de 300 segundos aceptada');
$future=$parsed;$future['age']=-0.001;rejects(fn()=>App\Services\QrCapture::validate($future),422,'Captura futura rechazada');

// Match the current time, with capture before punctual cutoff and receipt after it.
if(date('Y-m-d',(int)$captureTime)===$today){
    $db->prepare('UPDATE configuracion_horarios SET hora_limite_tolerancia=? WHERE anio_escolar_id=? AND nivel_id=?')->execute([date('H:i:s',(int)($received-60)),$year['id'],$secondary]);
    $capturedStudent=$students->create(['estudiante'=>array_replace($student,['numero_documento'=>'83000010']),'matricula'=>['anio_escolar_id'=>$year['id'],'nivel_id'=>$secondary,'grado_id'=>$secGrade,'seccion_id'=>$sec['id']]]);
    $initial=$qr->detail($capturedStudent['estudiante']['id']);$emitted=$qr->manage($capturedStudent['estudiante']['id'],'generar',['revision'=>$initial['revision']],$admin);
    $captured=$attendance->scanQr($emitted['token'],$aux,$captureData,$received);
    check($captured['estado']==='PRESENTE'&&!$captured['duplicado'],'Latencia no convierte captura puntual en tardanza');
    $replay=$attendance->scanQr($emitted['token'],$aux,$captureData,$received+600);
    check($replay['asistencia_id']===$captured['asistencia_id']&&!empty($replay['recuperado']),'Respuesta perdida se recupera fuera de ventana sin insertar otra asistencia');
    $different=$captureData;$different['capturado_en']=date('Y-m-d\TH:i:s',0).'.000Z';
    rejects(fn()=>$attendance->scanQr($emitted['token'],$aux,$different,$received),409,'Misma operación no admite otro timestamp');
    $duplicate=$attendance->scanQr($emitted['token'],$aux,['operacion_id'=>$uuid(),'capturado_en'=>$captureText],$received);
    check($duplicate['duplicado']&&$duplicate['asistencia_id']===$captured['asistencia_id'],'Otra lectura del mismo QR no duplica ni reclasifica');
    $stored=$db->query('SELECT * FROM operaciones_qr WHERE asistencia_id='.(int)$captured['asistencia_id'])->fetchAll();check(count($stored)===2,'Operaciones conservan captura y recepción con resultado persistente');
}

$sheet=$students->sheet($second['estudiante']['id']);$pdf=App\Services\DirectoryPdf::student($sheet);
check(str_starts_with($pdf,'%PDF-1.4')&&str_contains($pdf,'FICHA INDIVIDUAL'),'Ficha PDF generada desde datos existentes');
$directory=$users->directory([],false);$pdf=App\Services\DirectoryPdf::users($directory,false);
check(str_starts_with($pdf,'%PDF-1.4')&&str_contains($pdf,'DIRECTORIO'),'Directorio PDF generado desde base de datos');
file_put_contents(__DIR__.'/../../.temp/ficha-test.pdf',App\Services\DirectoryPdf::student($sheet));
file_put_contents(__DIR__.'/../../.temp/directorio-test.pdf',$pdf);

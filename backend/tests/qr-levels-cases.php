<?php
// Included only by system-updates.php inside its disposable database.
if(!preg_match('/^sigae_test_updates_/',(string)$db->query('SELECT DATABASE()')->fetchColumn()))throw new RuntimeException('Isolated DB required');
$received=microtime(true);$captureText=gmdate('Y-m-d\TH:i:s',time()-120).'.000Z';$uuid=fn()=>bin2hex(random_bytes(4)).'-'.bin2hex(random_bytes(2)).'-4'.bin2hex(random_bytes(2))[0].'ab-8abc-'.bin2hex(random_bytes(6));
$priorSchedule=$db->query('SELECT * FROM configuracion_horarios WHERE anio_escolar_id='.(int)$year['id'].' AND nivel_id='.$primary)->fetchAll();
$db->prepare('INSERT INTO configuracion_horarios(anio_escolar_id,nivel_id,fecha_inicio,fecha_fin,hora_entrada,hora_limite_tolerancia,hora_cierre_asistencia) VALUES (?,?,?,?,?,?,?)')->execute([$year['id'],$primary,$today,$today,'00:00:00',date('H:i:s',time()-60),'23:59:59']);
$legacyId=(int)$db->lastInsertId();$legacy=$academic->detail('configuracion_horarios',$legacyId);
check($academic->save('configuracion_horarios',$legacy,$admin,$legacyId)['id']===$legacy['id'],'Horario previo de Primaria se conserva compatible');
$rules=$academic->dayRules($today,$primary);check($rules['control_ingreso']&&!$rules['cierre_automatico_configurado']&&$rules['registro_manual'],'Primaria habilita ingreso QR sin cerrar listas docentes');
$newQrStudent=$students->create(['estudiante'=>array_replace($student,['numero_documento'=>'83900001']),'matricula'=>$enroll]);$sid=$newQrStudent['estudiante']['id'];$mid=$newQrStudent['matriculas'][0]['id'];
$issue=$qr->manage($sid,'generar',['revision'=>$qr->detail($sid)['revision']],$admin);
$op=['operacion_id'=>$uuid(),'capturado_en'=>$captureText];
try{$attendance->scanQr($issue['token'],$aux,$op,$received);throw new RuntimeException('QR Primaria aceptado');}catch(\App\Core\HttpException $e){check($e->status===422&&($e->errors['codigo']??'')==='NIVEL_PRIMARIA','QR Primaria se rechaza con código compatible con la cola');}
check((int)$db->query('SELECT COUNT(*) FROM asistencias WHERE matricula_id='.$mid)->fetchColumn()===0,'QR Primaria no registra asistencia');
check(count($attendance->searchEntry(['q'=>'83900001'],$aux)['items'])===0,'Búsqueda del lector excluye Primaria');
$state=$attendance->qrStatus($aux);check(count($state['niveles'])===1&&strtolower($state['niveles'][0]['nombre'])==='secundaria','Estación solo publica Secundaria');
$body=['seccion_id'=>$section['id'],'fecha'=>$today,'registros'=>[['matricula_id'=>$mid,'estado'=>'PRESENTE','revision'=>null]]];
check($attendance->save($body,$teacher)['guardados']===1,'Docente sigue registrando Primaria');
$db->exec('DELETE FROM configuracion_horarios WHERE anio_escolar_id='.(int)$year['id'].' AND nivel_id='.$primary);
check(!$academic->dayRules($today,$primary)['control_ingreso'],'Primaria sin horario no hereda el de Secundaria');

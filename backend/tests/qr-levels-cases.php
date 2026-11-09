<?php
// Included only by system-updates.php inside its disposable database.
if(!preg_match('/^sigae_test_updates_/',(string)$db->query('SELECT DATABASE()')->fetchColumn()))throw new RuntimeException('Isolated DB required');
$received=microtime(true);$captureText=gmdate('Y-m-d\TH:i:s',time()-120).'.000Z';$uuid=fn()=>bin2hex(random_bytes(4)).'-'.bin2hex(random_bytes(2)).'-4'.bin2hex(random_bytes(2))[0].'ab-8abc-'.bin2hex(random_bytes(6));
$priorSchedule=$db->query('SELECT * FROM configuracion_horarios WHERE anio_escolar_id='.(int)$year['id'].' AND nivel_id='.$primary)->fetchAll();
$academic->save('configuracion_horarios',['anio_escolar_id'=>$year['id'],'nivel_id'=>$primary,'fecha_inicio'=>$today,'fecha_fin'=>$today,'hora_entrada'=>'00:00','hora_limite_tolerancia'=>date('H:i:s',time()-60),'hora_cierre_asistencia'=>'23:59:59'],$admin);
$rules=$academic->dayRules($today,$primary);check($rules['control_ingreso']&&!$rules['cierre_automatico_configurado']&&$rules['registro_manual'],'Primaria habilita ingreso QR sin cerrar listas docentes');
$newQrStudent=$students->create(['estudiante'=>array_replace($student,['numero_documento'=>'83900001']),'matricula'=>$enroll]);$sid=$newQrStudent['estudiante']['id'];$mid=$newQrStudent['matriculas'][0]['id'];
$issue=$qr->manage($sid,'generar',['revision'=>$qr->detail($sid)['revision']],$admin);
$op=['operacion_id'=>$uuid(),'capturado_en'=>$captureText];$registered=$attendance->scanQr($issue['token'],$aux,$op,$received);
check(!$registered['duplicado']&&$registered['estado']==='PRESENTE','QR Primaria clasifica por horario propio y captura');
$getRow=fn()=>array_values(array_filter($attendance->listing(['seccion_id'=>$section['id'],'fecha'=>$today],$teacher)['items'],fn($r)=>(int)$r['matricula_id']===$mid))[0];
$raw=fn()=>$db->query('SELECT * FROM asistencias WHERE matricula_id='.$mid)->fetch();$before=$raw();$row=$getRow();
$body=['seccion_id'=>$section['id'],'fecha'=>$today,'registros'=>[['matricula_id'=>$mid,'estado'=>'FALTA','revision'=>$row['revision']]]];
$attendance->save($body,$teacher);$after=$raw();check($after['estado_anterior']==='PRESENTE'&&$after['hora_ingreso']===$before['hora_ingreso']&&$after['tipo_registro']==='QR'&&$after['registrado_por_usuario_id']===$before['registrado_por_usuario_id'],'Corrección docente de QR conserva ingreso, autor y estado anterior');
rejects(fn()=>$attendance->save($body,$teacher),409,'Revisión docente obsoleta no sobrescribe QR corregido');
$off=$body+['offline_docente'=>true,'propietario_id'=>$teacher];$off['registros'][0]['revision']=null;$off['registros'][0]['estado']='PRESENTE';rejects(fn()=>$attendance->save($off,$teacher),409,'Offline divergente conserva estado servidor');
$off['registros'][0]['estado']='FALTA';check($attendance->save($off,$teacher)['guardados']===0&&$raw()===$after,'Offline coincidente confirma sin alterar QR');
$duplicate=$attendance->scanQr($issue['token'],$aux,['operacion_id'=>$uuid(),'capturado_en'=>$captureText],$received);check($duplicate['duplicado']&&$raw()===$after,'QR posterior no reemplaza falta docente');
$body['registros'][0]['revision']=$getRow()['revision'];$body['registros'][0]['estado']='JUSTIFICADO';rejects(fn()=>$attendance->save($body,$teacher),403,'Docente no introduce justificación');
$auxRow=array_values(array_filter($attendance->listing(['anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id'],'fecha'=>$today],$aux)['items'],fn($r)=>(int)$r['matricula_id']===$mid))[0];$body['anio_escolar_id']=$year['id'];$body['registros'][0]['revision']=$auxRow['revision'];$body['registros'][0]['motivo']='Ensayo';$attendance->save($body,$aux);
$body['registros'][0]['estado']='PRESENTE';$body['registros'][0]['revision']=$getRow()['revision'];rejects(fn()=>$attendance->save($body,$teacher),409,'Justificación de QR protegida');
check(count($attendance->searchEntry(['q'=>'83900001'],$aux)['items'])===1,'Búsqueda del lector incluye Primaria');
$state=$attendance->qrStatus($aux);check(count($state['niveles'])===2&&$state['habilitado'],'Estado publica ventanas propias de los dos niveles');
check((int)$db->query('SELECT COUNT(*) FROM asistencias WHERE matricula_id='.$mid)->fetchColumn()===1,'Convivencia conserva una fila por matrícula/jornada');
$db->exec('DELETE FROM configuracion_horarios WHERE anio_escolar_id='.(int)$year['id'].' AND nivel_id='.$primary);
check(!$academic->dayRules($today,$primary)['control_ingreso'],'Primaria sin horario no hereda el de Secundaria');

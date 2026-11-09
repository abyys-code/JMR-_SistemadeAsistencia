<?php
// Included only by the isolated fixture suite; never touches institutional rows.
$offlineStudent=$students->create(['estudiante'=>array_replace($student,['numero_documento'=>'82345671','tiene_discapacidad'=>null,'tipo_discapacidad'=>null]),'matricula'=>$enroll]);
$offBody=['offline_docente'=>true,'propietario_id'=>$teacher,'anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id'],'fecha'=>$today,'registros'=>[['matricula_id'=>$offlineStudent['matriculas'][0]['id'],'estado'=>'PRESENTE','revision'=>null]]];
check($attendance->save($offBody,$teacher)['guardados']===1,'Offline docente guarda Primaria con reglas actuales');
$before=$db->query('SELECT * FROM asistencias WHERE matricula_id='.$offlineStudent['matriculas'][0]['id'])->fetch();
check($attendance->save($offBody,$teacher)['guardados']===0,'Respuesta perdida: reintento offline confirma sin insertar ni actualizar');
check($db->query('SELECT * FROM asistencias WHERE matricula_id='.$offlineStudent['matriculas'][0]['id'])->fetch()===$before,'Reintento conserva fechas, autor e historial');
$offBody['propietario_id']=$aux;rejects(fn()=>$attendance->save($offBody,$teacher),403,'Offline rechaza cambio de cuenta');$offBody['propietario_id']=$teacher;
rejects(fn()=>$attendance->save($offBody,$aux),403,'Marca offline no modifica permisos de la auxiliar');
$row=array_values(array_filter($attendance->listing(['anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id'],'fecha'=>$today],$aux)['items'],fn($r)=>(int)$r['matricula_id']===(int)$offlineStudent['matriculas'][0]['id']))[0];
$correction=$offBody;unset($correction['offline_docente'],$correction['propietario_id']);$correction['registros'][0]['revision']=$row['revision'];$correction['registros'][0]['estado']='FALTA';$attendance->save($correction,$aux);
rejects(fn()=>$attendance->save($offBody,$teacher),409,'Offline no sobrescribe corrección de auxiliar');
$row=array_values(array_filter($attendance->listing(['anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id'],'fecha'=>$today],$aux)['items'],fn($r)=>(int)$r['matricula_id']===(int)$offlineStudent['matriculas'][0]['id']))[0];
$correction['registros'][0]=['matricula_id'=>$row['matricula_id'],'revision'=>$row['revision'],'estado'=>'JUSTIFICADO','motivo'=>'FUT ficticio'];$attendance->save($correction,$aux);
rejects(fn()=>$attendance->save($offBody,$teacher),409,'Offline conserva justificación posterior');

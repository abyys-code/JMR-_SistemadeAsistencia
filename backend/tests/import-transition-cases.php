<?php
// Ejecutado por system-updates.php exclusivamente en su base ficticia.
$headers=['DNI','Apellidos','Nombres','Nivel','Grado','Seccion'];
$row=['83500001','Ensayo','Estudiante Uno','Primaria','1','A'];
$runImport=function(array $rows,int $period,bool $preview=false)use($headers,$importer,$students){$file=xlsx([$headers,...$rows]);try{return importFile($importer,$file,$students,['anio_escolar_id'=>$period],$preview);}finally{unlink($file);}};
$snapshot=function()use($db){$out=[];foreach(['personas','estudiantes','matriculas','asistencias','justificaciones','codigos_qr'] as $table)$out[$table]=$db->query('SELECT * FROM '.$table.' ORDER BY id')->fetchAll();return $out;};
$new=$runImport([$row],$year['id']);check(($new['acciones']['nuevo']??0)===1,'Importación T3: estudiante nuevo');
$id=(int)$students->listing(['q'=>'83500001'])['items'][0]['id'];$detail=$students->detail($id);$matricula=$detail['matriculas'][0]['id'];
$attendance->save(['anio_escolar_id'=>$year['id'],'seccion_id'=>$section['id'],'fecha'=>$today,'registros'=>[['matricula_id'=>$matricula,'estado'=>'FALTA','revision'=>null]]],$teacher);
$before=$snapshot();$repeat=$runImport([$row],$year['id']);check(($repeat['acciones']['existente']??0)===1&&$snapshot()===$before,'Importación T3: mismo Excel no duplica ni cambia historial');
foreach([1=>'Apellido cambiado',2=>'Nombre cambiado'] as $column=>$value){$changed=$row;$changed[$column]=$value;rejects(fn()=>$runImport([$changed],$year['id']),422,'Importación T3: discrepancia de identidad rechazada');check($snapshot()===$before,'Importación T3: rechazo conserva todas las tablas');}
$changed=$row;$changed[5]='B';rejects(fn()=>$runImport([$changed],$year['id']),422,'Importación T3: cambio de sección en mismo año rechazado');check($snapshot()===$before,'Importación T3: matrícula anterior intacta');
$changed=$row;$changed[0]='83500002';$preview=$runImport([$changed],$year['id'],true);check(($preview['acciones']['nuevo']??0)===1&&$snapshot()===$before,'Importación T3: DNI distinto se propone como nuevo; preview no escribe');
$nextRow=$row;$nextRow[4]='2';$nextRow[5]='Única';
$oldMatriculas=$db->query('SELECT * FROM matriculas WHERE anio_escolar_id='.$year['id'].' ORDER BY id')->fetchAll();$oldAttendance=$db->query('SELECT * FROM asistencias ORDER BY id')->fetchAll();
$next=$runImport([$nextRow],$futureYear['id']);check(($next['acciones']['continuidad']??0)===1,'Importación T3: siguiente año crea continuidad en segundo grado');
$newEnrollment=$db->query('SELECT m.*,g.nombre AS grado,s.nombre AS seccion FROM matriculas m JOIN secciones s ON s.id=m.seccion_id JOIN grados g ON g.id=s.grado_id WHERE m.estudiante_id='.$id.' AND m.anio_escolar_id='.$futureYear['id'])->fetch();
check((int)$newEnrollment['estudiante_id']===$id&&(int)$newEnrollment['grado']===2&&$newEnrollment['seccion']==='Única','Importación T3: MySQL conserva identidad y asigna nuevo grado/sección');
check($db->query('SELECT * FROM matriculas WHERE anio_escolar_id='.$year['id'].' ORDER BY id')->fetchAll()===$oldMatriculas&&$db->query('SELECT * FROM asistencias ORDER BY id')->fetchAll()===$oldAttendance,'Importación T3: cambio de año conserva matrículas y asistencias exactas');
$additional=['83500003','Ensayo','Estudiante Adicional','Primaria','2','Única'];$beforeAbsent=$students->detail($id);$runImport([$additional],$futureYear['id']);check($students->detail($id)===$beforeAbsent,'Importación T3: ausente del nuevo Excel no se retira ni pierde historial');
$before=$snapshot();$invalid=$additional;$invalid[0]='83500004';$invalid[2]='';$result=$runImport([$invalid],$futureYear['id'],true);check(count($result['errores'])===1&&$snapshot()===$before,'Importación T3: datos incompletos no escriben');
$result=$runImport([$additional,$additional],$futureYear['id']);check(!$result['errores']&&$snapshot()===$before,'Importación T3: duplicado idéntico se informa sin duplicar');
$fresh=['83500005','Ensayo','Estudiante Revertido','Primaria','2','Única'];$conflict=$nextRow;$conflict[2]='Nombre incompatible';rejects(fn()=>$runImport([$fresh,$conflict],$futureYear['id']),422,'Importación T3: conflicto después de fila nueva revierte lote completo');check($snapshot()===$before,'Importación T3: rollback comprobado directamente en MySQL');
$beforeCorrection=$students->detail($id);$history=$db->query('SELECT * FROM asistencias WHERE matricula_id='.$matricula)->fetchAll();
$identity=array_intersect_key($beforeCorrection['estudiante'],array_flip(['nombres','apellidos','tipo_documento','numero_documento','genero','correo','telefono']));$identity['numero_documento']='83500006';
$corrected=$students->update($id,['estudiante'=>$identity,'revision'=>$beforeCorrection['revision']]);
check((int)$corrected['estudiante']['id']===$id&&(int)$corrected['estudiante']['persona_id']===(int)$beforeCorrection['estudiante']['persona_id']&&$corrected['matriculas']===$beforeCorrection['matriculas']&&$db->query('SELECT * FROM asistencias WHERE matricula_id='.$matricula)->fetchAll()===$history,'Corrección explícita de DNI conserva identidad, matrículas y asistencia');
$correctedRow=$nextRow;$correctedRow[0]='83500006';$countBefore=$snapshot();$result=$runImport([$correctedRow],$futureYear['id']);check(($result['acciones']['existente']??0)===1&&$snapshot()===$countBefore,'Excel con DNI corregido reconoce la misma matrícula sin duplicar');

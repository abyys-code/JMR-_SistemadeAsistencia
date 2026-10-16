<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
use App\Models\Academic;
use App\Core\HttpException;
$file=__DIR__.'/../../.temp/student-tests/fixture.json';$fixture=json_decode(file_get_contents($file),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database']??''))exit(1);
putenv('DB_NAME='.$fixture['database']);$db=App\Core\Database::getConnection();$model=new Academic($db);$admin=$fixture['accounts']['ADMINISTRADOR']['id'];$c=$fixture['catalog'];
function check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException($label);echo "PASS: $label\n";}
function rejects(callable $fn,int $status,string $label):void{try{$fn();}catch(HttpException $e){check($e->status===$status,$label);return;}throw new RuntimeException($label);}
$secondary=$model->save('niveles',['nombre'=>'Secundaria'],$admin);
$day=['anio_escolar_id'=>$c['year'],'fecha'=>date('Y').'-06-15','modalidad'=>'PRESENCIAL','descripcion'=>'Prueba aislada'];
$created=$model->save('calendario_escolar',$day,$admin);
check(count($model->listing('calendario_escolar',['anio_escolar_id'=>$c['year'],'mes'=>date('Y').'-06'])['items'])===1,'Registro y consulta de jornada por año y mes');
rejects(fn()=>$model->save('calendario_escolar',$day,$admin),409,'Fecha de calendario duplicada rechazada');
rejects(fn()=>$model->save('calendario_escolar',array_replace($day,['fecha'=>date('Y').'-02-30']),$admin),422,'Fecha imposible rechazada');
rejects(fn()=>$model->save('calendario_escolar',array_replace($day,['fecha'=>'2199-01-01']),$admin),422,'Jornada fuera del periodo rechazada');
rejects(fn()=>$model->save('calendario_escolar',array_replace($day,['modalidad'=>'OTRA']),$admin),422,'Modalidad desconocida rechazada');
$schedule=['anio_escolar_id'=>$c['year'],'nivel_id'=>$secondary['id'],'fecha_inicio'=>date('Y').'-06-01','fecha_fin'=>date('Y').'-06-30','hora_entrada'=>'07:21','hora_limite_tolerancia'=>'07:48','hora_cierre_asistencia'=>'10:32'];
$saved=$model->save('configuracion_horarios',$schedule,$admin);
check($saved['hora_entrada']==='07:21:00','Horario configurable sin constantes de hora');
rejects(fn()=>$model->save('configuracion_horarios',$schedule,$admin),409,'Horario solapado rechazado');
rejects(fn()=>$model->save('configuracion_horarios',array_replace($schedule,['hora_entrada'=>'08:00']),$admin),422,'Inicio posterior al límite rechazado');
rejects(fn()=>$model->save('configuracion_horarios',array_replace($schedule,['hora_cierre_asistencia'=>'07:48']),$admin),422,'Cierre no posterior al límite rechazado');
rejects(fn()=>$model->save('configuracion_horarios',array_replace($schedule,['hora_entrada'=>'25:00']),$admin),422,'Hora inválida rechazada');
rejects(fn()=>$model->save('configuracion_horarios',array_replace($schedule,['fecha_fin'=>'2199-01-01']),$admin),422,'Vigencia fuera del año rechazada');
$edited=$model->save('configuracion_horarios',array_merge($schedule,['hora_entrada'=>'07:20','revision'=>$saved['revision']]),$admin,$saved['id']);check($edited['hora_entrada']==='07:20:00','Edición de horario sin asistencias');
$rules=$model->dayRules($day['fecha'],$secondary['id']);check($rules['control_ingreso']&&$rules['cierre_automatico_configurado']&&$rules['horario']['hora_cierre_asistencia']==='10:32:00','Reglas presenciales usan el horario vigente real');
$virtual=$model->save('calendario_escolar',array_merge($day,['modalidad'=>'VIRTUAL','revision'=>$created['revision']]),$admin,$created['id']);
$rules=$model->dayRules($day['fecha'],$secondary['id']);check($rules['registro_manual']&&!$rules['control_ingreso']&&!$rules['cierre_automatico_configurado'],'Virtual habilita registro manual sin cierre automático');
$rules=$model->dayRules($day['fecha'],$fixture['academic']['level']);check($rules['registro_manual']&&!$rules['cierre_automatico_configurado'],'Virtual también manual en Primaria');
$off=$model->save('calendario_escolar',array_merge($day,['modalidad'=>'SIN_CLASES','revision'=>$virtual['revision']]),$admin,$created['id']);
$rules=$model->dayRules($day['fecha'],$secondary['id']);check(!$rules['registro_manual']&&!$rules['control_ingreso']&&!$rules['cierre_automatico_configurado'],'Sin clases deshabilita asistencia y faltas');
$rules=$model->dayRules(date('Y').'-06-16',$secondary['id']);check(!$rules['configurada']&&!$rules['cierre_automatico_configurado'],'Sin calendario no se presupone jornada ordinaria');
$old=$db->query('SELECT calendario_escolar_id FROM asistencias LIMIT 1')->fetchColumn();
if($old){$record=$model->detail('calendario_escolar',(int)$old);rejects(fn()=>$model->save('calendario_escolar',array_merge($record,['modalidad'=>'SIN_CLASES']),$admin,(int)$old),409,'Modalidad con asistencias conserva historial');}
$target=$db->query('SELECT c.fecha,g.nivel_id,c.anio_escolar_id FROM asistencias a JOIN calendario_escolar c ON c.id=a.calendario_escolar_id JOIN matriculas m ON m.id=a.matricula_id JOIN secciones s ON s.id=m.seccion_id JOIN grados g ON g.id=s.grado_id LIMIT 1')->fetch();
if($target){$hist=$model->save('configuracion_horarios',array_replace($schedule,['nivel_id'=>$target['nivel_id'],'anio_escolar_id'=>$target['anio_escolar_id'],'fecha_inicio'=>$target['fecha'],'fecha_fin'=>$target['fecha']]),$admin);rejects(fn()=>$model->save('configuracion_horarios',array_merge($hist,['hora_entrada'=>'07:19']),$admin,$hist['id']),409,'Horario con asistencias no se reinterpreta');}
rejects(fn()=>$model->save('configuracion_horarios',$schedule,$fixture['accounts']['AUXILIAR']['id']),403,'Auxiliar sin permisos para horarios');
check($model->detail('calendario_escolar',$off['id'])['modalidad']==='SIN_CLASES','Persistencia de modalidad al consultar nuevamente');

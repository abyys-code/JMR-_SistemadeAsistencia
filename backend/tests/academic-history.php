<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
$fixture=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database']??''))exit(1);
putenv('DB_NAME='.$fixture['database']);$db=App\Core\Database::getConnection();$model=new App\Models\Academic();
$actor=$fixture['accounts']['ADMINISTRADOR']['id'];$teacher=$fixture['accounts']['DOCENTE']['id'];$a=$fixture['academic'];$year=$fixture['catalog']['year'];
$course=$model->save('cursos',['nombre'=>'Historial '.bin2hex(random_bytes(4)),'nivel_id'=>$a['level']],$actor);
$section=$model->save('secciones',['nombre'=>bin2hex(random_bytes(3)),'grado_id'=>$a['grade']],$actor);
$other=(int)$db->query("SELECT u.id FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE UPPER(r.nombre)='DOCENTE' AND u.estado=1 AND u.id<>$teacher LIMIT 1")->fetchColumn();
if(!$other)throw new RuntimeException('Run users-mysql before history tests');
$in=['usuario_id'=>$teacher,'curso_id'=>$course['id'],'seccion_id'=>$section['id'],'anio_escolar_id'=>$year];
$first=$model->save('asignaciones_docentes',$in,$actor);$second=$model->save('asignaciones_docentes',array_replace($in,['usuario_id'=>$other]),$actor);
if($first['id']===$second['id'])throw new RuntimeException('Teacher duplicate');echo "PASS: varios docentes comparten curso, sección y año sin duplicar cuentas.\n";
try{$model->save('asignaciones_docentes',array_merge($in,['usuario_id'=>$other,'revision'=>$first['revision']]),$actor,$first['id']);throw new RuntimeException('Expected conflict');}catch(App\Core\HttpException $e){if($e->status!==409)throw $e;}
if($model->detail('asignaciones_docentes',$first['id'])['finalizado_en']!==null)throw new RuntimeException('Rollback failed');echo "PASS: reemplazo duplicado revierte finalización de la asignación anterior.\n";
$dashboard=new App\Models\Dashboard();$user=['id'=>$teacher,'rol'=>'DOCENTE'];$before=$dashboard->summary($user);
if(!in_array($section['id'],array_column($before['secciones'],'id')))throw new RuntimeException('Teacher scope missing');
$model->finish($first['id'],['revision'=>$first['revision']],$actor);$after=$dashboard->summary($user);
if(in_array($section['id'],array_column($after['secciones'],'id')))throw new RuntimeException('Finished scope remains');
if($model->detail('asignaciones_docentes',$second['id'])['finalizado_en']!==null)throw new RuntimeException('Other teacher changed');
echo "PASS: dashboard retira la sección finalizada sin alterar al otro docente ni borrar el historial.\n";
$db->prepare('INSERT INTO horarios_clase (asignacion_docente_id,dia_semana,hora_inicio,hora_fin) VALUES (?,1,?,?)')->execute([$second['id'],'07:00','08:00']);
try{$model->save('asignaciones_docentes',array_merge($in,['revision'=>$second['revision']]),$actor,$second['id']);throw new RuntimeException('Expected schedule conflict');}catch(App\Core\HttpException $e){if($e->status!==409)throw $e;}
$model->finish($second['id'],['revision'=>$second['revision']],$actor);
$s=$db->prepare('SELECT COUNT(*) FROM horarios_clase WHERE asignacion_docente_id=?');$s->execute([$second['id']]);if((int)$s->fetchColumn()!==1)throw new RuntimeException('Schedule removed');
echo "PASS: finalización conserva horarios y edición no los transfiere silenciosamente.\n";

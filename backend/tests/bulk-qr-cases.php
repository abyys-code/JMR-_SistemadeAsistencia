<?php
if(PHP_SAPI!=='cli')exit;
$fixture=json_decode(file_get_contents(__DIR__.'/../../.temp/system-updates.json'),true);
if(!preg_match('/^sigae_test_updates_[a-z0-9_]+$/',$fixture['database']??''))throw new RuntimeException('Solo fixture aislado');
putenv('DB_NAME='.$fixture['database']);putenv('QR_TOKEN_KEY='.$fixture['qr_key']);require __DIR__.'/../bootstrap.php';
$db=App\Core\Database::getConnection();$students=new App\Models\Student($db);$qr=new App\Models\StudentQr($db);$catalog=$students->catalog();$admin=$fixture['accounts']['ADMINISTRADOR']['id'];$year=$fixture['year'];$snapshots=[];$generated=0;
foreach([1,2] as $pass){
 foreach($catalog['niveles'] as $level){$page=1;$tokens=[];do{
  $list=$students->listing(['estado'=>'ACTIVO','anio_escolar_id'=>$year,'nivel_id'=>$level['id'],'page'=>$page]);
  foreach($list['items'] as $student){$detail=$students->detail($student['id']);$valid=false;
   foreach($detail['matriculas'] as $m)if($m['anio_escolar_id']==$year&&$m['nivel']==$level['nombre']&&$m['estado']==='MATRICULADO')foreach($catalog['secciones_periodos'] as $p)if($p['anio_escolar_id']==$year&&$p['seccion_id']==$m['seccion_id']&&$p['estado']==1)$valid=true;
   if(!$valid)continue;$data=$qr->detail($student['id']);if(!$data['exportable']&&!$data['tiene_historial']){$qr->manage($student['id'],'generar',['revision'=>$data['revision']],$admin);$generated++;}
   $data=$qr->detail($student['id']);if($data['exportable'])$tokens[$student['id']]=$data['token'];
  }$page++;
 }while(($page-1)*$list['page_size']<$list['total']&&count($list['items']));
 if($pass===1)$snapshots[$level['id']]=$tokens;elseif($snapshots[$level['id']]!==$tokens)throw new RuntimeException('Tokens cambiaron');
 }
 $count=(int)$db->query('SELECT COUNT(*) FROM codigos_qr')->fetchColumn();if($pass===1){$firstCount=$count;$firstGenerated=$generated;}elseif($firstCount!==$count||$firstGenerated!==$generated)throw new RuntimeException('Emisiones duplicadas');
}
if(!$generated)throw new RuntimeException('Caso sin códigos faltantes');echo "PASS MySQL aislado: $generated QR faltantes emitidos; segunda preparación por ambos niveles conserva tokens y cantidad de codigos_qr.\n";

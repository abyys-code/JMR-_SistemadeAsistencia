<?php
// Included only in system-updates.php's independently created test database.
use App\Services\StudentImportPlan;
if(!preg_match('/^sigae_test_updates_/',(string)$db->query('SELECT DATABASE()')->fetchColumn()))throw new RuntimeException('Test database required');
$header=['num_orden','apoderadores_nombres','apoderados_dni','apoderados_telefono','apoderados_direccion','estudiante_dni','estudiante_nombre','estudiante_sexo','estudiante_codigo','estudiante_edad','estudiante_nivel','estudiante_grado','estudiante_seccion'];
$line=fn($doc,$code,$g=[])=>['1',$g[0]??'',$g[1]??'',$g[2]??'',$g[3]??'',$doc,'Ensayo, Importado','M',$code,'','primaria','1','a'];
$previewRows=function($rows)use($header,$importer,$students,$year){$f=xlsx([$header,...$rows],false);try{return $importer->run($f,$students,['anio_escolar_id'=>$year['id']],true);}finally{unlink($f);}};
$confirmRows=function($rows,$revision)use($header,$importer,$students,$year){$f=xlsx([$header,...$rows],false);try{return $importer->run($f,$students,['anio_escolar_id'=>$year['id']],false,$revision);}finally{unlink($f);}};
$all=function()use($db){$r=[];foreach(['personas','estudiantes','apoderados','estudiante_apoderado','matriculas','asistencias','justificaciones','codigos_qr'] as $t)$r[$t]=$db->query("SELECT * FROM $t ORDER BY id")->fetchAll();return $r;};
$increments=fn()=>$db->query('SELECT TABLE_NAME,AUTO_INCREMENT FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME')->fetchAll();
$rows=[$line('89100001','000-COD-A',['Familiar, Uno','89200001','900000001','Calle ficticia 1']),$line('89100002','000-COD-B',['','89200001','','']),$line('89100001','000-COD-A',['Familiar, Uno','89200001','900000001','Calle ficticia 1'])];
$before=$all();$inc=$increments();$plan=$previewRows($rows);check(!$plan['errores']&&$plan['acciones']['nuevo']===2&&str_contains($plan['filas'][2]['avisos'][0],'idéntica'),'Nuevo formato: hermanos comparten apoderado y duplicado idéntico se informa');
check($before===$all()&&$inc===$increments(),'Preview no cambia filas ni AUTO_INCREMENT');
// Enforce SQL-only reads, independently of the production connection.
$readonly=new class("mysql:host={$config['host']};port={$config['port']};dbname=$name;charset=utf8mb4",$config['username'],$config['password'],$config['options']) extends PDO {
 private function allow(string $s):void{if(!preg_match('/^\s*(SELECT|START TRANSACTION READ ONLY)/i',$s)||preg_match('/FOR UPDATE|LOCK IN SHARE/i',$s))throw new RuntimeException('Preview attempted non-read SQL: '.$s);}
 public function query(string $q,?int $mode=null,mixed ...$args):PDOStatement|false{$this->allow($q);return $mode===null?parent::query($q):parent::query($q,$mode,...$args);}
 public function prepare(string $q,array $options=[]):PDOStatement|false{$this->allow($q);return parent::prepare($q,$options);}
 public function exec(string $q):int|false{$this->allow($q);return parent::exec($q);}
};
$file=xlsx([$header,...$rows],false);try{$r=$importer->run($file,new App\Models\Student($readonly),['anio_escolar_id'=>$year['id']],true);check($r['revision']===$plan['revision'],'Preview funciona con conexión que rechaza SQL de escritura y bloqueos');}finally{unlink($file);}
$confirmRows($rows,$plan['revision']);$a=$students->listing(['q'=>'89100001'])['items'][0];$b=$students->listing(['q'=>'89100002'])['items'][0];$da=$students->detail($a['id']);$dbb=$students->detail($b['id']);
check($da['estudiante']['codigo_estudiante']==='000-COD-A'&&$da['apoderados'][0]['apoderado_id']===$dbb['apoderados'][0]['apoderado_id']&&$da['apoderados'][0]['direccion']==='Calle ficticia 1','Confirmación guarda código independiente, una identidad familiar y dirección');
$repeat=$previewRows($rows);$before=$all();$confirmRows($rows,$repeat['revision']);check($all()===$before,'Reimportar conserva entidades y relaciones exactas');
$changed=$rows[0];$changed[8]='DISTINTO';$p=$previewRows([$changed]);check(!$p['errores']&&$p['filas'][0]['codigo']==='000-COD-A'&&$p['filas'][0]['avisos'],'Existente conserva código ante discrepancia');$confirmRows([$changed],$p['revision']);
check($students->detail($a['id'])['estudiante']['codigo_estudiante']==='000-COD-A','Advertencia no sobrescribe código');
$bad=$line('89100003','');check(count($previewRows([$bad])['errores'])===1,'Nuevo sin código observado, sin utilizar DNI');
$partial=$line('89100003','COD-C',['Nombre sin documento','','','']);$p=$previewRows([$partial]);check(!$p['errores']&&$p['filas'][0]['apoderado']==='advertir','Apoderado incompleto permite importar estudiante');$confirmRows([$partial],$p['revision']);
check(!$students->detail($students->listing(['q'=>'89100003'])['items'][0]['id'])['apoderados'],'No crea identidad solo por nombre');
$codes=[$line('89100004','REPETIDO'),$line('89100005','REPETIDO')];check((bool)$previewRows($codes)['errores'],'Código repetido entre personas bloquea');
$contradict=$rows[0];$contradict[6]='Diferente, Identidad';check((bool)$previewRows([$rows[0],$contradict])['errores'],'Documento repetido contradictorio bloquea');
$contradict=$rows[1];$contradict[3]='900000999';check((bool)$previewRows([$rows[0],$contradict])['errores'],'Apoderado compartido contradictorio bloquea');
$move=$rows[0];$move[12]='b';check((bool)$previewRows([$move])['errores'],'Importación no traslada dentro del mismo año');
$extra=$line('89100001','000-COD-A',['Otro, Familiar','89200002','900000002','']);$p=$previewRows([$extra]);check($p['filas'][0]['relacion']==='crear adicional','Principal existente conservado al vincular adicional');$confirmRows([$extra],$p['revision']);check((int)$students->detail($a['id'])['apoderados'][0]['apoderado_id']===(int)$da['apoderados'][0]['apoderado_id'],'Principal original permanece');
$diff=$rows[0];$diff[4]='Otra dirección';$p=$previewRows([$diff]);check($p['filas'][0]['direccion']==='advertir','Dirección distinta advierte');$confirmRows([$diff],$p['revision']);check($students->detail($a['id'])['apoderados'][0]['direccion']==='Calle ficticia 1','Dirección distinta no sobrescribe');
$blank=$rows[0];$blank[4]='';$p=$previewRows([$blank]);$confirmRows([$blank],$p['revision']);check($students->detail($a['id'])['apoderados'][0]['direccion']==='Calle ficticia 1','Dirección vacía conserva');
// Every category of external change invalidates the old plan, even when actions look the same.
foreach(['personas'=>['id'=>$da['estudiante']['persona_id'],'field'=>'telefono','value'=>'900000777'],'estudiantes'=>['id'=>$a['id'],'field'=>'codigo_estudiante','value'=>'CODE-EXTERNAL'],'apoderados'=>['id'=>$da['apoderados'][0]['apoderado_id'],'field'=>'direccion','value'=>'Cambio externo'],'estudiante_apoderado'=>['id'=>$da['apoderados'][0]['relacion_id'],'field'=>'parentesco','value'=>'Otro']] as $table=>$change){
 $p=$previewRows([$blank]);$old=$db->query("SELECT ".$change['field']." FROM $table WHERE id=".$change['id'])->fetchColumn();$q=$db->prepare("UPDATE $table SET ".$change['field']."=? WHERE id=?");$q->execute([$change['value'],$change['id']]);$before=$all();
 rejects(fn()=>$confirmRows([$blank],$p['revision']),409,'Cambio posterior en '.$table.' exige revalidar');check($before===$all(),'Rechazo obsoleto no escribe');$q->execute([$old,$change['id']]);
}
$before=$students->detail($a['id']);$person=array_intersect_key($before['estudiante'],array_flip(['nombres','apellidos','tipo_documento','numero_documento','genero','correo','telefono']));$person['numero_documento']='89100099';
$updated=$students->update($a['id'],['estudiante'=>$person,'revision'=>$before['revision']]);check($updated['estudiante']['codigo_estudiante']==='000-COD-A','Edición manual de documento preserva código independiente');
$g=$updated['apoderados'][0];$g['direccion']='Dirección manual';$g['direccion_anterior']='Calle ficticia 1';$updated=$students->update($a['id'],['estudiante'=>$person,'apoderado'=>$g,'revision'=>$updated['revision']]);
check($updated['apoderados'][0]['direccion']==='Dirección manual'&&$students->guardian('DNI','89200001')['direccion']==='Dirección manual','Dirección editable, ficha y búsqueda coherentes');
$g['direccion']='Cambio obsoleto';rejects(fn()=>$students->update($a['id'],['estudiante'=>$person,'apoderado'=>$g,'revision'=>$updated['revision']]),409,'Dirección con revisión anterior obsoleta protegida');
// Compatible existing guardian can be reused from DNI alone.
$partialExisting=$line('89100002','000-COD-B',['','89200001','','']);$p=$previewRows([$partialExisting]);check(!$p['errores']&&$p['filas'][0]['apoderado']==='reutilizar','Apoderado existente se reutiliza con DNI y campos restantes vacíos');
$noCode=$rows[1];$noCode[8]='';$p=$previewRows([$noCode]);check(!$p['errores']&&$p['filas'][0]['codigo']==='000-COD-B','Existente sin código Excel conserva su código');
$repeatedFile=xlsx([$header,$rows[1],$header,$rows[1]],false);try{$p=$importer->run($repeatedFile,$students,['anio_escolar_id'=>$year['id']]);check($p['total']===2&&!$p['errores'],'Encabezado repetido omitido y fila idéntica informada');}finally{unlink($repeatedFile);}
$formulaFile=xlsx([$header,$line('89100007','FORMULA-OK')],false);$zip=new ZipArchive();$zip->open($formulaFile);$xml=$zip->getFromName('xl/worksheets/sheet1.xml');$xml=str_replace('<c r="A2" t="inlineStr">','<c r="A2" t="inlineStr"><f>1+1</f>',$xml);$zip->addFromString('xl/worksheets/sheet1.xml',$xml);$zip->close();
try{$p=$importer->run($formulaFile,$students,['anio_escolar_id'=>$year['id']]);check(!$p['errores'],'Fórmula en num_orden ignorado no impide importar');$zip->open($formulaFile);$xml=str_replace('<c r="F2" t="inlineStr">','<c r="F2" t="inlineStr"><f>1+1</f>',$xml);$zip->addFromString('xl/worksheets/sheet1.xml',$xml);$zip->close();check((bool)$importer->run($formulaFile,$students,['anio_escolar_id'=>$year['id']])['errores'],'Fórmula en columna utilizada rechazada');}finally{unlink($formulaFile);}
$failureDb=new class("mysql:host={$config['host']};port={$config['port']};dbname=$name;charset=utf8mb4",$config['username'],$config['password'],$config['options']) extends PDO {
 public function prepare(string $q,array $options=[]):PDOStatement|false{if(str_starts_with($q,'INSERT INTO apoderados '))throw new RuntimeException('Synthetic write failure');return parent::prepare($q,$options);}
};
$f=xlsx([$header,$line('89100008','ROLLBACK',['Prueba, Familiar','89200008','900000008',''])],false);$before=$all();try{$model=new App\Models\Student($failureDb);$p=$importer->run($f,$model,['anio_escolar_id'=>$year['id']]);try{$importer->run($f,$model,['anio_escolar_id'=>$year['id']],false,$p['revision']);throw new RuntimeException('Missing synthetic failure');}catch(RuntimeException $e){check($e->getMessage()==='Synthetic write failure','Fallo de escritura confirmado durante aplicación del plan');}check($all()===$before,'Fallo posterior a crear estudiante revierte todas las filas del lote');}finally{unlink($f);}
$otherGuardian=$db->query("SELECT id FROM apoderados WHERE persona_id=(SELECT id FROM personas WHERE numero_documento='89200002')")->fetchColumn();
$q=$db->prepare("INSERT INTO estudiante_apoderado(estudiante_id,apoderado_id,parentesco,es_principal) VALUES (?,?,'Prueba',1)");$q->execute([$b['id'],$otherGuardian]);$ambiguousId=(int)$db->lastInsertId();
$ambiguous=$line('89100002','000-COD-B',['Nuevo, Ambiguo','89200077','900000077','']);$before=$all();$p=$previewRows([$ambiguous]);check(!$p['errores']&&$p['filas'][0]['relacion']==='advertir','Varios principales se muestran para revisión');$confirmRows([$ambiguous],$p['revision']);check($all()===$before,'Ambigüedad conserva relaciones y no crea apoderado huérfano');$db->exec('DELETE FROM estudiante_apoderado WHERE id='.$ambiguousId);
// Verify the isolated migration preserves every prior row.
$before=$db->query('SELECT id,persona_id FROM apoderados ORDER BY id')->fetchAll();$db->exec('ALTER TABLE apoderados DROP COLUMN direccion');$missing=$line('89100002','000-COD-B',['','89200001','','Calle nueva']);check((bool)$previewRows([$missing])['errores'],'Sin migración no se descarta la dirección silenciosamente');sql($db,__DIR__.'/../../database/migrations/20261117_apoderados_direccion.sql');
check($db->query('SELECT id,persona_id FROM apoderados ORDER BY id')->fetchAll()===$before&&(int)$db->query('SELECT COUNT(*) FROM apoderados WHERE direccion IS NOT NULL')->fetchColumn()===0,'Migración aislada conserva IDs y añade NULL sin inventar direcciones');

$fill=$line('89100002','000-COD-B',['','89200001','','Calle nueva']);$p=$previewRows([$fill]);check($p['filas'][0]['direccion']==='crear','Dirección NULL se propone completar');$confirmRows([$fill],$p['revision']);check($students->guardian('DNI','89200001')['direccion']==='Calle nueva','Confirmación completa dirección NULL');

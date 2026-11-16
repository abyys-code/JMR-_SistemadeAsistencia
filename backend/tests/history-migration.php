<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
$source=App\Core\Database::getConnection();$config=require __DIR__.'/../config/database.php';
$name='sigae_test_updates_migration_'.bin2hex(random_bytes(6));
$source->exec('CREATE DATABASE `'.$name.'` CHARACTER SET utf8mb4');
$db=new PDO("mysql:host={$config['host']};port={$config['port']};dbname=$name;charset=utf8mb4",$config['username'],$config['password'],$config['options']);
$db->exec('SET FOREIGN_KEY_CHECKS=0');
foreach($source->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN)as$table){$ddl=$source->query('SHOW CREATE TABLE `'.$table.'`')->fetch(PDO::FETCH_NUM)[1];$db->exec($ddl);}
$db->exec('SET FOREIGN_KEY_CHECKS=1');
$exists=(int)$db->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='matriculas' AND COLUMN_NAME='fecha_fin'")->fetchColumn();
if($exists)throw new RuntimeException('Installed schema already includes history; review migration rather than rerun.');
$indexes=$db->query('SHOW INDEX FROM matriculas')->fetchAll();
if(!array_filter($indexes,fn($i)=>$i['Key_name']==='estudiante_id'&&(int)$i['Non_unique']===0))throw new RuntimeException('Unexpected existing unique index name; migration needs adaptation.');
$db->exec("INSERT INTO niveles(id,nombre) VALUES (1,'Primaria'); INSERT INTO grados(id,nivel_id,nombre) VALUES (1,1,'1'); INSERT INTO secciones(id,grado_id,nombre) VALUES (1,1,'A'); INSERT INTO anios_escolares(id,anio,fecha_inicio,fecha_fin) VALUES (1,2026,'2026-01-01','2026-12-31'); INSERT INTO secciones_periodos(seccion_id,anio_escolar_id) VALUES (1,1); INSERT INTO personas(id,nombres,apellidos,tipo_documento,numero_documento) VALUES (1,'Synthetic','Migration','TEST','MIGRATION18'); INSERT INTO estudiantes(id,persona_id,codigo_estudiante) VALUES (1,1,'MIGRATION18'); INSERT INTO matriculas(id,estudiante_id,seccion_id,anio_escolar_id) VALUES (1,1,1,1); INSERT INTO calendario_escolar(id,anio_escolar_id,fecha,modalidad) VALUES (1,1,'2026-11-01','VIRTUAL'); INSERT INTO asistencias(id,matricula_id,calendario_escolar_id,estado,tipo_registro) VALUES (1,1,1,'PRESENTE','MANUAL')");
$before=$db->query('SELECT * FROM asistencias')->fetchAll();
$sql=preg_replace('/--[^\r\n]*/','',file_get_contents(__DIR__.'/../../database/migrations/20261115_vinculaciones_historial.sql'));$db->exec($sql);
if($before!==$db->query('SELECT * FROM asistencias')->fetchAll())throw new RuntimeException('Attendance changed during migration');
echo "PASS: installed table definitions copied to independent database and migration applied.\n";
$f=json_decode(file_get_contents(__DIR__.'/../../.temp/system-updates.json'),true);
foreach(['COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,EXTRA,GENERATION_EXPRESSION','INDEX_NAME,NON_UNIQUE,SEQ_IN_INDEX,COLUMN_NAME']as$i=>$cols){
 $table=$i?'STATISTICS':'COLUMNS';$order=$i?'INDEX_NAME,SEQ_IN_INDEX':'ORDINAL_POSITION';
 $q=$source->prepare("SELECT $cols FROM information_schema.$table WHERE TABLE_SCHEMA=? AND TABLE_NAME='matriculas' ORDER BY $order");$q->execute([$name]);$migrated=$q->fetchAll(PDO::FETCH_ASSOC);$q->execute([$f['database']]);
 if($migrated!==$q->fetchAll(PDO::FETCH_ASSOC))throw new RuntimeException('Migration does not match final schema: '.$table);
}
echo "PASS: migrated columns/indexes match fresh final schema; operative database was read only.\n";

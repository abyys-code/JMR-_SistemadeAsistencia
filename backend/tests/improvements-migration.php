<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
$config=require __DIR__.'/../config/database.php';
$connection=new PDO("mysql:host={$config['host']};port={$config['port']};charset=utf8mb4",$config['username'],$config['password'],$config['options']);
$name='sigae_test_updates_migration_'.bin2hex(random_bytes(6));
$connection->exec('CREATE DATABASE `'.$name.'` CHARACTER SET utf8mb4');$connection->exec('USE `'.$name.'`');
$sql=file_get_contents(__DIR__.'/../../database/sigae_db_actualizada.sql');
$sql=preg_replace('/\s*version_acceso INT UNSIGNED NOT NULL DEFAULT 1,\n/','',$sql);
$sql=preg_replace('/CREATE TABLE operaciones_qr \([\s\S]*?\) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;/','',$sql);
function executeSql(PDO $db,string $sql):void{foreach(explode(';',preg_replace('/--[^\r\n]*/','',$sql)) as $s)if(trim($s)!=='')$db->exec($s);}
executeSql($connection,$sql);
$connection->exec("INSERT INTO personas(nombres,apellidos,tipo_documento,numero_documento) VALUES ('Migración','Aislada','PRUEBA','MIG-1')");
$connection->exec("INSERT INTO usuarios(persona_id,rol_id,username,password_hash) SELECT 1,id,'migration_test','hash-historico-no-autenticable' FROM roles WHERE nombre='AUXILIAR'");
$before=$connection->query('SELECT * FROM usuarios')->fetchAll();
foreach(['20261102_cuentas_sesion.sql','20261102_operaciones_qr.sql'] as $file)executeSql($connection,file_get_contents(__DIR__.'/../../database/migrations/'.$file));
$after=$connection->query('SELECT * FROM usuarios')->fetchAll();
foreach($before as $i=>$row)foreach($row as $key=>$value)if($after[$i][$key]!==$value)throw new RuntimeException('Historical account changed: '.$key);
if((int)$after[0]['version_acceso']!==1||(int)$connection->query('SELECT COUNT(*) FROM operaciones_qr')->fetchColumn()!==0)throw new RuntimeException('Migration did not create new fields');
echo "PASS: ambas migraciones aplicadas en una base independiente conservan IDs, identidad, credenciales y estado anteriores.\n";

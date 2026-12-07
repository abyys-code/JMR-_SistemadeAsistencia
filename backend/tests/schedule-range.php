<?php
require __DIR__.'/../bootstrap.php';

use App\Core\HttpException;
use App\Models\Academic;

$db=new PDO('sqlite::memory:');
$db->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);
foreach([
    'CREATE TABLE grados (id INTEGER PRIMARY KEY,nivel_id INTEGER NOT NULL)',
    'CREATE TABLE secciones (id INTEGER PRIMARY KEY,grado_id INTEGER NOT NULL)',
    'CREATE TABLE matriculas (id INTEGER PRIMARY KEY,seccion_id INTEGER NOT NULL)',
    'CREATE TABLE calendario_escolar (id INTEGER PRIMARY KEY,anio_escolar_id INTEGER NOT NULL,fecha TEXT NOT NULL)',
    'CREATE TABLE asistencias (id INTEGER PRIMARY KEY,matricula_id INTEGER NOT NULL,calendario_escolar_id INTEGER NOT NULL)',
] as $sql)$db->exec($sql);
$db->exec('INSERT INTO grados VALUES (1,2),(2,1); INSERT INTO secciones VALUES (1,1),(2,2); INSERT INTO matriculas VALUES (1,1),(2,2)');

$day=fn(int $offset)=>(new DateTimeImmutable('today'))->modify(sprintf('%+d days',$offset))->format('Y-m-d');
$addAttendance=function(int $id,int $offset,int $level=2)use($db,$day):void{
    $db->prepare('INSERT INTO calendario_escolar VALUES (?,?,?)')->execute([$id,1,$day($offset)]);
    $db->prepare('INSERT INTO asistencias VALUES (?,?,?)')->execute([$id,$level===2?1:2,$id]);
};
$check=new ReflectionMethod(Academic::class,'validateScheduleChange');
$model=new Academic($db);
$old=['anio_escolar_id'=>1,'nivel_id'=>2,'fecha_inicio'=>$day(-2),'fecha_fin'=>$day(2),'hora_entrada'=>'07:30:00','hora_limite_tolerancia'=>'07:45:00','hora_cierre_asistencia'=>'08:15:00'];
$allowed=function(?array $before,array $after)use($check,$model):void{$check->invoke($model,$before,$after);};
$conflict=function(?array $before,array $after)use($allowed):void{
    try{$allowed($before,$after);}catch(HttpException $e){if($e->status===409)return;throw $e;}
    throw new RuntimeException('Se esperaba rechazo por asistencia registrada.');
};

$allowed($old,array_replace($old,['fecha_inicio'=>$day(1)])); // Incluye retirar hoy sin asistencias.
$allowed($old,array_replace($old,['fecha_inicio'=>$day(-3),'fecha_fin'=>$day(3)]));
$allowed(null,array_replace($old,['fecha_inicio'=>$day(3),'fecha_fin'=>$day(3)]));
$conflict($old,array_replace($old,['hora_entrada'=>'07:20:00']));
$addAttendance(1,-2);
$conflict($old,array_replace($old,['fecha_inicio'=>$day(-1)]));
$allowed($old,array_replace($old,['fecha_inicio'=>$day(-3)])); // Conserva la fecha registrada.
$addAttendance(2,3);
$conflict($old,array_replace($old,['fecha_fin'=>$day(3)]));
$conflict(null,array_replace($old,['fecha_inicio'=>$day(3),'fecha_fin'=>$day(3)]));
$addAttendance(3,1,1); // La asistencia de Primaria no impide cambiar Secundaria.
$allowed($old,array_replace($old,['fecha_fin'=>$day(0)]));

echo "PASS: las vigencias cambian solo cuando sus fechas afectadas no tienen asistencias.\n";

<?php
require __DIR__.'/../bootstrap.php';

use App\Models\Student;
use App\Services\StudentImport;

$check=function(bool $condition,string $message):void{if(!$condition)throw new RuntimeException($message);};
$model=new class extends Student {
    public array $items=[];
    public function __construct() {}
    public function catalog():array {
        return [
            'anios'=>[['id'=>1,'permite_matricula'=>true]],
            'niveles'=>[['id'=>1,'nombre'=>'Primaria'],['id'=>2,'nombre'=>'Secundaria']],
            'grados'=>[['id'=>1,'nivel_id'=>1,'nombre'=>'1'],['id'=>2,'nivel_id'=>2,'nombre'=>'1']],
            'secciones'=>[['id'=>1,'grado_id'=>1,'nombre'=>'A'],['id'=>2,'grado_id'=>2,'nombre'=>'A']],
            'secciones_periodos'=>[['seccion_id'=>1,'anio_escolar_id'=>1,'estado'=>1],['seccion_id'=>2,'anio_escolar_id'=>1,'estado'=>1]],
        ];
    }
    public function importBatch(array $items,bool $preview,?string $revision=null):array {
        $this->items=$items;
        return ['filas'=>[],'errores'=>[],'acciones'=>[],'revision'=>'test'];
    }
};
$header=['apoderados_nombres','apoderados_dni','apoderados_telefono','apoderados_direccion','estudiante_dni','estudiante_nombre','estudiante_sexo','estudiante_codigo','estudiante_nivel','estudiante_grado','estudiante_seccion','tiene_discapacidad_estudiante','tipo_discapacidad_estudiante'];
$student=fn(string $level,string $state,string $type='')=>['Familiar, Ejemplo','87654321','900000001','Calle de prueba','12345678','Estudiante, Ejemplo','M','COD-1',$level,'1','A',$state,$type];
$xlsx=function(array $rows):string {
    $xml='<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
    foreach($rows as $index=>$values){$xml.='<row r="'.($index+1).'">';foreach($values as $column=>$value){$letter=chr(65+$column);$xml.='<c r="'.$letter.($index+1).'" t="inlineStr"><is><t>'.htmlspecialchars($value,ENT_XML1|ENT_QUOTES,'UTF-8').'</t></is></c>';}$xml.='</row>';}
    $xml.='</sheetData></worksheet>';
    $file=tempnam(sys_get_temp_dir(),'import-columns-');$zip=new ZipArchive();$zip->open($file,ZipArchive::OVERWRITE);
    $zip->addFromString('xl/workbook.xml','<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Datos" sheetId="1" r:id="rId1"/></sheets></workbook>');
    $zip->addFromString('xl/_rels/workbook.xml.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"/></Relationships>');
    $zip->addFromString('xl/worksheets/sheet1.xml',$xml);$zip->close();return $file;
};
$run=function(array $rows)use($xlsx,$model):array{$file=$xlsx($rows);try{return (new StudentImport())->run($file,$model,['anio_escolar_id'=>1]);}finally{unlink($file);}};

foreach(['Primaria','Secundaria'] as $level){
    $run([$header,$student($level,'SI','Visual')]);
    $check($model->items[0]['guardian']['nombre_completo']==='Familiar, Ejemplo',"Apoderado no leído en $level");
    $check($model->items[0]['input']['estudiante']['tiene_discapacidad']===1,"SI no leído en $level");
    $check($model->items[0]['input']['estudiante']['tipo_discapacidad']==='Visual',"Tipo no leído en $level");
    $run([$header,$student($level,'NO')]);
    $check($model->items[0]['input']['estudiante']['tiene_discapacidad']===0,"NO no leído en $level");
    $check($model->items[0]['input']['estudiante']['tipo_discapacidad']===null,"Tipo debe ser NULL en $level");
    $run([$header,$student($level,'')]);
    $check($model->items[0]['input']['estudiante']['tiene_discapacidad']===null,"Vacío debe ser NULL en $level");
    $run([$header,$student($level,'SÍ')]);
    $check($model->items[0]['input']['estudiante']['tiene_discapacidad']===1&&$model->items[0]['input']['estudiante']['tipo_discapacidad']===null,"SÍ sin tipo no leído en $level");
    $check(count($run([$header,$student($level,'NO','Visual')])['errores'])===1,"Tipo con NO no rechazado en $level");
    $check(count($run([$header,$student($level,'','Visual')])['errores'])===1,"Tipo con estado desconocido no rechazado en $level");
    $check(count($run([$header,$student($level,'TAL VEZ')])['errores'])===1,"Valor inválido no rechazado en $level");
}
$legacyHeader=$header;$legacyHeader[11]='tipo_de_discapacidad';array_pop($legacyHeader);
$legacyRow=$student('Primaria','Auditiva');array_pop($legacyRow);
$run([$legacyHeader,$legacyRow]);
$check($model->items[0]['input']['estudiante']['tiene_discapacidad']===1&&$model->items[0]['input']['estudiante']['tipo_discapacidad']==='Auditiva','Archivo anterior con solo tipo debe seguir funcionando');
$result=$run([$header,$student('Secundaria','SI','Visual'),$header,$student('Secundaria','NO')]);
$check($result['total']===2&&count($model->items)===2,'Encabezados repetidos no reconocidos');
echo "Importación de apoderado y discapacidad: OK\n";

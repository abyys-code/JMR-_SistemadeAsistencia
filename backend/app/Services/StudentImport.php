<?php
namespace App\Services;
use App\Core\HttpException;
use App\Models\Student;

/** Lee solo valores de celdas XLSX; no ejecuta fórmulas, macros ni enlaces externos. */
class StudentImport
{
    private function xml(\ZipArchive $zip,string $name): \SimpleXMLElement
    {
        $raw=$zip->getFromName($name);
        if($raw===false || preg_match('/<!DOCTYPE|<!ENTITY/i',$raw))throw new HttpException('El Excel contiene una estructura no admitida.');
        $before=libxml_use_internal_errors(true);
        try{$xml=simplexml_load_string($raw,'SimpleXMLElement',LIBXML_NONET);if(!$xml)throw new HttpException('No se pudo leer la estructura del Excel.');return $xml;}
        finally{libxml_clear_errors();libxml_use_internal_errors($before);}
    }
    private function key(string $value):string{return preg_replace('/[^a-z0-9]/','',strtolower(iconv('UTF-8','ASCII//TRANSLIT',$value)));}
    public function rows(string $file):array
    {
        if(!class_exists('ZipArchive'))throw new HttpException('La importación Excel requiere habilitar ZIP en el servidor.',503);
        $zip=new \ZipArchive();if($zip->open($file)!==true)throw new HttpException('Selecciona un archivo Excel válido en formato .xlsx.');
        try{
            $size=0;for($i=0;$i<$zip->numFiles;$i++){$size+=$zip->statIndex($i)['size'];if($size>20000000)throw new HttpException('El Excel descomprimido supera el tamaño permitido.');}
            $shared=[];
            if($zip->locateName('xl/sharedStrings.xml')!==false){foreach($this->xml($zip,'xl/sharedStrings.xml')->si as $entry){$text='';foreach($entry->xpath('.//*[local-name()="t"]') as $part)$text.=(string)$part;$shared[]=$text;}}
            $workbook=$this->xml($zip,'xl/workbook.xml');$sheet=$workbook->sheets->sheet[0]??null;
            if(!$sheet)throw new HttpException('El Excel no tiene hojas de datos.');
            $id=(string)$sheet->attributes('http://schemas.openxmlformats.org/officeDocument/2006/relationships')['id'];$target=null;
            foreach($this->xml($zip,'xl/_rels/workbook.xml.rels')->Relationship as $rel)if((string)$rel['Id']===$id && (string)$rel['TargetMode']!=='External')$target=(string)$rel['Target'];
            if(!$target || str_contains($target,'..'))throw new HttpException('No se pudo localizar la primera hoja del Excel.');
            $name=str_starts_with($target,'/')?ltrim($target,'/'):'xl/'.$target;
            $rows=[];
            foreach($this->xml($zip,$name)->sheetData->row as $row){
                $cells=[];$formula=false;$formulas=[];
                foreach($row->c as $cell){
                    $column=preg_replace('/[0-9]/','',(string)$cell['r']);
                    if(isset($cell->f)){$formula=true;$formulas[]=$column;}
                    $type=(string)$cell['t'];$value=(string)$cell->v;
                    if($type==='s')$value=$shared[(int)$value]??'';
                    if($type==='inlineStr'){$value='';if(isset($cell->is))foreach($cell->is->xpath('.//*[local-name()="t"]') as $part)$value.=(string)$part;}
                    $cells[$column]=trim($value);
                }
                if(implode('',$cells)==='')continue;
                $rows[]=['fila'=>(int)$row['r'],'celdas'=>$cells,'formula'=>$formula,'formulas'=>$formulas,'hoja'=>(string)$sheet['name']];
                if(count($rows)>1001)throw new HttpException('Importa hasta 1000 estudiantes por archivo.');
            }
            return $rows;
        }finally{$zip->close();}
    }
    public function run(string $file,Student $model,?array $enrollment=null,bool $preview=true,?string $revision=null):array
    {
        $rows=$this->rows($file);$columns=[];$grade=null;$section=null;$level=null;$result=['importados'=>0,'errores'=>[],'total'=>0];
        if(!$enrollment || empty($enrollment['anio_escolar_id']))throw new HttpException('Selecciona un año escolar para importar.');$items=[];$catalog=$model->catalog();$years=array_values(array_filter($catalog['anios'],fn($y)=>(int)$y['id']===(int)$enrollment['anio_escolar_id']&&!empty($y['permite_matricula'])));if(count($years)!==1)throw new HttpException('El año seleccionado no admite matrículas.');$newFormat=false;$usesHM=false;foreach($rows as $candidate)if(in_array('H',$candidate['celdas'],true))$usesHM=true;
        // Los archivos pueden repetir encabezados de aula y separar apellidos de nombres.
        $aliases=['dni'=>['estudiantedni','dni','documento','numerodedocumento','documentodeidentidad'],'tipo'=>['tipodocumento','tipodedocumento'], 'nivel'=>['estudiantenivel','nivel','niveleducativo'], 'grado'=>['estudiantegrado','grado'], 'seccion'=>['estudianteseccion','seccion'],'nombre'=>['estudiantenombre','apellidosynombres','apellidosnombres','nombrescompletos'],'apellidos'=>['apellidos'],'nombres'=>['nombres'],'sexo'=>['estudiantesexo','sexo','genero'],'codigo'=>['estudiantecodigo','codigo','codigodeestudiante','codigoestudiante'],'discapacidad_estado'=>['tienediscapacidadestudiante','estudiantetienediscapacidad','discapacidadestudiante'],'discapacidad_tipo'=>['tipodiscapacidadestudiante','estudiantetipodiscapacidad','tipodediscapacidad'],'apoderado_nombre'=>['apoderadosnombres'],'apoderado_dni'=>['apoderadosdni'],'apoderado_telefono'=>['apoderadostelefono'],'apoderado_direccion'=>['apoderadosdireccion']];
        foreach($rows as $row){
            $cells=$row['celdas'];$joined=mb_strtoupper(implode(' ',array_filter($cells)));
            if(str_contains($joined,'PRIMARIA') || str_contains(mb_strtoupper($row['hoja']),'PRIMARIA'))$level='Primaria';
            elseif(str_contains($joined,'SECUNDARIA') || str_contains(mb_strtoupper($row['hoja']),'SECUNDARIA'))$level='Secundaria';
            if(preg_match('/^(PRIMERO|SEGUNDO|TERCERO|CUARTO|QUINTO|SEXTO)(?: DE (?:PRIMARIA|SECUNDARIA))?(?: +([A-Z]))?(?: DATOS)?$/u',trim($joined),$m)){
                $grade=['PRIMERO'=>1,'SEGUNDO'=>2,'TERCERO'=>3,'CUARTO'=>4,'QUINTO'=>5,'SEXTO'=>6][$m[1]];$section=$m[2]??null;continue;
            }
            $header=[];foreach($cells as $col=>$label)foreach($aliases as $key=>$names)if(in_array($this->key($label),$names,true))$header[$key]=$col;
            if(isset($header['dni']) && (isset($header['nombre']) || isset($header['apellidos'],$header['nombres']))){$columns=$header;$newFormat=$this->key($cells[$header['dni']])==='estudiantedni';continue;}
            if(!$columns)continue;
            if(trim($cells[$columns['dni']]??'')==='' && trim($cells[$columns['nombre']??'']??'')==='' && trim($cells[$columns['apellidos']??'']??'')==='' && trim($cells[$columns['nombres']??'']??'')==='')continue;
            $result['total']++;
            try{
                if(array_intersect($row['formulas']??[],array_values($columns)))throw new HttpException('La fila contiene fórmulas. Reemplázalas por valores antes de importar.');
                $get=fn($key)=>isset($columns[$key])?($cells[$columns[$key]]??''):'';$dni=$get('dni');
                $type=mb_strtoupper(trim($get('tipo')));if($type===''&&$newFormat)$type='DNI';if($type==='')$type=preg_match('/^[0-9]{8}$/',$dni)?'DNI':'OTRO';if($dni===''||mb_strlen($dni)>20)throw new HttpException('El documento es obligatorio y admite hasta 20 caracteres. Guárdalo como texto.');if($type==='DNI'&&!preg_match('/^[0-9]{8}$/',$dni))throw new HttpException('El DNI debe tener ocho dígitos.');

                $names=isset($columns['nombre'])?explode(',',$get('nombre')):($get('nombres')===''&&str_contains($get('apellidos'),',')?explode(',',$get('apellidos')):[$get('apellidos'),$get('nombres')]);
                if(count($names)!==2||trim($names[0])===''||trim($names[1])==='')throw new HttpException('Completa apellidos y nombres; si comparten columna, usa Apellidos, Nombres.');
                $sex=mb_strtoupper($get('sexo'));$sex=['H'=>'Masculino','M'=>(!$newFormat&&$usesHM)?'Femenino':'Masculino','F'=>'Femenino','MASCULINO'=>'Masculino','FEMENINO'=>'Femenino',''=>''][$sex]??null;
                if($sex===null)throw new HttpException('Sexo inválido: utiliza M/H, F, Masculino o Femenino.');
                $disabilityType=trim($get('discapacidad_tipo'));
                if(isset($columns['discapacidad_estado'])){
                    $disabilityValue=mb_strtoupper(trim($get('discapacidad_estado')));
                    $disability=match($disabilityValue){''=>null,'SI','SÍ'=>1,'NO'=>0,default=>throw new HttpException('Discapacidad inválida: utiliza SI, NO o deja la celda vacía si no se conoce.')};
                    if($disability!==1 && $disabilityType!=='')throw new HttpException('El tipo de discapacidad solo corresponde cuando tiene_discapacidad_estudiante es SI.');
                }else{
                    // Compatibilidad con archivos anteriores que solo incluyen el tipo.
                    $knownNone=in_array(mb_strtoupper($disabilityType),['NINGUNA','NO','SIN DISCAPACIDAD'],true);
                    $disability=$disabilityType===''?null:($knownNone?0:1);
                    if($knownNone)$disabilityType='';
                }
                $input=['estudiante'=>['tipo_documento'=>$type,'numero_documento'=>$dni,'codigo_estudiante'=>$get('codigo'),'apellidos'=>trim($names[0]),'nombres'=>trim($names[1]),'genero'=>$sex?:null,'tiene_discapacidad'=>$disability,'tipo_discapacidad'=>$disabilityType?:null]];
                if($enrollment!==null){
                    $target=$enrollment;
                    $rowLevel=isset($columns['nivel'])?ucfirst(mb_strtolower($get('nivel'))):$level;$rowGrade=isset($columns['grado'])?null:$grade;$rowSection=isset($columns['seccion'])?null:$section;if($get('grado')!==''){$v=mb_strtoupper($get('grado'));$rowGrade=['PRIMERO'=>1,'SEGUNDO'=>2,'TERCERO'=>3,'CUARTO'=>4,'QUINTO'=>5,'SEXTO'=>6][$v]??(preg_match('/^[1-6](?:º|°)?(?:\s*GRADO)?$/u',$v)?(int)$v:null);}if($get('seccion')!=='')$rowSection=mb_strtoupper($get('seccion'));if(in_array($rowSection,['UNICA','ÚNICA'],true))$rowSection='ÚNICA';if(!$rowLevel||!$rowGrade)throw new HttpException('No se identificó el nivel y grado de la fila.');
                    if($rowGrade!==null){
                        $grades=array_values(array_filter($catalog['grados'],function($g)use($catalog,$rowGrade,$rowLevel){$n=array_values(array_filter($catalog['niveles'],fn($n)=>(int)$n['id']===(int)$g['nivel_id']));return (int)$g['nombre']===$rowGrade && ($n[0]['nombre']??null)===$rowLevel;}));
                        if(count($grades)!==1)throw new HttpException('No se pudo identificar el grado y nivel del aula del archivo.');
                        $candidates=array_values(array_filter($catalog['secciones'],fn($s)=>(int)$s['grado_id']===(int)$grades[0]['id'] && ($rowSection===null ? mb_strtoupper($s['nombre'])==='ÚNICA' : mb_strtoupper($s['nombre'])===$rowSection) && count(array_filter($catalog['secciones_periodos'],fn($p)=>(int)$p['seccion_id']===(int)$s['id']&&(int)$p['anio_escolar_id']===(int)$target['anio_escolar_id']&&(int)$p['estado']===1))));
                        if(count($candidates)!==1)throw new HttpException('Configura un aula inequívoca para el grado y sección del archivo en el año seleccionado.');
                        $target+=['grado_id'=>$grades[0]['id'],'nivel_id'=>$grades[0]['nivel_id'],'seccion_id'=>$candidates[0]['id']];
                        $target=array_replace($target,['grado_id'=>$grades[0]['id'],'nivel_id'=>$grades[0]['nivel_id'],'seccion_id'=>$candidates[0]['id']]);
                    }
                    $input['matricula']=$target;
                }
                $items[]=['fila'=>$row['fila'],'input'=>$input,'guardian'=>['nombre_completo'=>$get('apoderado_nombre'),'numero_documento'=>$get('apoderado_dni'),'telefono'=>$get('apoderado_telefono'),'direccion'=>$get('apoderado_direccion')]];
            }catch(HttpException $e){$result['errores'][]=['fila'=>$row['fila'],'mensaje'=>$e->getMessage()];}
        }
        if(!$columns)throw new HttpException('No se encontraron encabezados DNI y Apellidos/Nombres en la primera hoja.');
        if(!$result['total'])throw new HttpException('No se encontraron estudiantes en el archivo.');
        $parseErrors=$result['errores'];
        $batch=$items?$model->importBatch($items,$preview||!!$parseErrors,$revision):['filas'=>[],'errores'=>[],'acciones'=>[]];
        $batch['total']=$result['total'];$batch['errores']=array_merge($parseErrors,$batch['errores']);
        foreach($parseErrors as $error)$batch['filas'][]=['fila'=>$error['fila'],'estudiante'=>'rechazar','ubicacion'=>'conservar','apoderado'=>'conservar','relacion'=>'conservar','direccion'=>'conservar','avisos'=>[$error['mensaje']]];
        usort($batch['filas'],fn($a,$b)=>$a['fila']<=>$b['fila']);
        $result['registros']=array_map(function($item)use($catalog){$p=$item['input']['estudiante'];$m=$item['input']['matricula'];$find=fn($rows,$id)=>array_values(array_filter($rows,fn($row)=>(int)$row['id']===(int)$id))[0]['nombre']??'';return ['fila'=>$item['fila'],'documento'=>$p['numero_documento'],'nombre'=>$p['nombres'].' '.$p['apellidos'],'nivel'=>$find($catalog['niveles'],$m['nivel_id']),'grado'=>$find($catalog['grados'],$m['grado_id']),'seccion'=>$find($catalog['secciones'],$m['seccion_id'])];},$items);return array_replace($result,$batch);
    }
}

<?php
namespace App\Services;

class DirectoryPdf
{
    private static function person(array $p,bool $student=false):array
    {
        $labels=['nombres'=>'Nombres','apellidos'=>'Apellidos','tipo_documento'=>'Tipo de documento','numero_documento'=>'Número de documento','genero'=>'Sexo','correo'=>'Correo electrónico','telefono'=>'Teléfono'];
        if(!$student)$labels+=['direccion'=>'Dirección'];
        if($student)$labels+=['codigo_estudiante'=>'Código de estudiante','estado'=>'Estado académico'];
        $rows=[];foreach($labels as $key=>$label)$rows[]=[$label,($p[$key]??null)?:'Sin información'];return $rows;
    }
    public static function student(array $data):string
    {
        $s=$data['estudiante'];$rows=self::person($s,true);
        $rows[]=['Discapacidad',$s['tiene_discapacidad']===null?'No especificada':((int)$s['tiene_discapacidad']===1?'Sí':'No')];
        $rows[]=['Tipo de discapacidad',$s['tipo_discapacidad']?:'Sin información'];
        $sections=[['title'=>'Datos del estudiante','rows'=>$rows]];
        foreach($data['apoderados'] as $i=>$a)$sections[]=['title'=>'Apoderado '.($i+1).' | '.$a['parentesco'].((int)$a['es_principal']===1?' | Principal':''),'rows'=>self::person($a)];
        if(!$data['apoderados'])$sections[]=['title'=>'Apoderados','rows'=>[['Información','Sin apoderados registrados']]];
        $rows=[];foreach($data['matriculas'] as $m)$rows[]=['Año '.$m['anio'],$m['nivel'].' | '.$m['grado'].' | Sección '.$m['seccion'].' | '.$m['estado'].' | Registro: '.date('d/m/Y H:i:s',strtotime($m['fecha_matricula']))];
        $sections[]=['title'=>'Registros e historial académico','rows'=>$rows?:[['Información','Sin registros académicos']]];
        $rows=[];foreach($data['codigos_qr'] as $q)$rows[]=['Identificador '.$q['id'],((int)$q['activo']===1?'Activo':'Desactivado').' | Emitido: '.date('d/m/Y H:i:s',strtotime($q['generado_en']))];
        $sections[]=['title'=>'Código QR','rows'=>$rows?:[['Información','Sin código emitido']]];
        return (new ReportPdf())->document('FICHA INDIVIDUAL DEL ESTUDIANTE',$sections);
    }
    public static function users(array $rows,bool $teachers):string
    {
        return (new ReportPdf())->document($teachers?'DIRECTORIO DE DOCENTES':'DIRECTORIO DE USUARIOS Y DOCENTES',[
            ['title'=>'Personal registrado | Tutorías del año vigente','headers'=>['Nombres y apellidos','Documento','Teléfono','Correo electrónico','Tutor de sección'],'widths'=>[195,100,90,185,224],
             'rows'=>array_map(fn($u)=>[$u['nombres'].' '.$u['apellidos'],$u['tipo_documento'].' '.$u['numero_documento'],$u['telefono']?:'Sin teléfono',$u['correo']?:'Sin correo',$u['tutoria']?:'Sin tutoría'],$rows)]
        ],true);
    }
}

<?php
namespace App\Services;
class ReportMatrix
{
    public static function build(array $report):array
    {
        $matrices=[];$start=new \DateTimeImmutable(substr($report['filtros']['fecha_inicio'],0,7).'-01');$end=$report['filtros']['fecha_fin'];
        $calendar=array_column($report['calendario'],'modalidad','fecha');$states=[];
        foreach($report['items'] as $row)$states[$row['matricula_id']][$row['fecha']]=$row['estado'];
        for($month=$start;$month->format('Y-m-d')<=$end;$month=$month->modify('+1 month')){
            $first=max($report['filtros']['fecha_inicio'],$month->format('Y-m-d'));$last=min($end,$month->format('Y-m-t'));$dates=[];
            for($date=new \DateTimeImmutable($first);$date->format('Y-m-d')<=$last;$date=$date->modify('+1 day'))$dates[]=$date->format('Y-m-d');
            foreach($report['padron']??[] as $row){
                if(substr($row['fecha_matricula'],0,10)>$last||($row['fecha_fin']&&$row['fecha_fin']<$first))continue;
                $key=$row['seccion_id'].'-'.$month->format('Y-m');
                if(!isset($matrices[$key]))$matrices[$key]=['nivel'=>$row['nivel'],'grado'=>$row['grado'],'seccion'=>$row['seccion'],'mes'=>$month->format('Y-m'),'fechas'=>$dates,'estudiantes'=>[],'totales'=>array_fill_keys(['PRESENTE','TARDANZA','FALTA','JUSTIFICADO'],0)];
                $cells=[];foreach($dates as $date){$inPeriod=$date>=substr($row['fecha_matricula'],0,10)&&(!$row['fecha_fin']||$date<=$row['fecha_fin']);$state=$inPeriod?($states[$row['matricula_id']][$date]??null):null;if(isset($matrices[$key]['totales'][$state??'']))$matrices[$key]['totales'][$state]++;$cells[]=['estado'=>$state,'no_lectivo'=>$inPeriod&&($calendar[$date]??null)==='SIN_CLASES','simbolo'=>['PRESENTE'=>'.','TARDANZA'=>'T','FALTA'=>'F','JUSTIFICADO'=>'J'][$state??'']??($state??($inPeriod&&($calendar[$date]??null)==='SIN_CLASES'?'SC':''))];}
                $matrices[$key]['estudiantes'][]=['nombre'=>$row['apellidos'].', '.$row['nombres'],'dni'=>$row['numero_documento'],'celdas'=>$cells];
            }
        }
        return array_values($matrices);
    }
}

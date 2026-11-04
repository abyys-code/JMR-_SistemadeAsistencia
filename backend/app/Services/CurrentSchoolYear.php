<?php
namespace App\Services;

use App\Core\HttpException;
use PDO;

class CurrentSchoolYear
{
    public static function find(PDO $db): ?array
    {
        $s=$db->prepare('SELECT id,anio,fecha_inicio,fecha_fin,estado FROM anios_escolares WHERE estado=1 AND fecha_inicio<=? AND fecha_fin>=?');
        $s->execute([date('Y-m-d'),date('Y-m-d')]);
        $years=$s->fetchAll();
        return count($years)===1 && (int)$years[0]['anio']===(int)date('Y') ? $years[0] : null;
    }

    public static function filters(PDO $db,array $input):array
    {
        $year=self::find($db);
        if(!$year)throw new HttpException('No hay un único año escolar vigente para el año actual. Solicita revisar la configuración.',409);
        if(isset($input['anio_escolar_id']) && $input['anio_escolar_id']!=='' && StudentInput::id($input['anio_escolar_id'],'año escolar')!==(int)$year['id'])throw new HttpException('Esta consulta corresponde únicamente al año escolar vigente.',403);
        $input['anio_escolar_id']=$year['id'];
        return $input;
    }
}

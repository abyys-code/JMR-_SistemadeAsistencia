<?php
namespace App\Services;

use App\Core\HttpException;
use PDO;

/** Alcance del auxiliar; el nivel se resuelve desde el catálogo existente. */
final class AuxiliaryScope
{
    public static function level(PDO $db): int
    {
        $rows=$db->query("SELECT id FROM niveles WHERE LOWER(TRIM(nombre))='secundaria'")->fetchAll();
        if(count($rows)!==1)throw new HttpException('No se pudo determinar el nivel autorizado.',503);
        return (int)$rows[0]['id'];
    }
    public static function year(PDO $db,$value=null): int
    {
        if($value!==null && $value!=='')return StudentInput::id($value,'año escolar');
        $year=CurrentSchoolYear::find($db);
        if(!$year)throw new HttpException('No hay un único año escolar vigente.',409);
        return (int)$year['id'];
    }
    public static function student(PDO $db,int $id,$year=null): void
    {
        $year=self::year($db,$year);$level=self::level($db);
        $q=$db->prepare("SELECT m.id FROM matriculas m JOIN secciones s ON s.id=m.seccion_id JOIN grados g ON g.id=s.grado_id JOIN anios_escolares y ON y.id=m.anio_escolar_id WHERE m.estudiante_id=? AND m.anio_escolar_id=? AND g.nivel_id=? AND ".self::enrollmentPredicate($db)." LIMIT 1");
        $q->execute([$id,$year,$level]);if(!$q->fetch())throw new HttpException('Estudiante no autorizado.',403);
    }
    public static function enrollmentPredicate(PDO $db,string $enrollment='m',string $year='y'): string
    {
        $end=SchemaVersion::end($db,$enrollment);
        return "(($year.fecha_fin<CURRENT_DATE AND $enrollment.estado IN ('MATRICULADO','RETIRADO') AND DATE($enrollment.fecha_matricula)<=$year.fecha_fin AND ($end IS NULL OR $end>=$year.fecha_inicio) AND ($enrollment.estado<>'RETIRADO' OR $end IS NOT NULL)) OR ($year.fecha_inicio<=CURRENT_DATE AND $year.fecha_fin>=CURRENT_DATE AND $enrollment.estado='MATRICULADO' AND DATE($enrollment.fecha_matricula)<=CURRENT_DATE AND ($end IS NULL OR $end>=CURRENT_DATE)))";
    }
    public static function section(PDO $db,?array $section): void
    {
        if($section && (int)$section['nivel_id']!==self::level($db))throw new HttpException('No tienes acceso a esta sección.',403);
    }
}

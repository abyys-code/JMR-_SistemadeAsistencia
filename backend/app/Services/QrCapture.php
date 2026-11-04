<?php
namespace App\Services;

use App\Core\HttpException;
use DateTimeImmutable;
use DateTimeZone;

class QrCapture
{
    public static function parse(array $input,?float $received=null):array
    {
        $received??=microtime(true);
        $hasCapture=array_key_exists('capturado_en',$input)||array_key_exists('operacion_id',$input);
        if(!$hasCapture)return ['id'=>null,'capture'=>self::instant($received),'received'=>self::instant($received),'age'=>0.0];
        if(!is_string($input['operacion_id']??null)||!preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i',$input['operacion_id']))throw new HttpException('Identificador de lectura inválido.');
        $value=$input['capturado_en']??null;
        if(!is_string($value)||!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/',$value))throw new HttpException('La lectura requiere una fecha de captura UTC válida.');
        $capture=DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:s.v\Z',$value,new DateTimeZone('UTC'));
        if(!$capture||$capture->format('Y-m-d\TH:i:s.v\Z')!==$value)throw new HttpException('Fecha de captura inválida.');
        return ['id'=>strtolower($input['operacion_id']),'capture'=>$capture->setTimezone(new DateTimeZone('America/Lima')),'received'=>self::instant($received),'age'=>$received-(float)$capture->format('U.u')];
    }
    public static function validate(array $capture):void
    {
        if($capture['age']<0)throw new HttpException('La captura no puede ser futura. Sincroniza la hora de la estación.',422,['codigo'=>'CAPTURA_FUTURA']);
        if($capture['age']>300)throw new HttpException('La lectura superó los cinco minutos de recuperación. Requiere revisión manual.',422,['codigo'=>'CAPTURA_EXPIRADA']);
    }
    private static function instant(float $time):DateTimeImmutable
    {
        return DateTimeImmutable::createFromFormat('U.u',sprintf('%.6F',$time))->setTimezone(new DateTimeZone('America/Lima'));
    }
}

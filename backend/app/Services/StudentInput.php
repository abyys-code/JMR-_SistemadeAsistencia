<?php
namespace App\Services;
use App\Core\HttpException;

class StudentInput
{
    private static function label(string $field): string
    {
        return ['tipo_documento'=>'tipo de documento','numero_documento'=>'número de documento','codigo_estudiante'=>'código del estudiante','anio_escolar_id'=>'año escolar','nivel_id'=>'nivel','grado_id'=>'grado','seccion_id'=>'sección','genero'=>'sexo','telefono'=>'teléfono','revision'=>'versión de los datos','q'=>'búsqueda'][$field] ?? $field;
    }
    public static function text(array $data, string $key, int $max, bool $required = true): ?string
    {
        $value = $data[$key] ?? null;
        if ($value === null && !$required) return null;
        $label=self::label($key);
        if (!is_string($value)) throw new HttpException("Campo inválido: $label.");
        $value = trim($value);
        if ($value === '' && !$required) return null;
        if ($value === '' || mb_strlen($value) > $max || preg_match('/[\x00-\x1F\x7F]/u', $value)) throw new HttpException("Revisa el campo $label (máximo $max caracteres).");
        return $value;
    }
    public static function id($value, string $field): int
    {
        $label=self::label($field);
        if ((!is_int($value) && !is_string($value)) || !preg_match('/^[1-9][0-9]{0,9}$/', (string)$value) || (float)$value > 2147483647) throw new HttpException("Selecciona un valor válido para $label.");
        return (int)$value;
    }
    public static function person(array $input, bool $guardian = false): array
    {
        $data = [];
        foreach (['nombres'=>100, 'apellidos'=>100, 'tipo_documento'=>20, 'numero_documento'=>20, 'genero'=>20, 'correo'=>100, 'telefono'=>20] as $key=>$max) {
            $data[$key] = self::text($input, $key, $max, in_array($key,['nombres','apellidos','tipo_documento','numero_documento'], true));
        }
        if (strtoupper($data['tipo_documento'])==='DNI' && !preg_match('/^[0-9]{8}$/', $data['numero_documento'])) throw new HttpException('El DNI debe tener ocho dígitos.');
        if ($data['correo'] !== null && !filter_var($data['correo'], FILTER_VALIDATE_EMAIL)) throw new HttpException('El correo electrónico no es válido.');
        if ($data['telefono'] !== null && !preg_match('/^[0-9]{9}$/', $data['telefono'])) throw new HttpException('El teléfono móvil peruano debe tener exactamente nueve dígitos.');
        return $data;
    }
    public static function validateSex(array $person,?array $existing=null):void
    {
        $sex=$person['genero']??null;
        if($sex!==null&&!in_array($sex,['Masculino','Femenino'],true)&&($existing===null||$sex!==($existing['genero']??null)))throw new HttpException('Selecciona Masculino o Femenino en Sexo.');
    }
    public static function integral(array $input, bool $create, bool $allowUnenrolled=false): array
    {
        foreach (['estudiante'] as $key) if (!isset($input[$key]) || !is_array($input[$key])) throw new HttpException("Faltan los datos de $key.");
        $result=['persona'=>self::person($input['estudiante']),'codigo'=>array_key_exists('codigo_estudiante',$input['estudiante'])?self::text($input['estudiante'],'codigo_estudiante',20,false):self::text($input['estudiante'],'numero_documento',20),'apoderado'=>null,'parentesco'=>'Apoderado'];
        if(!empty($input['apoderado'])) {
            if(!is_array($input['apoderado']))throw new HttpException('Datos de apoderado inválidos.');
            $result['apoderado']=self::person($input['apoderado']+['tipo_documento'=>'DNI'],true);
            $result['parentesco']=self::text($input['apoderado'],'parentesco',50,false)??'Apoderado';
            if($result['persona']['numero_documento']===$result['apoderado']['numero_documento'])throw new HttpException('El estudiante y su apoderado deben ser personas distintas.');
        }
        $value=$input['estudiante']['tiene_discapacidad']??null;
        if(!in_array($value,[null,true,false,0,1,'0','1'],true))throw new HttpException('Indica Sí, No o No especificado en discapacidad.');
        $result['discapacidad']=['tiene_discapacidad'=>$value===null?null:(int)$value,'tipo_discapacidad'=>self::text($input['estudiante'],'tipo_discapacidad',100,false)];
        if($result['discapacidad']['tipo_discapacidad']!==null && $result['discapacidad']['tiene_discapacidad']!==1)throw new HttpException('El tipo de discapacidad solo corresponde cuando seleccionas Sí.');
        $result['actualiza_discapacidad']=$create||array_key_exists('tiene_discapacidad',$input['estudiante']);
        if ($create && (!$allowUnenrolled || isset($input['matricula']))) {
            if (!isset($input['matricula']) || !is_array($input['matricula'])) throw new HttpException('Falta la matrícula académica.');
            foreach (['anio_escolar_id','nivel_id','grado_id','seccion_id'] as $key) $result['matricula'][$key]=self::id($input['matricula'][$key] ?? null,$key);
            if (isset($input['matricula']['estado']) && $input['matricula']['estado']!=='MATRICULADO') throw new HttpException('El estado inicial de matrícula es MATRICULADO.');
            if (isset($input['matricula']['fecha_matricula'])) throw new HttpException('La fecha de matrícula la asigna el servidor al guardar.');
        } elseif(!$create) {
            if (isset($input['matricula'])) throw new HttpException('La edición no permite cambiar matrículas históricas ni crear una nueva.',409);
            if(isset($input['cambio_seccion'])){if(!is_array($input['cambio_seccion']))throw new HttpException('Cambio de sección inválido.');$result['cambio_seccion']=$input['cambio_seccion'];}
            $result['revision']=self::text($input,'revision',64);
        }
        return $result;
    }
}

<?php
namespace App\Services;
use App\Core\HttpException;

class StudentInput
{
    private static function label(string $field): string
    {
        return ['tipo_documento'=>'tipo de documento','numero_documento'=>'número de documento','codigo_estudiante'=>'código del estudiante','anio_escolar_id'=>'año escolar','nivel_id'=>'nivel','grado_id'=>'grado','seccion_id'=>'sección','genero'=>'género','telefono'=>'teléfono','revision'=>'versión de los datos','q'=>'búsqueda'][$field] ?? $field;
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
    public static function integral(array $input, bool $create): array
    {
        foreach (['estudiante','apoderado'] as $key) if (!isset($input[$key]) || !is_array($input[$key])) throw new HttpException("Faltan los datos de $key.");
        $result = ['persona'=>self::person($input['estudiante']), 'codigo'=>self::text($input['estudiante'],'numero_documento',20),
            'apoderado'=>self::person($input['apoderado'], true), 'parentesco'=>self::text($input['apoderado'],'parentesco',50)];
        if (($input['apoderado']['es_principal'] ?? null) !== true) throw new HttpException('Debes seleccionar un apoderado principal.');
        if (isset($input['estudiante']['estado']) && $input['estudiante']['estado'] !== 'ACTIVO') throw new HttpException('El estado inicial permitido es ACTIVO.');
        if ($result['persona']['numero_documento'] === $result['apoderado']['numero_documento']) throw new HttpException('El estudiante y su apoderado deben ser personas distintas.');
        if ($create) {
            if (!isset($input['matricula']) || !is_array($input['matricula'])) throw new HttpException('Falta la matrícula académica.');
            foreach (['anio_escolar_id','nivel_id','grado_id','seccion_id'] as $key) $result['matricula'][$key]=self::id($input['matricula'][$key] ?? null,$key);
            if (isset($input['matricula']['estado']) && $input['matricula']['estado']!=='MATRICULADO') throw new HttpException('El estado inicial de matrícula es MATRICULADO.');
            if (isset($input['matricula']['fecha_matricula'])) throw new HttpException('La fecha de matrícula la asigna el servidor al guardar.');
        } else {
            if (isset($input['matricula'])) throw new HttpException('La edición no permite cambiar matrículas históricas ni crear una nueva.',409);
            $result['revision']=self::text($input,'revision',64);
        }
        return $result;
    }
}

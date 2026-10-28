<?php
namespace App\Models;
use App\Core\Database;
use App\Core\HttpException;
use App\Services\StudentInput;
use PDO;
use PDOException;

class Academic extends BaseModel
{
    private const TABLES=['niveles','grados','secciones','anios_escolares','cursos','asignaciones_docentes','calendario_escolar','configuracion_horarios'];
    public function __construct(?PDO $connection=null) { $this->db=$connection ?? Database::getConnection(); }
    private function rows(string $sql,array $params=[]): array { $s=$this->db->prepare($sql);$s->execute($params);return $s->fetchAll(); }
    private function run(string $sql,array $params=[]): void { $s=$this->db->prepare($sql);$s->execute($params); }
    private function table(string $table): void { if (!in_array($table,self::TABLES,true)) throw new HttpException('Recurso no encontrado.',404); }
    private function revision(array $row): string { return hash('sha256',json_encode($row)); }
    public function catalog(): array
    {
        $data=[];
        foreach(['niveles','grados','secciones','anios_escolares','cursos'] as $t) $data[$t]=$this->rows("SELECT * FROM $t ORDER BY id");
        $data['docentes']=$this->rows("SELECT u.id,u.estado,CONCAT(p.nombres,' ',p.apellidos) AS nombre FROM usuarios u JOIN personas p ON p.id=u.persona_id JOIN roles r ON r.id=u.rol_id WHERE UPPER(r.nombre)='DOCENTE' AND u.estado<>2 ORDER BY p.apellidos,p.nombres");
        $data['tutorias']=$this->rows('SELECT id,usuario_id,seccion_id,anio_escolar_id FROM tutorias WHERE EXISTS (SELECT 1 FROM usuarios u WHERE u.id=tutorias.usuario_id AND u.estado<>2) ORDER BY id');
        return $data;
    }
    public function listing(string $table,array $filters=[]): array
    {
        $this->table($table);
        $where=[];$params=[];
        if($table==='asignaciones_docentes') $where[]='EXISTS (SELECT 1 FROM usuarios u WHERE u.id=asignaciones_docentes.usuario_id AND u.estado<>2)';
        $allowed=$table==='asignaciones_docentes' ? ['usuario_id','seccion_id','anio_escolar_id'] : ($table==='grados'||$table==='cursos' ? ['nivel_id'] : ($table==='secciones' ? ['grado_id'] : []));
        if($table==='calendario_escolar')$allowed=['anio_escolar_id'];
        if($table==='configuracion_horarios')$allowed=['anio_escolar_id','nivel_id'];
        foreach($allowed as $key) if(isset($filters[$key]) && $filters[$key]!=='') { $where[]="$key=?";$params[]=StudentInput::id($filters[$key],$key); }
        if($table==='calendario_escolar' && isset($filters['mes']) && $filters['mes']!=='') {
            if(!is_string($filters['mes']) || !preg_match('/^[0-9]{4}-(0[1-9]|1[0-2])$/',$filters['mes']))throw new HttpException('Selecciona un mes válido.');
            $where[]='fecha BETWEEN ? AND ?';$params[]=self::date($filters['mes'].'-01');$params[]=date('Y-m-t',strtotime($filters['mes'].'-01'));
        }
        if($table==='asignaciones_docentes' && isset($filters['vigente']) && $filters['vigente']==='1') $where[]='finalizado_en IS NULL';
        $items=$this->rows("SELECT * FROM $table".($where ? ' WHERE '.implode(' AND ',$where) : '').' ORDER BY id DESC',$params);
        $q=mb_strtolower(StudentInput::text($filters,'q',100,false) ?? '');
        if($q!=='') $items=array_values(array_filter($items,fn($r)=>str_contains(mb_strtolower((string)($r['nombre']??$r['anio']??'')),$q)));
        foreach($items as &$row) $row['revision']=$this->revision($row);
        return ['items'=>$items];
    }
    public function detail(string $table,int $id): array
    {
        $this->table($table);$rows=$this->rows("SELECT * FROM $table WHERE id=?",[$id]);
        if(!$rows || ($table==='asignaciones_docentes' && !$this->rows('SELECT id FROM usuarios WHERE id=? AND estado<>2',[$rows[0]['usuario_id']]))) throw new HttpException('Registro no encontrado.',404);
        $row=$rows[0];$row['revision']=$this->revision($row);return $row;
    }
    private function atomic(int $actor,callable $fn)
    {
        $engines=$this->rows('SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()');
        if(array_filter($engines,fn($r)=>strtoupper($r['ENGINE']??'')!=='INNODB')) throw new HttpException('Las operaciones académicas requieren tablas InnoDB.',503);
        $this->db->beginTransaction();
        try {
            // Mismo orden de bloqueo que la gestión de usuarios. También serializa catálogos y periodos.
            $this->rows('SELECT id FROM roles ORDER BY id FOR UPDATE');
            $u=$this->rows('SELECT u.estado,r.nombre FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE u.id=? FOR UPDATE',[$actor]);
            if(!$u || (int)$u[0]['estado']!==1 || strtoupper($u[0]['nombre'])!=='ADMINISTRADOR') throw new HttpException('No tienes permiso para administrar la configuración.',403);
            $result=$fn();$this->db->commit();return $result;
        } catch(\Throwable $e) {
            if($this->db->inTransaction())$this->db->rollBack();
            if($e instanceof PDOException && (($e->errorInfo[0]??'')==='23000'||in_array($e->errorInfo[1]??0,[1205,1213],true))) throw new HttpException('Registro duplicado, relación incompatible o cambio simultáneo. Revisa los datos.',409);
            throw $e;
        }
    }
    private function lock(string $table,int $id,array $input): array
    {
        $rows=$this->rows("SELECT * FROM $table WHERE id=? FOR UPDATE",[$id]);
        if(!$rows || ($table==='asignaciones_docentes' && !$this->rows('SELECT id FROM usuarios WHERE id=? AND estado<>2 FOR UPDATE',[$rows[0]['usuario_id']])))throw new HttpException('Registro no encontrado.',404);
        if(!hash_equals($this->revision($rows[0]),StudentInput::text($input,'revision',64)))throw new HttpException('El registro cambió. Actualiza el listado antes de editar.',409);
        return $rows[0];
    }
    private function exists(string $table,int $id): array
    {
        $rows=$this->rows("SELECT * FROM $table WHERE id=? FOR UPDATE",[$id]);
        if(!$rows)throw new HttpException('La relación académica seleccionada no existe.');return $rows[0];
    }
    public static function date($value): string
    {
        if(!is_string($value))throw new HttpException('Introduce una fecha válida.');
        $d=\DateTimeImmutable::createFromFormat('!Y-m-d',$value);
        if(!$d || $d->format('Y-m-d')!==$value)throw new HttpException('Introduce una fecha válida.');return $value;
    }
    private function year(int $id,bool $open=true): array
    {
        $row=$this->exists('anios_escolares',$id);
        if($open && ((int)$row['estado']!==1 || $row['fecha_fin']<date('Y-m-d')))throw new HttpException('El año escolar está cerrado o finalizó.',409);
        return $row;
    }
    private function input(string $table,array $in): array
    {
        if($table==='calendario_escolar'||$table==='configuracion_horarios') {
            $data=['anio_escolar_id'=>StudentInput::id($in['anio_escolar_id']??null,'año escolar')];$year=$this->year($data['anio_escolar_id']);
            if($table==='calendario_escolar') {
                $data['fecha']=self::date($in['fecha']??null);
                if($data['fecha']<$year['fecha_inicio']||$data['fecha']>$year['fecha_fin'])throw new HttpException('La fecha debe pertenecer al periodo escolar.');
                if(!in_array($in['modalidad']??null,['PRESENCIAL','VIRTUAL','SIN_CLASES'],true))throw new HttpException('Selecciona una modalidad válida.');
                $data['modalidad']=$in['modalidad'];$data['descripcion']=StudentInput::text($in,'descripcion',100,false);return $data;
            }
            $data['nivel_id']=StudentInput::id($in['nivel_id']??null,'nivel');$this->exists('niveles',$data['nivel_id']);
            $data['fecha_inicio']=self::date($in['fecha_inicio']??null);$data['fecha_fin']=self::date($in['fecha_fin']??null);
            if($data['fecha_inicio']>$data['fecha_fin']||$data['fecha_inicio']<$year['fecha_inicio']||$data['fecha_fin']>$year['fecha_fin'])throw new HttpException('La vigencia debe estar ordenada y dentro del año escolar.');
            foreach(['hora_entrada','hora_limite_tolerancia','hora_cierre_asistencia']as$key){$value=$in[$key]??null;if(!is_string($value)||!preg_match('/^(?:[01][0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?$/',$value))throw new HttpException('Introduce horarios válidos de 00:00 a 23:59.');$data[$key]=strlen($value)===5?$value.':00':$value;}
            if($data['hora_entrada']>$data['hora_limite_tolerancia']||$data['hora_limite_tolerancia']>=$data['hora_cierre_asistencia'])throw new HttpException('El inicio debe ser anterior o igual al límite puntual; el cierre debe ser posterior al límite.');
            return $data;
        }
        if($table==='anios_escolares') {
            $year=StudentInput::id($in['anio']??null,'año');if($year<1900||$year>9999)throw new HttpException('Año escolar fuera de rango.');
            $start=self::date($in['fecha_inicio']??null);$end=self::date($in['fecha_fin']??null);
            if($start>$end)throw new HttpException('La fecha de inicio debe ser anterior o igual al fin.');
            if(!in_array($in['estado']??null,[0,1,'0','1'],true))throw new HttpException('Selecciona un estado válido.');
            return ['anio'=>$year,'fecha_inicio'=>$start,'fecha_fin'=>$end,'estado'=>(int)$in['estado']];
        }
        if($table==='asignaciones_docentes') {
            $data=[];foreach(['usuario_id','curso_id','seccion_id','anio_escolar_id'] as $key)$data[$key]=StudentInput::id($in[$key]??null,$key);
            $this->year($data['anio_escolar_id']);
            $teacher=$this->rows("SELECT u.id FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE u.id=? AND u.estado=1 AND UPPER(r.nombre)='DOCENTE' FOR UPDATE",[$data['usuario_id']]);
            if(!$teacher)throw new HttpException('Selecciona un usuario docente habilitado.');
            $course=$this->exists('cursos',$data['curso_id']);$section=$this->exists('secciones',$data['seccion_id']);$grade=$this->exists('grados',(int)$section['grado_id']);
            if((int)$course['nivel_id']!==(int)$grade['nivel_id'])throw new HttpException('El curso y la sección deben pertenecer al mismo nivel.');return $data;
        }
        $data=['nombre'=>StudentInput::text($in,'nombre',$table==='secciones'?10:($table==='cursos'?100:50))];
        if($table==='niveles' && !in_array($data['nombre'],['Primaria','Secundaria'],true))throw new HttpException('Los niveles institucionales son Primaria y Secundaria.');
        if($table==='grados'||$table==='cursos') {$data['nivel_id']=StudentInput::id($in['nivel_id']??null,'nivel');$this->exists('niveles',$data['nivel_id']);}
        if($table==='secciones') {$data['grado_id']=StudentInput::id($in['grado_id']??null,'grado');$this->exists('grados',$data['grado_id']);}
        return $data;
    }
    private function historical(string $table,int $id): bool
    {
        $queries=[
            'niveles'=>['SELECT id FROM grados WHERE nivel_id=? LIMIT 1','SELECT id FROM cursos WHERE nivel_id=? LIMIT 1','SELECT id FROM configuracion_horarios WHERE nivel_id=? LIMIT 1'],
            'grados'=>['SELECT id FROM secciones WHERE grado_id=? LIMIT 1'],
            'secciones'=>['SELECT id FROM matriculas WHERE seccion_id=? LIMIT 1','SELECT id FROM asignaciones_docentes WHERE seccion_id=? LIMIT 1','SELECT id FROM tutorias WHERE seccion_id=? LIMIT 1'],
            'cursos'=>['SELECT id FROM asignaciones_docentes WHERE curso_id=? LIMIT 1']
        ];
        foreach($queries[$table]??[] as $q)if($this->rows($q,[$id]))return true;return false;
    }
    public function save(string $table,array $in,int $actor,?int $id=null): array
    {
        $this->table($table);
        return $this->atomic($actor,function()use($table,$in,$id){
            $old=$id ? $this->lock($table,$id,$in) : null;$data=$this->input($table,$in);
            if($table==='configuracion_horarios') {
                // El bloqueo compartido de roles + el año serializan la comprobación del intervalo.
                if($this->rows('SELECT id FROM configuracion_horarios WHERE anio_escolar_id=? AND nivel_id=? AND fecha_inicio<=? AND fecha_fin>=? AND id<>? FOR UPDATE',[$data['anio_escolar_id'],$data['nivel_id'],$data['fecha_fin'],$data['fecha_inicio'],$id??0]))throw new HttpException('Ya existe un horario para ese nivel y parte de esa vigencia.',409);
                if($old && $this->rows('SELECT a.id FROM asistencias a JOIN calendario_escolar c ON c.id=a.calendario_escolar_id JOIN matriculas m ON m.id=a.matricula_id JOIN secciones s ON s.id=m.seccion_id JOIN grados g ON g.id=s.grado_id WHERE c.anio_escolar_id=? AND g.nivel_id=? AND c.fecha BETWEEN ? AND ? LIMIT 1',[$old['anio_escolar_id'],$old['nivel_id'],$old['fecha_inicio'],$old['fecha_fin']]))throw new HttpException('El horario corresponde a asistencias existentes. Conserva su vigencia histórica; configura un periodo posterior sin solaparlo.',409);
            } elseif($table==='calendario_escolar' && $old) {
                $used=$this->rows('SELECT id FROM asistencias WHERE calendario_escolar_id=? LIMIT 1',[$id]);
                if($used && ($data['fecha']!==$old['fecha']||$data['modalidad']!==$old['modalidad']||$data['anio_escolar_id']!==(int)$old['anio_escolar_id']))throw new HttpException('La jornada tiene asistencias. No se puede cambiar su fecha, año ni modalidad.',409);
            } elseif($old && $table==='asignaciones_docentes') {
                if($old['finalizado_en']!==null)throw new HttpException('Una asignación finalizada se conserva como historial.',409);
                $changed=false;foreach($data as $k=>$v)if((string)$old[$k]!== (string)$v)$changed=true;
                if(!$changed)return $this->detail($table,$id);
                // No reinterpretar un horario de clase existente ni moverlo a otro docente.
                if($this->rows('SELECT id FROM horarios_clase WHERE asignacion_docente_id=? LIMIT 1',[$id]))throw new HttpException('La asignación tiene horarios de clase. Finalízala y registra otra; sus horarios históricos se conservarán.',409);
                $this->run('UPDATE asignaciones_docentes SET finalizado_en=NOW() WHERE id=?',[$id]);$id=null;
            } elseif($old && $table==='anios_escolares') {
                if((int)$data['anio']!==(int)$old['anio'])throw new HttpException('El identificador del año escolar no se modifica.');
                $outside=$this->rows('SELECT id FROM calendario_escolar WHERE anio_escolar_id=? AND (fecha<? OR fecha>?) LIMIT 1',[$id,$data['fecha_inicio'],$data['fecha_fin']]);
                $schedule=$this->rows('SELECT id FROM configuracion_horarios WHERE anio_escolar_id=? AND (fecha_inicio<? OR fecha_fin>?) LIMIT 1',[$id,$data['fecha_inicio'],$data['fecha_fin']]);
                if($outside||$schedule)throw new HttpException('El periodo dejaría jornadas u horarios fuera del año escolar.',409);
                if(($old['fecha_inicio']!==$data['fecha_inicio']||$old['fecha_fin']!==$data['fecha_fin']) && $this->rows('SELECT id FROM matriculas WHERE anio_escolar_id=? LIMIT 1',[$id]))throw new HttpException('El año tiene matrículas. Conserva sus fechas para no reinterpretar el historial.',409);
            } elseif($old && $this->historical($table,$id)) {
                foreach($data as $key=>$value)if((string)$old[$key]!== (string)$value)throw new HttpException('El registro tiene relaciones académicas. Conserva sus datos históricos y registra una nueva estructura.',409);
            }
            if($id) {$sets=implode(',',array_map(fn($k)=>"$k=?",array_keys($data)));$this->run("UPDATE $table SET $sets WHERE id=?",[...array_values($data),$id]);}
            else {$keys=implode(',',array_keys($data));$marks=implode(',',array_fill(0,count($data),'?'));$this->run("INSERT INTO $table ($keys) VALUES ($marks)",array_values($data));$id=(int)$this->db->lastInsertId();}
            return $this->detail($table,$id);
        });
    }
    public function finish(int $id,array $in,int $actor): array
    {
        return $this->atomic($actor,function()use($id,$in){$old=$this->lock('asignaciones_docentes',$id,$in);if($old['finalizado_en']!==null)throw new HttpException('La asignación ya está finalizada.',409);$this->run('UPDATE asignaciones_docentes SET finalizado_en=NOW() WHERE id=?',[$id]);return $this->detail('asignaciones_docentes',$id);});
    }
    public function dayRules(string $date,int $levelId): array
    {
        $date=self::date($date);$level=$this->rows('SELECT nombre FROM niveles WHERE id=?',[$levelId]);
        if(!$level)throw new HttpException('Nivel no encontrado.',404);
        $days=$this->rows('SELECT c.*,y.estado AS anio_activo,y.fecha_inicio,y.fecha_fin FROM calendario_escolar c JOIN anios_escolares y ON y.id=c.anio_escolar_id WHERE c.fecha=?',[$date]);
        $result=['fecha'=>$date,'configurada'=>false,'modalidad'=>null,'registro_manual'=>false,'control_ingreso'=>false,'cierre_automatico_configurado'=>false,'horario'=>null,'aviso'=>'Fecha sin jornada configurada.'];
        if(!$days)return $result;$day=$days[0];$result['configurada']=true;$result['modalidad']=$day['modalidad'];
        if((int)$day['anio_activo']!==1||$date<$day['fecha_inicio']||$date>$day['fecha_fin']){$result['aviso']='Año escolar inactivo o fecha fuera de su periodo.';return $result;}
        if($day['modalidad']==='SIN_CLASES'){$result['aviso']='Sin clases: no corresponde registrar asistencia ni generar faltas.';return $result;}
        if(!in_array($day['modalidad'],['PRESENCIAL','VIRTUAL'],true)){$result['aviso']='Modalidad no reconocida.';return $result;}
        $result['registro_manual']=true;
        if($day['modalidad']==='VIRTUAL'){$result['aviso']='Registro manual del docente; sin cierre automático.';return $result;}
        $schedules=$this->rows('SELECT * FROM configuracion_horarios WHERE anio_escolar_id=? AND nivel_id=? AND fecha_inicio<=? AND fecha_fin>=?',[$day['anio_escolar_id'],$levelId,$date,$date]);
        if(count($schedules)!==1){$result['aviso']='No existe un único horario aplicable. Revisa la configuración.';return $result;}
        $schedule=$schedules[0];
        if($schedule['hora_entrada']>$schedule['hora_limite_tolerancia']||$schedule['hora_limite_tolerancia']>=$schedule['hora_cierre_asistencia']){$result['aviso']='Horario existente inconsistente.';return $result;}
        $secondary=mb_strtolower(trim($level[0]['nombre']))==='secundaria';
        $result['horario']=$schedule;$result['control_ingreso']=$secondary;$result['cierre_automatico_configurado']=$secondary;
        $result['aviso']=$secondary?'Configuración presencial disponible; generación automática aún no implementada.':'Asistencia manual del docente de Primaria.';return $result;
    }
}

<?php
namespace App\Models;
use App\Core\Database;
use App\Core\HttpException;
use App\Services\StudentInput;
use PDO;
use PDOException;

class StudentQr extends BaseModel
{
    public function __construct(?PDO $db=null){$this->db=$db??Database::getConnection();}
    private function rows(string $sql,array $params=[]):array{$s=$this->db->prepare($sql);$s->execute($params);return $s->fetchAll();}
    private function run(string $sql,array $params=[]):void{$s=$this->db->prepare($sql);$s->execute($params);}
    private function token(array $row):string
    {
        $key=getenv('QR_TOKEN_KEY');
        if(!is_string($key)||!preg_match('/^[a-f0-9]{64}$/',$key))throw new HttpException('Configura la clave privada QR del backend antes de generar o recuperar códigos.',503);
        return 'SIGACE1.'.hash_hmac('sha256','SIGACE/QR/v1/'.$row['id'].'/'.$row['estudiante_id'],hex2bin($key));
    }
    public static function digest($token):string
    {
        if(!is_string($token)||!preg_match('/^SIGACE1\.[a-f0-9]{64}$/',$token))throw new HttpException('Código QR inválido. Utiliza un código emitido por SIGACE.',422);
        return hash('sha256',$token);
    }
    private function data(int $studentId):array
    {
        $students=$this->rows('SELECT e.id,e.estado,p.nombres,p.apellidos FROM estudiantes e JOIN personas p ON p.id=e.persona_id WHERE e.id=?',[$studentId]);
        if(!$students || $students[0]['estado']==='ELIMINADO')throw new HttpException('Estudiante no encontrado.',404);
        $rows=$this->rows('SELECT * FROM codigos_qr WHERE estudiante_id=? ORDER BY id DESC',[$studentId]);
        return [$students[0],$rows];
    }
    private function version(array $rows):string{return hash('sha256',json_encode($rows));}
    public function detail(int $studentId):array
    {
        [$student,$rows]=$this->data($studentId);$active=array_values(array_filter($rows,fn($r)=>(int)$r['activo']===1));$current=count($active)===1?$active[0]:null;$token=null;$notice=null;
        if(count($active)>1)$notice='Hay varios códigos activos. Un administrador debe regenerar explícitamente el QR para regularizarlos.';
        if($current){$candidate=$this->token($current);if(hash_equals($current['codigo_hash'],hash('sha256',$candidate)))$token=$candidate;else $notice='El código existente no es recuperable con esta configuración. Regenera explícitamente el QR si necesitas una nueva impresión.';}
        return ['estudiante'=>$student,'qr'=>$current?['id'=>(int)$current['id'],'generado_en'=>$current['generado_en']]:null,'token'=>$token,'revision'=>$this->version($rows),'aviso'=>$notice,'tiene_historial'=>(bool)$rows,'exportable'=>$token!==null&&$student['estado']==='ACTIVO'];
    }
    public function manage(int $studentId,string $action,array $input,int $actorId):array
    {
        if(!in_array($action,['generar','regenerar','desactivar'],true))throw new HttpException('Operación QR no válida.');
        $this->db->beginTransaction();
        try{
            $engines=$this->rows("SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('roles','usuarios','estudiantes','codigos_qr')");
            if(count($engines)!==4||array_filter($engines,fn($r)=>strtoupper($r['ENGINE']??'')!=='INNODB'))throw new HttpException('La gestión QR requiere tablas InnoDB.',503);
            $this->rows('SELECT id FROM roles ORDER BY id FOR UPDATE');$actor=$this->rows('SELECT u.estado,UPPER(r.nombre) AS rol FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE u.id=? FOR UPDATE',[$actorId]);
            if(!$actor||(int)$actor[0]['estado']!==1||$actor[0]['rol']!=='ADMINISTRADOR')throw new HttpException('Solo el administrador puede gestionar códigos QR.',403);
            $students=$this->rows('SELECT id,estado FROM estudiantes WHERE id=? FOR UPDATE',[$studentId]);if(!$students || $students[0]['estado']==='ELIMINADO')throw new HttpException('Estudiante no encontrado.',404);
            $rows=$this->rows('SELECT * FROM codigos_qr WHERE estudiante_id=? ORDER BY id DESC FOR UPDATE',[$studentId]);
            if(!hash_equals($this->version($rows),StudentInput::text($input,'revision',64)))throw new HttpException('El código cambió. Actualiza la ficha antes de continuar.',409);
            if($action!=='desactivar'&&$students[0]['estado']!=='ACTIVO')throw new HttpException('Solo se emiten códigos para estudiantes activos.',409);
            $active=array_values(array_filter($rows,fn($r)=>(int)$r['activo']===1));
            if($action==='generar'&&$rows)throw new HttpException('El estudiante ya tiene historial QR. Usa regenerar explícitamente para emitir otro código.',409);
            if($action!=='generar')StudentInput::text($input,'motivo',500);
            if($action==='desactivar'&&!$active)throw new HttpException('No hay un código activo para desactivar.',409);
            if($action!=='desactivar')$this->token(['id'=>0,'estudiante_id'=>$studentId]); // Verifica la configuración antes de modificar filas.
            $this->run('UPDATE codigos_qr SET activo=0,desactivado_en=? WHERE estudiante_id=? AND activo=1',[date('Y-m-d H:i:s'),$studentId]);
            if($action!=='desactivar'){
                $this->run('INSERT INTO codigos_qr (estudiante_id,codigo_hash,activo,generado_en) VALUES (?,?,1,?)',[$studentId,hash('sha256',random_bytes(32)),date('Y-m-d H:i:s')]);
                $id=(int)$this->db->lastInsertId();$token=$this->token(['id'=>$id,'estudiante_id'=>$studentId]);$this->run('UPDATE codigos_qr SET codigo_hash=? WHERE id=?',[hash('sha256',$token),$id]);
            }
            $result=$this->detail($studentId);$this->db->commit();return $result;
        }catch(\Throwable $e){if($this->db->inTransaction())$this->db->rollBack();if($e instanceof PDOException&&(($e->errorInfo[0]??'')==='23000'||in_array($e->errorInfo[1]??0,[1205,1213],true)))throw new HttpException('Conflicto al gestionar el QR. Actualiza la ficha e inténtalo otra vez.',409);throw $e;}
    }
}

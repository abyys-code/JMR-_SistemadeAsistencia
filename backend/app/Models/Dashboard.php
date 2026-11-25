<?php
namespace App\Models;
use App\Services\SchemaVersion;
class Dashboard extends BaseModel
{
    private function rows(string $sql, array $params = []): array
    {
        $stmt = $this->db->prepare($sql); $stmt->execute($params); return $stmt->fetchAll();
    }
    public function summary(array $user): array
    {
        $today = date('Y-m-d');
        $years = $this->rows('SELECT id, anio FROM anios_escolares WHERE estado=1 AND fecha_inicio<=? AND fecha_fin>=?', [$today, $today]);
        $year = count($years) === 1 ? $years[0] : null;
        $result = ['fecha' => $today, 'anio' => $year ? (int)$year['anio'] : null, 'modalidad' => null,
            'aviso' => $year ? null : 'No hay un único año escolar activo vigente. Revisa los periodos escolares.',
            'matriculados' => null, 'estudiantes' => null, 'docentes' => null, 'niveles' => [],
            'asistencia' => null, 'secciones' => [], 'recientes' => []];
        if ($user['rol'] === 'ADMINISTRADOR') {
            $result['estudiantes'] = (int)$this->rows("SELECT COUNT(*) AS total FROM estudiantes WHERE estado<>'ELIMINADO'")[0]['total'];
            $result['docentes'] = (int)$this->rows("SELECT COUNT(*) AS total FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE UPPER(r.nombre)='DOCENTE' AND u.estado=1")[0]['total'];
        }
        if (!$year) return $result;
        $yearId = (int)$year['id'];
        $teacher = $user['rol'] === 'DOCENTE';
        $scope = ' AND DATE(m.fecha_matricula)<=CURRENT_DATE AND ('.SchemaVersion::end($this->db).' IS NULL OR '.SchemaVersion::end($this->db).'>=CURRENT_DATE)';
        $params = [$yearId];
        if($user['rol']==='AUXILIAR')$scope.=' AND EXISTS (SELECT 1 FROM secciones sx JOIN grados gx ON gx.id=sx.grado_id WHERE sx.id=m.seccion_id AND gx.nivel_id='.(int)\App\Services\AuxiliaryScope::level($this->db).')';
        if ($teacher) {
            $scope .= ' AND EXISTS (SELECT 1 FROM tutorias t WHERE t.usuario_id=? AND t.seccion_id=m.seccion_id AND t.anio_escolar_id=m.anio_escolar_id '.(SchemaVersion::current($this->db)?' AND t.finalizado_en IS NULL':'').')';
            $params[] = $user['id'];
            $result['secciones']=$this->rows('SELECT s.id,s.nombre AS seccion,g.nombre AS grado,n.nombre AS nivel FROM tutorias t JOIN secciones s ON s.id=t.seccion_id JOIN grados g ON g.id=s.grado_id JOIN niveles n ON n.id=g.nivel_id WHERE t.anio_escolar_id=? AND t.usuario_id=? '.(SchemaVersion::current($this->db)?' AND t.finalizado_en IS NULL':'').' ORDER BY n.nombre,g.nombre,s.nombre',[$yearId,$user['id']]);
        }
        $from = " FROM matriculas m JOIN estudiantes e ON e.id=m.estudiante_id WHERE m.anio_escolar_id=? AND m.estado='MATRICULADO' AND e.estado='ACTIVO'" . $scope;
        $result['matriculados'] = (int)$this->rows('SELECT COUNT(*) AS total' . $from, $params)[0]['total'];
        if (!$teacher) {
            $result['niveles'] = $this->rows("SELECT n.nombre, COUNT(m.id) AS total FROM niveles n JOIN grados g ON g.nivel_id=n.id JOIN secciones s ON s.grado_id=g.id LEFT JOIN matriculas m ON m.seccion_id=s.id AND m.anio_escolar_id=? AND m.estado='MATRICULADO' AND DATE(m.fecha_matricula)<=CURRENT_DATE AND (".SchemaVersion::end($this->db)." IS NULL OR ".SchemaVersion::end($this->db).">=CURRENT_DATE) AND EXISTS (SELECT 1 FROM estudiantes e WHERE e.id=m.estudiante_id AND e.estado='ACTIVO') WHERE ".($user['rol']==='AUXILIAR'?'n.id='.(int)\App\Services\AuxiliaryScope::level($this->db):'1=1')." GROUP BY n.id,n.nombre ORDER BY n.nombre", [$yearId]);
        }
        $calendar = $this->rows('SELECT id, modalidad FROM calendario_escolar WHERE fecha=? AND anio_escolar_id=?', [$today, $yearId]);
        if (!$calendar) { $result['aviso'] = 'La jornada de hoy todavía no está configurada.'; return $result; }
        $calendar = $calendar[0]; $result['modalidad'] = $calendar['modalidad'];
        if ($calendar['modalidad'] === 'SIN_CLASES') { $result['aviso'] = 'Hoy no hay clases. No corresponde calcular estudiantes pendientes.'; return $result; }
        if (!in_array($calendar['modalidad'], ['PRESENCIAL','VIRTUAL'], true)) { $result['aviso'] = 'Modalidad de jornada no reconocida.'; return $result; }
        $counts = $this->rows('SELECT a.estado, COUNT(*) AS total FROM asistencias a JOIN matriculas m ON m.id=a.matricula_id JOIN estudiantes e ON e.id=m.estudiante_id WHERE a.calendario_escolar_id=? AND m.anio_escolar_id=? AND m.estado=\'MATRICULADO\' AND e.estado=\'ACTIVO\'' . $scope . ' GROUP BY a.estado', array_merge([$calendar['id']], $params));
        $attendance = ['PRESENTE'=>0,'TARDANZA'=>0,'FALTA'=>0,'JUSTIFICADO'=>0,'SIN_REGISTRO'=>0,'REGISTRADOS'=>0];
        foreach ($counts as $row) {
            $attendance['REGISTRADOS'] += (int)$row['total'];
            if (array_key_exists($row['estado'], $attendance)) $attendance[$row['estado']] = (int)$row['total'];
        }
        $attendance['SIN_REGISTRO'] = max(0, $result['matriculados'] - $attendance['REGISTRADOS']);
        $result['asistencia'] = $attendance;
        $result['recientes'] = $this->rows("SELECT CONCAT(p.nombres,' ',p.apellidos) AS estudiante, n.nombre AS nivel, g.nombre AS grado, s.nombre AS seccion, a.estado, a.tipo_registro, a.hora_ingreso, a.fecha_hora_registro FROM asistencias a JOIN matriculas m ON m.id=a.matricula_id JOIN estudiantes e ON e.id=m.estudiante_id JOIN personas p ON p.id=e.persona_id JOIN secciones s ON s.id=m.seccion_id JOIN grados g ON g.id=s.grado_id JOIN niveles n ON n.id=g.nivel_id WHERE a.calendario_escolar_id=? AND m.anio_escolar_id=? AND m.estado='MATRICULADO' AND e.estado='ACTIVO'" . $scope . ' ORDER BY a.fecha_hora_registro DESC,a.id DESC LIMIT 6', array_merge([$calendar['id']], $params));
        return $result;
    }
}

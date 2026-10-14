<?php
namespace App\Models;
class User extends BaseModel
{
    private function find(string $column, $value): ?array
    {
        $stmt = $this->db->prepare("SELECT u.id, u.password_hash, u.estado, p.nombres, p.apellidos, r.nombre AS rol FROM usuarios u JOIN personas p ON p.id=u.persona_id JOIN roles r ON r.id=u.rol_id WHERE u.$column = ? LIMIT 1");
        $stmt->execute([$value]);
        return $stmt->fetch() ?: null;
    }
    public function byUsername(string $name): ?array { return $this->find('username', $name); }
    public function byId(int $id): ?array { return $this->find('id', $id); }
    public static function publicData(array $user): array
    {
        return ['id' => (int)$user['id'], 'nombre' => $user['nombres'] . ' ' . $user['apellidos'], 'rol' => strtoupper($user['rol'])];
    }
    public static function enabled(?array $user): bool
    {
        return $user && (int)$user['estado'] === 1 && in_array(strtoupper($user['rol']), ['ADMINISTRADOR', 'AUXILIAR', 'DOCENTE'], true);
    }
}

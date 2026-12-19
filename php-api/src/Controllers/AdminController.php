<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\Response;
use App\Models\DataModel;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\MailService;

class AdminController
{
    public static function bootstrap(): never
    {
        $user = AuthService::requireAuth();
        Response::json(DataModel::bootstrap($user));
    }

    public static function createProject(): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'newProject');
        $b = Response::body();
        $spaceId = (int)($b['space_id'] ?? 0);
        if (!AuthService::userInSpace($user, $spaceId)) {
            Response::json(['error' => 'Sin acceso al espacio'], 403);
        }
        $pdo = Database::connection();
        $pdo->prepare('INSERT INTO projects (space_id, title, folder, description, created_by) VALUES (?, ?, ?, ?, ?)')
            ->execute([$spaceId, trim((string)$b['title']), $b['folder'] ?? 'General', $b['description'] ?? '', $user['id']]);
        AuditService::log($user, 'Creó proyecto', (string)$b['title'], $spaceId);
        Response::json(['id' => (int)$pdo->lastInsertId()]);
    }

    public static function updateProject(int $id): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'editProject');
        $b = Response::body();
        Database::connection()->prepare('UPDATE projects SET title = ?, folder = ?, description = ?, space_id = ? WHERE id = ?')
            ->execute([trim((string)$b['title']), $b['folder'] ?? 'General', $b['description'] ?? '', (int)$b['space_id'], $id]);
        AuditService::log($user, 'Editó proyecto', (string)$b['title'], (int)$b['space_id']);
        Response::json(['ok' => true]);
    }

    public static function deleteProject(int $id): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'editProject');
        Database::connection()->prepare('DELETE FROM projects WHERE id = ?')->execute([$id]);
        Response::json(['ok' => true]);
    }

    public static function createTemplate(): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'newTemplate');
        $b = Response::body();
        $pdo = Database::connection();
        $pdo->prepare('INSERT INTO templates (space_id, title, category, priority, description, subtasks_json, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([
                !empty($b['space_id']) ? (int)$b['space_id'] : null,
                trim((string)$b['title']),
                $b['category'] ?? 'Diseño',
                $b['priority'] ?? 'Media',
                $b['description'] ?? '',
                json_encode($b['subtasks'] ?? [], JSON_UNESCAPED_UNICODE),
                $user['id'],
            ]);
        AuditService::log($user, 'Creó plantilla', (string)$b['title']);
        Response::json(['id' => (int)$pdo->lastInsertId()]);
    }

    public static function deleteTemplate(int $id): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'delTemplate');
        Database::connection()->prepare('DELETE FROM templates WHERE id = ?')->execute([$id]);
        Response::json(['ok' => true]);
    }

    public static function createAutomation(): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'newRule');
        $b = Response::body();
        $pdo = Database::connection();
        $pdo->prepare('INSERT INTO automations (space_id, title, trigger_status, target_priority, is_enabled, created_by) VALUES (?, ?, ?, ?, 1, ?)')
            ->execute([(int)$b['space_id'], $b['title'], $b['trigger_status'], $b['target_priority'], $user['id']]);
        AuditService::log($user, 'Creó regla automática', (string)$b['title']);
        Response::json(['id' => (int)$pdo->lastInsertId()]);
    }

    public static function toggleAutomation(int $id): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'toggleRule');
        $b = Response::body();
        Database::connection()->prepare('UPDATE automations SET is_enabled = ? WHERE id = ?')
            ->execute([!empty($b['is_enabled']) ? 1 : 0, $id]);
        Response::json(['ok' => true]);
    }

    public static function deleteAutomation(int $id): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'editRule');
        Database::connection()->prepare('DELETE FROM automations WHERE id = ?')->execute([$id]);
        Response::json(['ok' => true]);
    }

    public static function createTeam(): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'newGroup');
        $b = Response::body();
        $pdo = Database::connection();
        $pdo->prepare('INSERT INTO teams (name, description) VALUES (?, ?)')->execute([$b['name'], $b['description'] ?? '']);
        $teamId = (int)$pdo->lastInsertId();
        $ins = $pdo->prepare('INSERT IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)');
        foreach (($b['member_ids'] ?? []) as $uid) {
            $ins->execute([$teamId, (int)$uid]);
        }
        AuditService::log($user, 'Creó equipo', (string)$b['name']);
        Response::json(['id' => $teamId]);
    }

    public static function updateTeam(int $id): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'editGroup');
        $b = Response::body();
        $pdo = Database::connection();
        $pdo->prepare('UPDATE teams SET name = ?, description = ? WHERE id = ?')->execute([$b['name'], $b['description'] ?? '', $id]);
        if (is_array($b['member_ids'] ?? null)) {
            $pdo->prepare('DELETE FROM team_members WHERE team_id = ?')->execute([$id]);
            $ins = $pdo->prepare('INSERT IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)');
            foreach ($b['member_ids'] as $uid) {
                $ins->execute([$id, (int)$uid]);
            }
        }
        Response::json(['ok' => true]);
    }

    public static function createUser(): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'newPerson');
        $b = Response::body();
        $hash = password_hash((string)($b['password'] ?? 'Punto2026*'), PASSWORD_BCRYPT);
        $pdo = Database::connection();
        $pdo->prepare('INSERT INTO users (first_name, last_name, email, alias, password_hash, avatar_color, role_id) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([
                $b['first_name'],
                $b['last_name'],
                mb_strtolower(trim((string)$b['email'])),
                $b['alias'] ?? '',
                $hash,
                $b['avatar_color'] ?? '#c5d7ff',
                (int)($b['role_id'] ?? 3),
            ]);
        AuditService::log($user, 'Creó integrante', "{$b['first_name']} {$b['last_name']}");
        Response::json(['id' => (int)$pdo->lastInsertId()]);
    }

    public static function updateUser(int $id): never
    {
        $user = AuthService::requireAuth();
        if (!AuthService::hasPermission($user, 'editPerson') && !AuthService::hasPermission($user, 'giveRole')) {
            Response::json(['error' => 'Sin permiso para editar integrantes'], 403);
        }
        $b = Response::body();
        $pdo = Database::connection();
        $pdo->prepare('UPDATE users SET first_name = ?, last_name = ?, email = ?, alias = ?, role_id = ? WHERE id = ?')
            ->execute([$b['first_name'], $b['last_name'], $b['email'], $b['alias'] ?? '', (int)$b['role_id'], $id]);
        if (!empty($b['password'])) {
            $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
                ->execute([password_hash((string)$b['password'], PASSWORD_BCRYPT), $id]);
        }
        Response::json(['ok' => true]);
    }

    public static function deleteUser(int $id): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'deletePerson');
        if ($id === $user['id']) {
            Response::json(['error' => 'No puedes eliminar tu propio usuario'], 400);
        }
        Database::connection()->prepare('UPDATE users SET is_active = 0 WHERE id = ?')->execute([$id]);
        Response::json(['ok' => true]);
    }

    public static function createRole(): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'newRole');
        $b = Response::body();
        $pdo = Database::connection();
        $pdo->prepare('INSERT INTO roles (name, description, is_admin, permissions_json) VALUES (?, ?, 0, ?)')
            ->execute([$b['name'], $b['description'] ?? '', json_encode($b['permissions'] ?? [], JSON_UNESCAPED_UNICODE)]);
        Response::json(['id' => (int)$pdo->lastInsertId()]);
    }

    public static function updateRole(int $id): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'editRole');
        $b = Response::body();
        Database::connection()->prepare('UPDATE roles SET name = ?, description = ?, permissions_json = ? WHERE id = ?')
            ->execute([$b['name'], $b['description'] ?? '', json_encode($b['permissions'] ?? [], JSON_UNESCAPED_UNICODE), $id]);
        Response::json(['ok' => true]);
    }

    public static function readAllNotifications(): never
    {
        $user = AuthService::requireAuth();
        Database::connection()->prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?')->execute([$user['id']]);
        Response::json(['ok' => true]);
    }

    public static function audit(): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'audit');
        $page = max(1, (int)($_GET['page'] ?? 1));
        $limit = min(100, max(10, (int)($_GET['limit'] ?? 20)));
        $offset = ($page - 1) * $limit;

        $where = ['1=1'];
        $params = [];
        if (!empty($_GET['userId'])) {
            $where[] = 'user_id = ?';
            $params[] = (int)$_GET['userId'];
        }
        if (!empty($_GET['date'])) {
            $where[] = 'DATE(created_at) = ?';
            $params[] = $_GET['date'];
        }
        if (!empty($_GET['q'])) {
            $where[] = '(action LIKE ? OR detail LIKE ? OR user_name LIKE ?)';
            $q = '%' . $_GET['q'] . '%';
            $params[] = $q;
            $params[] = $q;
            $params[] = $q;
        }

        $pdo = Database::connection();
        $cStmt = $pdo->prepare('SELECT COUNT(*) FROM audit_logs WHERE ' . implode(' AND ', $where));
        $cStmt->execute($params);
        $total = (int)$cStmt->fetchColumn();

        $stmt = $pdo->prepare('SELECT * FROM audit_logs WHERE ' . implode(' AND ', $where) . " ORDER BY created_at DESC LIMIT {$limit} OFFSET {$offset}");
        $stmt->execute($params);
        Response::json(['items' => $stmt->fetchAll(), 'total' => $total, 'page' => $page, 'limit' => $limit]);
    }

    public static function updateSettings(): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'settings');
        $b = Response::body();
        $pdo = Database::connection();
        $stmt = $pdo->prepare('INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)');
        foreach ($b as $k => $v) {
            $stmt->execute([(string)$k, (string)$v]);
        }
        Response::json(['ok' => true]);
    }

    public static function testEmail(): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'settings');
        $b = Response::body();
        $to = (string)($b['to'] ?? $user['email']);
        $res = MailService::send($to, 'Prueba de correo · Punto Creativo Flow', '<p>El servicio de correo SMTP está configurado correctamente.</p>');
        Response::json($res, $res['sent'] ? 200 : 400);
    }
}

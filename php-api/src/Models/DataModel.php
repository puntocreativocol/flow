<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Database;
use PDO;

class DataModel
{
    public static function bootstrap(array $user): array
    {
        $pdo = Database::connection();

        $spacesRows = $pdo->query('SELECT * FROM spaces ORDER BY id ASC')->fetchAll();
        $smRows = $pdo->query('SELECT space_id, user_id FROM space_members')->fetchAll();
        $smMap = [];
        foreach ($smRows as $sm) {
            $smMap[(int)$sm['space_id']][] = (int)$sm['user_id'];
        }

        $spaces = [];
        foreach ($spacesRows as $s) {
            $sid = (int)$s['id'];
            $members = $smMap[$sid] ?? [];
            if (empty($user['is_admin']) && !in_array($user['id'], $members, true)) {
                continue;
            }
            $spaces[] = [
                'id' => $sid,
                'name' => $s['name'],
                'color' => $s['color'],
                'statuses' => json_decode($s['statuses_json'] ?? '[]', true) ?: ['Por hacer', 'En curso', 'En revisión', 'Completado'],
                'priorities' => json_decode($s['priorities_json'] ?? '[]', true) ?: ['Alta', 'Media', 'Baja'],
                'categories' => json_decode($s['categories_json'] ?? '[]', true) ?: ['Diseño', 'Contenido', 'Web', 'Estrategia', 'Video'],
                'labels' => json_decode($s['labels_json'] ?? '[]', true) ?: [],
                'member_ids' => $members,
            ];
        }

        $allowedIds = array_map(fn($s) => $s['id'], $spaces);
        $inClause = count($allowedIds) ? implode(',', array_fill(0, count($allowedIds), '?')) : '0';

        $stmt = $pdo->prepare("SELECT * FROM projects WHERE space_id IN ({$inClause}) ORDER BY id DESC");
        $stmt->execute($allowedIds);
        $projects = $stmt->fetchAll();

        $stmt = $pdo->prepare("SELECT * FROM tasks WHERE space_id IN ({$inClause}) ORDER BY id DESC");
        $stmt->execute($allowedIds);
        $tasks = array_map(function ($t) {
            $t['id'] = (int)$t['id'];
            $t['space_id'] = (int)$t['space_id'];
            $t['project_id'] = $t['project_id'] ? (int)$t['project_id'] : null;
            $t['parent_task_id'] = $t['parent_task_id'] ? (int)$t['parent_task_id'] : null;
            $t['status_index'] = (int)$t['status_index'];
            $t['assignee_id'] = $t['assignee_id'] ? (int)$t['assignee_id'] : null;
            $t['team_id'] = $t['team_id'] ? (int)$t['team_id'] : null;
            $t['poster_id'] = (int)$t['poster_id'];
            $t['labels'] = json_decode($t['labels_json'] ?? '[]', true) ?: [];
            $t['due_date'] = $t['due_date'] ? substr((string)$t['due_date'], 0, 10) : '';
            return $t;
        }, $stmt->fetchAll());

        $stmt = $pdo->prepare(
            "SELECT c.*, CONCAT(u.first_name, ' ', u.last_name) AS author_name, u.avatar_color
             FROM task_comments c
             LEFT JOIN users u ON u.id = c.user_id
             JOIN tasks t ON t.id = c.task_id
             WHERE t.space_id IN ({$inClause})
             ORDER BY c.created_at ASC"
        );
        $stmt->execute($allowedIds);
        $comments = $stmt->fetchAll();

        $stmt = $pdo->prepare(
            "SELECT a.id, a.task_id, a.user_id, a.original_name, a.mime_type, a.size_bytes, a.created_at
             FROM task_attachments a
             JOIN tasks t ON t.id = a.task_id
             WHERE t.space_id IN ({$inClause})
             ORDER BY a.created_at DESC"
        );
        $stmt->execute($allowedIds);
        $attachments = $stmt->fetchAll();

        $users = $pdo->query(
            'SELECT u.id, u.first_name, u.last_name, u.email, u.alias, u.avatar_color, u.role_id, u.is_active,
                    r.name AS role_name
             FROM users u
             JOIN roles r ON r.id = u.role_id
             WHERE u.is_active = 1
             ORDER BY u.id ASC'
        )->fetchAll();

        $teamsRows = $pdo->query('SELECT * FROM teams ORDER BY id ASC')->fetchAll();
        $tmRows = $pdo->query('SELECT team_id, user_id FROM team_members')->fetchAll();
        $tmMap = [];
        foreach ($tmRows as $tm) {
            $tmMap[(int)$tm['team_id']][] = (int)$tm['user_id'];
        }
        $teams = array_map(fn($t) => [
            ...$t,
            'id' => (int)$t['id'],
            'member_ids' => $tmMap[(int)$t['id']] ?? [],
        ], $teamsRows);

        $roles = array_map(fn($r) => [
            ...$r,
            'id' => (int)$r['id'],
            'is_admin' => (bool)$r['is_admin'],
            'permissions' => json_decode($r['permissions_json'] ?? '[]', true) ?: [],
        ], $pdo->query('SELECT * FROM roles ORDER BY id ASC')->fetchAll());

        $templates = array_map(fn($tpl) => [
            ...$tpl,
            'id' => (int)$tpl['id'],
            'subtasks' => json_decode($tpl['subtasks_json'] ?? '[]', true) ?: [],
        ], $pdo->query('SELECT * FROM templates ORDER BY id DESC')->fetchAll());

        $stmt = $pdo->prepare("SELECT * FROM automations WHERE space_id IN ({$inClause}) ORDER BY id DESC");
        $stmt->execute($allowedIds);
        $automations = array_map(fn($a) => [
            ...$a,
            'id' => (int)$a['id'],
            'space_id' => (int)$a['space_id'],
            'is_enabled' => (bool)$a['is_enabled'],
        ], $stmt->fetchAll());

        $stmt = $pdo->prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50');
        $stmt->execute([$user['id']]);
        $notifications = array_map(fn($n) => [
            ...$n,
            'id' => (int)$n['id'],
            'is_read' => (bool)$n['is_read'],
        ], $stmt->fetchAll());

        $settingsRows = $pdo->query('SELECT setting_key, setting_value FROM app_settings')->fetchAll(PDO::FETCH_KEY_PAIR);

        return [
            'spaces' => $spaces,
            'projects' => $projects,
            'tasks' => $tasks,
            'comments' => $comments,
            'attachments' => $attachments,
            'users' => $users,
            'teams' => $teams,
            'roles' => $roles,
            'templates' => $templates,
            'automations' => $automations,
            'notifications' => $notifications,
            'settings' => $settingsRows ?: new \stdClass(),
        ];
    }
}

<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\Env;
use App\Core\Response;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\MailService;

class TaskController
{
    public static function create(): never
    {
        $user = AuthService::requireAuth();
        $body = Response::body();
        $isChild = !empty($body['parent_task_id']);
        AuthService::requirePerm($user, $isChild ? 'addChild' : 'create');

        $spaceId = (int)($body['space_id'] ?? 0);
        if (!AuthService::userInSpace($user, $spaceId)) {
            Response::json(['error' => 'Sin acceso al espacio'], 403);
        }
        $title = trim((string)($body['title'] ?? ''));
        if ($title === '') {
            Response::json(['error' => 'El título es obligatorio'], 400);
        }

        $assigneeId = !empty($body['assignee_id']) ? (int)$body['assignee_id'] : null;
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO tasks (space_id, project_id, parent_task_id, title, description, status_index, priority, category, labels_json, due_date, due_time, assignee_id, team_id, poster_id, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $spaceId,
            !empty($body['project_id']) ? (int)$body['project_id'] : null,
            !empty($body['parent_task_id']) ? (int)$body['parent_task_id'] : null,
            $title,
            $body['description'] ?? '',
            (int)($body['status_index'] ?? 0),
            $body['priority'] ?? 'Media',
            $body['category'] ?? 'Diseño',
            json_encode($body['labels'] ?? [], JSON_UNESCAPED_UNICODE),
            !empty($body['due_date']) ? $body['due_date'] : null,
            $body['due_time'] ?? '17:00',
            $assigneeId,
            !empty($body['team_id']) ? (int)$body['team_id'] : null,
            (int)($body['poster_id'] ?? 0),
            $user['id'],
        ]);
        $id = (int)$pdo->lastInsertId();

        if ($assigneeId && $assigneeId !== $user['id']) {
            AuditService::notify($assigneeId, 'Nueva tarea asignada', $title, "#space/{$spaceId}");
        }
        AuditService::log($user, $isChild ? 'Creó subtarea' : 'Creó tarea', $title, $spaceId);
        Response::json(['id' => $id]);
    }

    public static function update(int $taskId): never
    {
        $user = AuthService::requireAuth();
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM tasks WHERE id = ?');
        $stmt->execute([$taskId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::json(['error' => 'Tarea no encontrada'], 404);
        }
        $spaceId = (int)$existing['space_id'];
        if (!AuthService::userInSpace($user, $spaceId)) {
            Response::json(['error' => 'Sin acceso a este espacio'], 403);
        }

        $body = Response::body();
        $newStatus = isset($body['status_index']) ? (int)$body['status_index'] : (int)$existing['status_index'];
        $newPriority = $body['priority'] ?? $existing['priority'];

        if ($newStatus !== (int)$existing['status_index']) {
            $sStmt = $pdo->prepare('SELECT statuses_json FROM spaces WHERE id = ?');
            $sStmt->execute([$spaceId]);
            $statuses = json_decode((string)($sStmt->fetchColumn() ?: '[]'), true) ?: [];
            $statusName = $statuses[$newStatus] ?? null;
            if ($statusName) {
                $rStmt = $pdo->prepare('SELECT target_priority FROM automations WHERE space_id = ? AND trigger_status = ? AND is_enabled = 1 LIMIT 1');
                $rStmt->execute([$spaceId, $statusName]);
                $rule = $rStmt->fetch();
                if ($rule) {
                    $newPriority = $rule['target_priority'];
                }
            }
        }

        $newAssignee = array_key_exists('assignee_id', $body)
            ? (!empty($body['assignee_id']) ? (int)$body['assignee_id'] : null)
            : ($existing['assignee_id'] ? (int)$existing['assignee_id'] : null);

        $title = $body['title'] ?? $existing['title'];
        $upd = $pdo->prepare(
            'UPDATE tasks SET project_id = ?, title = ?, description = ?, status_index = ?, priority = ?,
             category = ?, labels_json = ?, due_date = ?, due_time = ?, assignee_id = ?, team_id = ?, poster_id = ?
             WHERE id = ?'
        );
        $upd->execute([
            array_key_exists('project_id', $body) ? (!empty($body['project_id']) ? (int)$body['project_id'] : null) : $existing['project_id'],
            $title,
            $body['description'] ?? $existing['description'],
            $newStatus,
            $newPriority,
            $body['category'] ?? $existing['category'],
            isset($body['labels']) ? json_encode($body['labels'], JSON_UNESCAPED_UNICODE) : $existing['labels_json'],
            array_key_exists('due_date', $body) ? (!empty($body['due_date']) ? $body['due_date'] : null) : $existing['due_date'],
            $body['due_time'] ?? $existing['due_time'],
            $newAssignee,
            array_key_exists('team_id', $body) ? (!empty($body['team_id']) ? (int)$body['team_id'] : null) : $existing['team_id'],
            isset($body['poster_id']) ? (int)$body['poster_id'] : (int)$existing['poster_id'],
            $taskId,
        ]);

        if ($newAssignee && $newAssignee !== (int)$existing['assignee_id'] && $newAssignee !== $user['id']) {
            AuditService::notify($newAssignee, 'Te asignaron una tarea', $title, "#space/{$spaceId}");
            $uStmt = $pdo->prepare('SELECT email, first_name FROM users WHERE id = ?');
            $uStmt->execute([$newAssignee]);
            $u = $uStmt->fetch();
            if ($u && !empty($u['email'])) {
                MailService::send(
                    $u['email'],
                    "Nueva tarea asignada: {$title}",
                    "<p>Hola {$u['first_name']},</p><p>Se te ha asignado la tarea <strong>{$title}</strong> en Punto Creativo Flow.</p>"
                );
            }
        }

        AuditService::log($user, 'Actualizó tarea', $title, $spaceId);
        Response::json(['ok' => true, 'priority' => $newPriority]);
    }

    public static function delete(int $taskId): never
    {
        $user = AuthService::requireAuth();
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT space_id, parent_task_id, title FROM tasks WHERE id = ?');
        $stmt->execute([$taskId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::json(['error' => 'Tarea no encontrada'], 404);
        }
        AuthService::requirePerm($user, !empty($row['parent_task_id']) ? 'deleteChild' : 'remove');
        $pdo->prepare('DELETE FROM tasks WHERE id = ?')->execute([$taskId]);
        AuditService::log($user, 'Eliminó tarea', $row['title'], (int)$row['space_id']);
        Response::json(['ok' => true]);
    }

    public static function addComment(int $taskId): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'comment');
        $body = Response::body();
        $text = trim((string)($body['body'] ?? ''));
        if ($text === '') {
            Response::json(['error' => 'Escribe un comentario'], 400);
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare('INSERT INTO task_comments (task_id, user_id, parent_comment_id, body) VALUES (?, ?, ?, ?)');
        $stmt->execute([$taskId, $user['id'], !empty($body['parent_comment_id']) ? (int)$body['parent_comment_id'] : null, $text]);
        AuditService::log($user, 'Comentó en tarea', mb_substr($text, 0, 80));
        Response::json(['id' => (int)$pdo->lastInsertId()]);
    }

    public static function uploadAttachment(int $taskId): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'files');
        if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
            Response::json(['error' => 'No se recibió archivo válido'], 400);
        }
        $file = $_FILES['file'];
        if ($file['size'] > 25 * 1024 * 1024) {
            Response::json(['error' => 'El archivo supera el límite de 25 MB'], 400);
        }
        $uploadDir = dirname(__DIR__, 3) . '/' . ltrim(Env::get('UPLOAD_DIR', 'storage/uploads'), '/');
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0755, true);
        }
        $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
        $storedName = bin2hex(random_bytes(16)) . ($ext ? '.' . preg_replace('/[^a-zA-Z0-9]/', '', $ext) : '');
        move_uploaded_file($file['tmp_name'], $uploadDir . '/' . $storedName);

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO task_attachments (task_id, user_id, original_name, stored_name, mime_type, size_bytes) VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$taskId, $user['id'], $file['name'], $storedName, $file['type'] ?: 'application/octet-stream', (int)$file['size']]);
        AuditService::log($user, 'Subió archivo', $file['name']);
        Response::json(['id' => (int)$pdo->lastInsertId(), 'original_name' => $file['name']]);
    }

    public static function downloadAttachment(int $attachId): never
    {
        $user = AuthService::requireAuth();
        if (!AuthService::hasPermission($user, 'download') && !AuthService::hasPermission($user, 'preview')) {
            Response::json(['error' => 'Sin permiso para descargar archivos'], 403);
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM task_attachments WHERE id = ?');
        $stmt->execute([$attachId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::json(['error' => 'Archivo no encontrado'], 404);
        }
        $uploadDir = dirname(__DIR__, 3) . '/' . ltrim(Env::get('UPLOAD_DIR', 'storage/uploads'), '/');
        $path = $uploadDir . '/' . $row['stored_name'];
        if (!is_file($path)) {
            Response::json(['error' => 'Archivo físico no encontrado'], 404);
        }
        header('Content-Type: ' . ($row['mime_type'] ?: 'application/octet-stream'));
        header('Content-Disposition: attachment; filename="' . basename($row['original_name']) . '"');
        header('Content-Length: ' . filesize($path));
        readfile($path);
        exit;
    }

    public static function deleteAttachment(int $attachId): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'deleteFile');
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM task_attachments WHERE id = ?');
        $stmt->execute([$attachId]);
        $row = $stmt->fetch();
        if ($row) {
            $uploadDir = dirname(__DIR__, 3) . '/' . ltrim(Env::get('UPLOAD_DIR', 'storage/uploads'), '/');
            $path = $uploadDir . '/' . $row['stored_name'];
            if (is_file($path)) {
                unlink($path);
            }
            $pdo->prepare('DELETE FROM task_attachments WHERE id = ?')->execute([$attachId]);
            AuditService::log($user, 'Eliminó archivo', $row['original_name']);
        }
        Response::json(['ok' => true]);
    }
}

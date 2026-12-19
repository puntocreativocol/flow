<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\Response;
use App\Services\AuditService;
use App\Services\AuthService;

class SpaceController
{
    public static function create(): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'newSpace');
        $body = Response::body();
        $name = trim((string)($body['name'] ?? ''));
        if ($name === '') {
            Response::json(['error' => 'El nombre es obligatorio'], 400);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO spaces (name, color, statuses_json, priorities_json, categories_json, labels_json, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $name,
            $body['color'] ?? '#ff632f',
            json_encode($body['statuses'] ?? ['Por hacer', 'En curso', 'En revisión', 'Completado'], JSON_UNESCAPED_UNICODE),
            json_encode($body['priorities'] ?? ['Alta', 'Media', 'Baja'], JSON_UNESCAPED_UNICODE),
            json_encode($body['categories'] ?? ['Diseño', 'Contenido', 'Web', 'Estrategia', 'Video'], JSON_UNESCAPED_UNICODE),
            json_encode($body['labels'] ?? ['Urgente', 'Cliente VIP'], JSON_UNESCAPED_UNICODE),
            $user['id'],
        ]);
        $spaceId = (int)$pdo->lastInsertId();

        $members = is_array($body['member_ids'] ?? null) ? $body['member_ids'] : [$user['id']];
        if (!in_array($user['id'], $members, true)) {
            $members[] = $user['id'];
        }
        $ins = $pdo->prepare('INSERT IGNORE INTO space_members (space_id, user_id) VALUES (?, ?)');
        foreach ($members as $uid) {
            $ins->execute([$spaceId, (int)$uid]);
        }

        AuditService::log($user, 'Creó espacio', $name, $spaceId);
        Response::json(['id' => $spaceId]);
    }

    public static function update(int $spaceId): never
    {
        $user = AuthService::requireAuth();
        $canEdit = false;
        foreach (['spaces', 'columns', 'priorities', 'categories', 'labels', 'roster'] as $p) {
            if (AuthService::hasPermission($user, $p)) {
                $canEdit = true;
                break;
            }
        }
        if (!$canEdit || !AuthService::userInSpace($user, $spaceId)) {
            Response::json(['error' => 'Sin permiso para editar este espacio'], 403);
        }

        $body = Response::body();
        $name = trim((string)($body['name'] ?? ''));
        if ($name === '') {
            Response::json(['error' => 'Nombre requerido'], 400);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'UPDATE spaces SET name = ?, color = ?, statuses_json = ?, priorities_json = ?, categories_json = ?, labels_json = ? WHERE id = ?'
        );
        $stmt->execute([
            $name,
            $body['color'] ?? '#ff632f',
            json_encode($body['statuses'] ?? ['Por hacer', 'En curso', 'En revisión', 'Completado'], JSON_UNESCAPED_UNICODE),
            json_encode($body['priorities'] ?? ['Alta', 'Media', 'Baja'], JSON_UNESCAPED_UNICODE),
            json_encode($body['categories'] ?? ['Diseño', 'Contenido'], JSON_UNESCAPED_UNICODE),
            json_encode($body['labels'] ?? [], JSON_UNESCAPED_UNICODE),
            $spaceId,
        ]);

        if (AuthService::hasPermission($user, 'roster') && is_array($body['member_ids'] ?? null)) {
            $pdo->prepare('DELETE FROM space_members WHERE space_id = ?')->execute([$spaceId]);
            $ins = $pdo->prepare('INSERT IGNORE INTO space_members (space_id, user_id) VALUES (?, ?)');
            foreach ($body['member_ids'] as $uid) {
                $ins->execute([$spaceId, (int)$uid]);
            }
        }

        AuditService::log($user, 'Actualizó espacio', $name, $spaceId);
        Response::json(['ok' => true]);
    }

    public static function delete(int $spaceId): never
    {
        $user = AuthService::requireAuth();
        AuthService::requirePerm($user, 'dropSpace');
        Database::connection()->prepare('DELETE FROM spaces WHERE id = ?')->execute([$spaceId]);
        AuditService::log($user, 'Eliminó espacio', "#{$spaceId}");
        Response::json(['ok' => true]);
    }
}

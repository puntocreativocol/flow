<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;

class AuditService
{
    public static function log(array $user, string $action, string $detail = '', ?int $spaceId = null): void
    {
        $pdo = Database::connection();
        $name = trim(($user['first_name'] ?? '') . ' ' . ($user['last_name'] ?? ''));
        $stmt = $pdo->prepare(
            'INSERT INTO audit_logs (user_id, user_name, space_id, action, detail) VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([$user['id'], $name, $spaceId, $action, mb_substr($detail, 0, 250)]);
    }

    public static function notify(int $userId, string $title, string $body = '', string $linkHash = ''): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO notifications (user_id, title, body, link_hash) VALUES (?, ?, ?, ?)'
        );
        $stmt->execute([$userId, mb_substr($title, 0, 160), mb_substr($body, 0, 250), $linkHash]);
    }
}

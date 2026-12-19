<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\Response;

class AuthService
{
    public static function startSession(): void
    {
        if (session_status() === PHP_SESSION_NONE) {
            $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
            session_set_cookie_params([
                'lifetime' => 60 * 60 * 24 * 7,
                'path' => '/',
                'secure' => $secure,
                'httponly' => true,
                'samesite' => 'Lax',
            ]);
            session_start();
        }
    }

    public static function currentUser(): ?array
    {
        self::startSession();
        $userId = $_SESSION['user_id'] ?? null;
        if (!$userId) {
            return null;
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT u.id, u.first_name, u.last_name, u.email, u.alias, u.avatar_color,
                    u.role_id, u.view_preference, u.theme_preference, u.is_active,
                    r.name AS role_name, r.is_admin, r.permissions_json
             FROM users u
             JOIN roles r ON r.id = u.role_id
             WHERE u.id = ? AND u.is_active = 1'
        );
        $stmt->execute([(int)$userId]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        return [
            'id' => (int)$row['id'],
            'first_name' => $row['first_name'],
            'last_name' => $row['last_name'],
            'email' => $row['email'],
            'alias' => $row['alias'] ?? '',
            'avatar_color' => $row['avatar_color'] ?? '#ffceac',
            'role_id' => (int)$row['role_id'],
            'role_name' => $row['role_name'],
            'is_admin' => (bool)$row['is_admin'],
            'permissions' => json_decode($row['permissions_json'] ?? '[]', true) ?: [],
            'view_preference' => $row['view_preference'] ?: 'board',
            'theme_preference' => $row['theme_preference'] ?: 'light',
        ];
    }

    public static function requireAuth(): array
    {
        $user = self::currentUser();
        if (!$user) {
            Response::json(['error' => 'Sesión no iniciada o expirada'], 401);
        }
        return $user;
    }

    public static function hasPermission(array $user, string $perm): bool
    {
        return !empty($user['is_admin']) || in_array($perm, $user['permissions'] ?? [], true);
    }

    public static function requirePerm(array $user, string $perm): void
    {
        if (!self::hasPermission($user, $perm)) {
            Response::json(['error' => 'No tienes permiso para realizar esta acción'], 403);
        }
    }

    public static function userInSpace(array $user, int $spaceId): bool
    {
        if (!empty($user['is_admin'])) {
            return true;
        }
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT 1 FROM space_members WHERE space_id = ? AND user_id = ?');
        $stmt->execute([$spaceId, $user['id']]);
        return (bool)$stmt->fetch();
    }
}

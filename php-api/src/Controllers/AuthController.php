<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\Response;
use App\Services\AuditService;
use App\Services\AuthService;

class AuthController
{
    public static function login(): never
    {
        AuthService::startSession();
        $body = Response::body();
        $email = mb_strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');

        if ($email === '' || $password === '') {
            Response::json(['error' => 'Ingresa tu correo y contraseña'], 400);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id, password_hash, is_active FROM users WHERE LOWER(email) = ?');
        $stmt->execute([$email]);
        $row = $stmt->fetch();

        if (!$row || empty($row['is_active']) || !password_verify($password, $row['password_hash'])) {
            Response::json(['error' => 'Correo o contraseña incorrectos'], 401);
        }

        $_SESSION['user_id'] = (int)$row['id'];
        $user = AuthService::currentUser();
        if ($user) {
            AuditService::log($user, 'Inició sesión', $user['email']);
        }
        Response::json(['user' => $user]);
    }

    public static function logout(): never
    {
        $user = AuthService::requireAuth();
        AuditService::log($user, 'Cerró sesión', $user['email']);
        session_destroy();
        Response::json(['ok' => true]);
    }

    public static function me(): never
    {
        $user = AuthService::requireAuth();
        Response::json(['user' => $user]);
    }

    public static function preferences(): never
    {
        $user = AuthService::requireAuth();
        $body = Response::body();
        $view = in_array($body['view_preference'] ?? '', ['board', 'list', 'table', 'grid'], true)
            ? $body['view_preference']
            : $user['view_preference'];
        $theme = in_array($body['theme_preference'] ?? '', ['light', 'dark'], true)
            ? $body['theme_preference']
            : $user['theme_preference'];

        $pdo = Database::connection();
        $stmt = $pdo->prepare('UPDATE users SET view_preference = ?, theme_preference = ? WHERE id = ?');
        $stmt->execute([$view, $theme, $user['id']]);
        Response::json(['user' => AuthService::currentUser()]);
    }
}

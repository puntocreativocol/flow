<?php
declare(strict_types=1);

use App\Controllers\AdminController;
use App\Controllers\AuthController;
use App\Controllers\SpaceController;
use App\Controllers\TaskController;
use App\Core\Database;
use App\Core\Env;
use App\Core\Response;

spl_autoload_register(function (string $class): void {
    $prefix = 'App\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $rel = str_replace('\\', '/', substr($class, strlen($prefix)));
    $file = __DIR__ . '/src/' . $rel . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

// Carga .env desde la raíz del hosting o dentro de /api
Env::load(dirname(__DIR__) . '/.env');
Env::load(__DIR__ . '/.env');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = preg_replace('#^/api#', '', $uriPath);
$path = '/' . trim((string)$path, '/');

try {
    if ($method === 'GET' && $path === '/health') {
        Database::connection()->query('SELECT 1');
        Response::json(['ok' => true, 'engine' => 'php', 'db' => true]);
    }
    if ($method === 'POST' && $path === '/auth/login') AuthController::login();
    if ($method === 'POST' && $path === '/auth/logout') AuthController::logout();
    if ($method === 'GET' && $path === '/auth/me') AuthController::me();
    if ($method === 'PATCH' && $path === '/auth/preferences') AuthController::preferences();
    if ($method === 'GET' && $path === '/bootstrap') AdminController::bootstrap();

    if ($method === 'POST' && $path === '/spaces') SpaceController::create();
    if ($method === 'PUT' && preg_match('#^/spaces/(\d+)$#', $path, $m)) SpaceController::update((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/spaces/(\d+)$#', $path, $m)) SpaceController::delete((int)$m[1]);

    if ($method === 'POST' && $path === '/projects') AdminController::createProject();
    if ($method === 'PUT' && preg_match('#^/projects/(\d+)$#', $path, $m)) AdminController::updateProject((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/projects/(\d+)$#', $path, $m)) AdminController::deleteProject((int)$m[1]);

    if ($method === 'POST' && $path === '/tasks') TaskController::create();
    if ($method === 'PUT' && preg_match('#^/tasks/(\d+)$#', $path, $m)) TaskController::update((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/tasks/(\d+)$#', $path, $m)) TaskController::delete((int)$m[1]);
    if ($method === 'POST' && preg_match('#^/tasks/(\d+)/comments$#', $path, $m)) TaskController::addComment((int)$m[1]);
    if ($method === 'POST' && preg_match('#^/tasks/(\d+)/attachments$#', $path, $m)) TaskController::uploadAttachment((int)$m[1]);
    if ($method === 'GET' && preg_match('#^/attachments/(\d+)/download$#', $path, $m)) TaskController::downloadAttachment((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/attachments/(\d+)$#', $path, $m)) TaskController::deleteAttachment((int)$m[1]);

    if ($method === 'POST' && $path === '/templates') AdminController::createTemplate();
    if ($method === 'DELETE' && preg_match('#^/templates/(\d+)$#', $path, $m)) AdminController::deleteTemplate((int)$m[1]);

    if ($method === 'POST' && $path === '/automations') AdminController::createAutomation();
    if ($method === 'PUT' && preg_match('#^/automations/(\d+)$#', $path, $m)) AdminController::toggleAutomation((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/automations/(\d+)$#', $path, $m)) AdminController::deleteAutomation((int)$m[1]);

    if ($method === 'POST' && $path === '/teams') AdminController::createTeam();
    if ($method === 'PUT' && preg_match('#^/teams/(\d+)$#', $path, $m)) AdminController::updateTeam((int)$m[1]);

    if ($method === 'POST' && $path === '/users') AdminController::createUser();
    if ($method === 'PUT' && preg_match('#^/users/(\d+)$#', $path, $m)) AdminController::updateUser((int)$m[1]);
    if ($method === 'DELETE' && preg_match('#^/users/(\d+)$#', $path, $m)) AdminController::deleteUser((int)$m[1]);

    if ($method === 'POST' && $path === '/roles') AdminController::createRole();
    if ($method === 'PUT' && preg_match('#^/roles/(\d+)$#', $path, $m)) AdminController::updateRole((int)$m[1]);

    if ($method === 'POST' && $path === '/notifications/read-all') AdminController::readAllNotifications();
    if ($method === 'GET' && $path === '/audit') AdminController::audit();
    if ($method === 'PUT' && $path === '/settings') AdminController::updateSettings();
    if ($method === 'POST' && $path === '/settings/test-email') AdminController::testEmail();

    Response::json(['error' => 'Ruta no encontrada'], 404);
} catch (Throwable $e) {
    Response::json(['error' => 'Error interno del servidor'], 500);
}

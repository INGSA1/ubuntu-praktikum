<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

function start_app_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || ((int)($_SERVER['SERVER_PORT'] ?? 80) === 443);

    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax',
        'cookie_secure'   => $isHttps,
        'cookie_lifetime' => 2592000,
        'use_strict_mode' => 1,
    ]);
}

function session_owner_hash(): string
{
    start_app_session();
    if (empty($_SESSION['owner_token'])) {
        $_SESSION['owner_token'] = bin2hex(random_bytes(32));
    }
    return hash('sha256', (string)$_SESSION['owner_token']);
}

function current_user(): ?array
{
    static $cached = false;
    if ($cached !== false) {
        return $cached;
    }
    start_app_session();
    $uid = (int)($_SESSION['uid'] ?? 0);
    if ($uid <= 0) {
        $cached = null;
        return null;
    }
    $stmt = db()->prepare('SELECT id, email, name, role, created_at FROM users WHERE id = ? AND is_active = 1 LIMIT 1');
    $stmt->execute([$uid]);
    $user = $stmt->fetch();
    if (!$user) {
        unset($_SESSION['uid'], $_SESSION['role'], $_SESSION['name']);
        $cached = null;
        return null;
    }
    $_SESSION['role'] = $user['role'];
    $_SESSION['name'] = $user['name'];
    $cached = $user;
    return $cached;
}

function require_login(): array
{
    $user = current_user();
    if (!$user) {
        header('Location: /login.php');
        exit;
    }
    return $user;
}

function require_role(string $role = 'admin'): array
{
    $user = current_user();
    if (!$user) {
        header('Location: /login.php');
        exit;
    }
    if (($user['role'] ?? '') !== $role) {
        http_response_code(403);
        $pageTitle = 'Доступ запрещён — CityDriveTech';
        require __DIR__ . '/views/header.php';
        echo '<section class="container state-card"><h1>403 — Доступ запрещён</h1>'
           . '<p>У вашей учётной записи недостаточно прав для просмотра этого раздела.</p>'
           . '<a class="btn btn-primary" href="/">На главную</a></section>';
        require __DIR__ . '/views/footer.php';
        exit;
    }
    return $user;
}

/**
 * Журнал попыток входа (Блок 7). Пароль в лог никогда не записывается.
 */
function log_auth_event(string $email, string $status): void
{
    $logDir = dirname(__DIR__) . '/logs';
    if (!is_dir($logDir)) {
        @mkdir($logDir, 0755, true);
    }
    $logFile = $logDir . '/auth.log';
    $ip = preg_replace('/[^0-9a-fA-F:., ]/', '', (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
    $safeEmail = preg_replace('/[\r\n\t]+/', ' ', mb_substr(trim($email), 0, 190));
    $safeStatus = preg_replace('/[^a-zA-Z0-9_-]/', '', $status);
    $line = sprintf("[%s] IP=%s email=%s status=%s\n", date('Y-m-d H:i:s'), $ip, $safeEmail, $safeStatus);
    @file_put_contents($logFile, $line, FILE_APPEND | LOCK_EX);
}

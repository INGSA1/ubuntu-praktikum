<?php
declare(strict_types=1);

date_default_timezone_set('Europe/Moscow');

/**
 * Единая точка чтения переменных окружения из ../.env (вне веб-корня public/).
 */
function env_value(string $key, ?string $default = null): ?string
{
    static $vars = null;
    if ($vars === null) {
        $vars = [];
        $envPath = dirname(__DIR__) . '/.env';
        if (is_readable($envPath)) {
            $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            if ($lines !== false) {
                foreach ($lines as $line) {
                    $trimmed = trim($line);
                    if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                        continue;
                    }
                    [$k, $v] = array_pad(explode('=', $trimmed, 2), 2, '');
                    $vars[trim($k)] = trim($v);
                }
            }
        }
    }
    return array_key_exists($key, $vars) ? $vars[$key] : $default;
}

function app_debug(): bool
{
    return env_value('APP_DEBUG', '0') === '1';
}

function is_json_request(): bool
{
    $script = basename($_SERVER['SCRIPT_NAME'] ?? '');
    if ($script === 'api.php') {
        return true;
    }
    $accept = $_SERVER['HTTP_ACCEPT'] ?? '';
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    return str_contains($contentType, 'application/json') || str_contains($accept, 'application/json');
}

/**
 * Единая точка подключения к MariaDB через PDO с подготовленными запросами.
 */
function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $host = env_value('DB_HOST', 'localhost');
        $name = env_value('DB_NAME', 'team01_db');
        $user = env_value('DB_USER', 'team01_user');
        $pass = env_value('DB_PASS', '');

        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $host, $name);
        try {
            $pdo = new PDO($dsn, $user, $pass, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
        } catch (PDOException $e) {
            error_log('[DB] ' . $e->getMessage());
            http_response_code(503);
            if (is_json_request()) {
                header('Content-Type: application/json; charset=utf-8');
                echo json_encode(['error' => 'Сервис временно недоступен: нет связи с базой данных.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $fallback = dirname(__DIR__) . '/public/50x.html';
            if (is_readable($fallback)) {
                header('Content-Type: text/html; charset=utf-8');
                readfile($fallback);
            } else {
                echo 'Сайт временно недоступен: нет связи с базой данных.';
            }
            exit;
        }
    }
    return $pdo;
}

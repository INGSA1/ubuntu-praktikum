<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/functions.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && csrf_verify()) {
    start_app_session();
    $email = (string)(current_user()['email'] ?? '');
    if ($email !== '') {
        log_auth_event($email, 'logout');
    }
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            (bool)$params['secure'],
            (bool)$params['httponly']
        );
    }
    session_destroy();
}

header('Location: /');
exit;

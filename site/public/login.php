<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/functions.php';

if ($u = current_user()) {
    header('Location: ' . ($u['role'] === 'admin' ? '/admin/index.php' : '/bookings.php'));
    exit;
}

$error = '';
$email = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = trim((string)($_POST['email'] ?? ''));
    $pass = (string)($_POST['password'] ?? '');

    if (!csrf_verify()) {
        $error = 'Сессия формы устарела. Обновите страницу.';
    } elseif ($email === '' || $pass === '') {
        $error = 'Неверный e-mail или пароль';
    } else {
        $stmt = db()->prepare('SELECT id, email, name, password_hash, role FROM users WHERE email = ? AND is_active = 1 LIMIT 1');
        $stmt->execute([mb_strtolower($email)]);
        $user = $stmt->fetch();

        if ($user && password_verify($pass, (string)$user['password_hash'])) {
            session_regenerate_id(true);
            $_SESSION['uid'] = (int)$user['id'];
            $_SESSION['role'] = $user['role'];
            $_SESSION['name'] = $user['name'];
            log_auth_event($email, 'login_ok');
            set_flash('success', 'Добро пожаловать, ' . $user['name'] . '!');
            if ($saved = pending_booking()) {
                header('Location: /car.php?id=' . (int)$saved['id'] . '&resume=1#booking', true, 303);
                exit;
            }
            header('Location: ' . ($user['role'] === 'admin' ? '/admin/index.php' : '/bookings.php'));
            exit;
        }

        log_auth_event($email, 'login_fail');
        $error = 'Неверный e-mail или пароль';
    }
}

$pageTitle = 'Вход — CityDriveTech';
require __DIR__ . '/../app/views/header.php';
?>

<div class="container">
    <div class="form-card">
        <h1>Вход в аккаунт</h1>
        <p class="lead"><?= pending_booking() ? 'Войдите или зарегистрируйтесь. Автомобиль, пункт выдачи и даты сохранены на 30 минут. После входа подтвердите бронь.' : 'Войдите, чтобы управлять своими бронированиями.' ?></p>

        <?php if ($error !== ''): ?>
            <div class="alert alert-error" role="alert"><?= e($error) ?></div>
        <?php endif; ?>

        <form method="post" action="/login.php" novalidate>
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">

            <div class="field">
                <label for="loginEmail">E-mail</label>
                <input type="email" id="loginEmail" name="email" value="<?= e($email) ?>" required autocomplete="email">
            </div>

            <div class="field">
                <label for="loginPass">Пароль</label>
                <input type="password" id="loginPass" name="password" required autocomplete="current-password">
            </div>

            <button type="submit" class="btn btn-primary btn-block">Войти</button>
        </form>

        <p class="form-footer-link">Нет аккаунта? <a href="/register.php">Зарегистрироваться</a></p>
    </div>
</div>

<?php require __DIR__ . '/../app/views/footer.php'; ?>

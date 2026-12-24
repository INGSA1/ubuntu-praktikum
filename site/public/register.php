<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/functions.php';

if (current_user()) {
    header('Location: /bookings.php');
    exit;
}

$errors = [];
$email = '';
$name = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = trim((string)($_POST['email'] ?? ''));
    $name = trim((string)($_POST['name'] ?? ''));
    $pass = (string)($_POST['password'] ?? '');
    $confirm = (string)($_POST['password_confirm'] ?? '');

    if (!csrf_verify()) {
        $errors[] = 'Сессия формы устарела. Обновите страницу.';
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors[] = 'Введите корректный e-mail.';
    }
    if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
        $errors[] = 'Имя должно содержать от 2 до 120 символов.';
    }
    if (mb_strlen($pass) < 8) {
        $errors[] = 'Пароль должен быть не короче 8 символов.';
    }
    if ($pass !== $confirm) {
        $errors[] = 'Пароли не совпадают.';
    }

    if (!$errors) {
        $hash = password_hash($pass, PASSWORD_BCRYPT, ['cost' => 12]);
        $stmt = db()->prepare('INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, ?)');
        try {
            $stmt->execute([mb_strtolower($email), $name, $hash, 'user']);
            log_auth_event($email, 'register_ok');
            set_flash('success', 'Аккаунт создан. Теперь вы можете войти.');
            header('Location: /login.php');
            exit;
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                $errors[] = 'Такой e-mail уже зарегистрирован.';
            } else {
                error_log('[REGISTER] ' . $e->getMessage());
                $errors[] = 'Не удалось сохранить учётную запись. Повторите попытку.';
            }
        }
    }
}

$pageTitle = 'Регистрация — CityDriveTech';
require __DIR__ . '/../app/views/header.php';
?>

<div class="container">
    <div class="form-card">
        <h1>Регистрация</h1>
        <p class="lead">Создайте аккаунт для доступа к истории бронирований. Пароль хранится только в виде bcrypt-хеша.</p>

        <?php if ($errors): ?>
            <div class="alert alert-error" role="alert">
                <?php foreach ($errors as $err): ?>
                    <div><?= e($err) ?></div>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>

        <form method="post" action="/register.php" novalidate>
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">

            <div class="field">
                <label for="regName">Имя</label>
                <input type="text" id="regName" name="name" value="<?= e($name) ?>" minlength="2" maxlength="120" required autocomplete="name">
            </div>

            <div class="field">
                <label for="regEmail">E-mail</label>
                <input type="email" id="regEmail" name="email" value="<?= e($email) ?>" maxlength="190" required autocomplete="email">
            </div>

            <div class="field">
                <label for="regPass">Пароль</label>
                <input type="password" id="regPass" name="password" minlength="8" required autocomplete="new-password">
                <span class="field-hint">Минимум 8 символов.</span>
            </div>

            <div class="field">
                <label for="regPass2">Подтверждение пароля</label>
                <input type="password" id="regPass2" name="password_confirm" minlength="8" required autocomplete="new-password">
            </div>

            <button type="submit" class="btn btn-primary btn-block">Создать аккаунт</button>
        </form>

        <p class="form-footer-link">Уже есть аккаунт? <a href="/login.php">Войти</a></p>
    </div>
</div>

<?php require __DIR__ . '/../app/views/footer.php'; ?>

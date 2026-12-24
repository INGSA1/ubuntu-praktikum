<?php
declare(strict_types=1);
require_once __DIR__ . '/../../app/auth.php';
require_role('admin');
require_once __DIR__ . '/../../app/functions.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Метод не поддерживается');
}

if (!csrf_verify()) {
    set_flash('error', 'Неверный токен безопасности.');
    header('Location: /admin/index.php');
    exit;
}

$id = (int)($_POST['id'] ?? 0);
if ($id <= 0) {
    http_response_code(400);
    set_flash('error', 'Неверный идентификатор автомобиля.');
    header('Location: /admin/index.php');
    exit;
}

$stmt = db()->prepare('DELETE FROM cars WHERE id = ?');
$stmt->execute([$id]);

if ($stmt->rowCount() > 0) {
    set_flash('success', 'Автомобиль #' . $id . ' удалён.');
} else {
    set_flash('warning', 'Запись не найдена.');
}

header('Location: /admin/index.php');
exit;

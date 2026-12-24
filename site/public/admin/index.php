<?php
declare(strict_types=1);
require_once __DIR__ . '/../../app/auth.php';
require_role('admin');
require_once __DIR__ . '/../../app/functions.php';

$pdo = db();

$stats = [
    'cars'         => (int)$pdo->query('SELECT COUNT(*) FROM cars')->fetchColumn(),
    'categories'   => (int)$pdo->query('SELECT COUNT(*) FROM categories')->fetchColumn(),
    'reservations' => (int)$pdo->query("SELECT COUNT(*) FROM reservations WHERE status = 'active'")->fetchColumn(),
    'users'        => (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn(),
];

$cars = $pdo->query(
    'SELECT c.id, c.name, c.rate, c.hp, c.seats, c.image_url, c.is_published, cat.title AS category
     FROM cars c
     JOIN categories cat ON cat.id = c.category_id
     ORDER BY c.id DESC'
)->fetchAll();

$pageTitle = 'Панель администратора — CityDriveTech';
$activeNav = 'admin';
require __DIR__ . '/../../app/views/header.php';
?>

<div class="container">
    <div class="admin-nav-bar">
        <div class="page-head" style="margin:0;">
            <h1>Панель администратора</h1>
            <p>Управление автопарком, загрузка изображений и контроль бронирований.</p>
        </div>
        <div class="admin-actions">
            <a href="/admin/reservations.php" class="btn btn-outline">Все брони (<?= $stats['reservations'] ?>)</a>
            <a href="/admin/car_create.php" class="btn btn-primary">+ Добавить авто</a>
        </div>
    </div>

    <div class="stats-grid">
        <div class="stat-card"><span>Автомобилей</span><strong class="tabular"><?= $stats['cars'] ?></strong></div>
        <div class="stat-card"><span>Категорий</span><strong class="tabular"><?= $stats['categories'] ?></strong></div>
        <div class="stat-card"><span>Активных броней</span><strong class="tabular"><?= $stats['reservations'] ?></strong></div>
        <div class="stat-card"><span>Пользователей</span><strong class="tabular"><?= $stats['users'] ?></strong></div>
    </div>

    <div class="table-card">
        <table class="data-table">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Фото</th>
                    <th>Модель</th>
                    <th>Категория</th>
                    <th>Тариф / сут</th>
                    <th>Мощность</th>
                    <th>Статус</th>
                    <th>Действия</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($cars as $car): ?>
                    <tr>
                        <td class="tabular">#<?= (int)$car['id'] ?></td>
                        <td><img class="table-thumb" src="<?= e(safe_image_url($car['image_url'])) ?>" alt=""></td>
                        <td>
                            <a href="/car.php?id=<?= (int)$car['id'] ?>" style="font-weight:600;"><?= e($car['name']) ?></a>
                        </td>
                        <td><?= e($car['category']) ?></td>
                        <td class="tabular"><?= e(money_fmt((int)$car['rate'])) ?></td>
                        <td class="tabular"><?= (int)$car['hp'] ?> л. с.</td>
                        <td>
                            <?php if ((int)$car['is_published'] === 1): ?>
                                <span class="badge badge-ok">Опубликован</span>
                            <?php else: ?>
                                <span class="badge badge-muted">Скрыт</span>
                            <?php endif; ?>
                        </td>
                        <td>
                            <div class="admin-actions">
                                <a href="/admin/car_edit.php?id=<?= (int)$car['id'] ?>" class="btn btn-outline btn-sm">Изменить</a>
                                <form method="post" action="/admin/car_delete.php" data-confirm-title="Удалить автомобиль?" data-confirm="Модель «<?= e($car['name']) ?>» и связанные с ней бронирования будут удалены без возможности восстановления." data-confirm-ok="Удалить">
                                    <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                    <input type="hidden" name="id" value="<?= (int)$car['id'] ?>">
                                    <button type="submit" class="btn btn-danger btn-sm">Удалить</button>
                                </form>
                            </div>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
</div>

<?php require __DIR__ . '/../../app/views/footer.php'; ?>

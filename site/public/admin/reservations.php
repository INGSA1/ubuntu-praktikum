<?php
declare(strict_types=1);
require_once __DIR__ . '/../../app/auth.php';
require_role('admin');
require_once __DIR__ . '/../../app/functions.php';

$pdo = db();

if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'cancel') {
    if (!csrf_verify()) {
        set_flash('error', 'Неверный токен безопасности.');
    } else {
        $resId = (int)($_POST['id'] ?? 0);
        if ($resId > 0) {
            $stmt = $pdo->prepare("UPDATE reservations SET status = 'cancelled' WHERE id = ? AND status = 'active'");
            $stmt->execute([$resId]);
            set_flash('success', 'Бронь #' . $resId . ' отменена администратором.');
        }
    }
    header('Location: /admin/reservations.php');
    exit;
}

$rows = $pdo->query(
    'SELECT r.id, r.pickup_date, r.dropoff_date, r.total_price, r.status, r.created_at,
            c.name AS car_name, l.name AS location_name, u.email AS user_email
     FROM reservations r
     JOIN cars c ON c.id = r.car_id
     JOIN locations l ON l.id = r.location_id
     LEFT JOIN users u ON u.id = r.user_id
     ORDER BY r.id DESC'
)->fetchAll();

$pageTitle = 'Все бронирования — Админка CityDriveTech';
$activeNav = 'admin';
require __DIR__ . '/../../app/views/header.php';
?>

<div class="container">
    <div class="admin-nav-bar">
        <div class="page-head" style="margin:0;">
            <h1>Все бронирования</h1>
            <p>Полный журнал заявок пользователей и гостевых сессий.</p>
        </div>
        <a href="/admin/index.php" class="btn btn-outline">← К автопарку</a>
    </div>

    <div class="table-card">
        <table class="data-table">
            <thead>
                <tr>
                    <th>№</th>
                    <th>Автомобиль</th>
                    <th>Пункт выдачи</th>
                    <th>Период</th>
                    <th>Клиент</th>
                    <th>Сумма</th>
                    <th>Статус</th>
                    <th>Действие</th>
                </tr>
            </thead>
            <tbody>
                <?php if (!$rows): ?>
                    <tr><td colspan="8" style="text-align:center;color:var(--ink-muted);padding:28px;">Бронирований пока нет.</td></tr>
                <?php else: ?>
                    <?php foreach ($rows as $row): ?>
                        <tr>
                            <td class="tabular">#<?= (int)$row['id'] ?></td>
                            <td><strong><?= e($row['car_name']) ?></strong></td>
                            <td><?= e($row['location_name']) ?></td>
                            <td class="tabular"><?= e(date_ru($row['pickup_date'])) ?> — <?= e(date_ru($row['dropoff_date'])) ?></td>
                            <td><?= e($row['user_email'] ?? 'Гостевая сессия') ?></td>
                            <td class="tabular"><?= e(money_fmt((int)$row['total_price'])) ?></td>
                            <td>
                                <?php if ($row['status'] === 'active'): ?>
                                    <span class="badge badge-ok">Активна</span>
                                <?php else: ?>
                                    <span class="badge badge-muted">Отменена</span>
                                <?php endif; ?>
                            </td>
                            <td>
                                <?php if ($row['status'] === 'active'): ?>
                                    <form method="post" action="/admin/reservations.php" data-confirm-title="Отменить бронь?" data-confirm="Бронирование #<?= (int)$row['id'] ?> (<?= e($row['car_name']) ?>) будет отменено администратором." data-confirm-ok="Отменить бронь">
                                        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                        <input type="hidden" name="action" value="cancel">
                                        <input type="hidden" name="id" value="<?= (int)$row['id'] ?>">
                                        <button type="submit" class="btn btn-danger btn-sm">Отменить</button>
                                    </form>
                                <?php else: ?>
                                    <span style="color:var(--ink-subtle);font-size:12px;">—</span>
                                <?php endif; ?>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                <?php endif; ?>
            </tbody>
        </table>
    </div>
</div>

<?php require __DIR__ . '/../../app/views/footer.php'; ?>

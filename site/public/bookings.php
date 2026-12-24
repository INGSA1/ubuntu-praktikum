<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/functions.php';

$pdo = db();
$user = current_user();
$ownerHash = session_owner_hash();

if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'cancel') {
    if (!csrf_verify()) {
        set_flash('error', 'Неверный токен безопасности формы. Повторите попытку.');
        header('Location: /bookings.php');
        exit;
    }
    $resId = (int)($_POST['id'] ?? 0);
    if ($resId > 0) {
        if ($user) {
            $stmt = $pdo->prepare(
                "UPDATE reservations SET status = 'cancelled'
                 WHERE id = ? AND status = 'active' AND (user_id = ? OR session_owner = ?)"
            );
            $stmt->execute([$resId, (int)$user['id'], $ownerHash]);
        } else {
            $stmt = $pdo->prepare(
                "UPDATE reservations SET status = 'cancelled'
                 WHERE id = ? AND status = 'active' AND session_owner = ?"
            );
            $stmt->execute([$resId, $ownerHash]);
        }
        if ($stmt->rowCount() > 0) {
            set_flash('success', 'Бронь №' . $resId . ' отменена.');
        } else {
            set_flash('warning', 'Бронь не найдена или уже была отменена.');
        }
    }
    header('Location: /bookings.php');
    exit;
}

if ($user) {
    $stmt = $pdo->prepare(
        'SELECT r.id, r.pickup_date, r.dropoff_date, r.total_price, r.status, r.created_at,
                c.id AS car_id, c.name AS car_name, c.image_url, l.name AS location_name
         FROM reservations r
         JOIN cars c ON c.id = r.car_id
         JOIN locations l ON l.id = r.location_id
         WHERE r.user_id = ? OR r.session_owner = ?
         ORDER BY r.id DESC'
    );
    $stmt->execute([(int)$user['id'], $ownerHash]);
} else {
    $stmt = $pdo->prepare(
        'SELECT r.id, r.pickup_date, r.dropoff_date, r.total_price, r.status, r.created_at,
                c.id AS car_id, c.name AS car_name, c.image_url, l.name AS location_name
         FROM reservations r
         JOIN cars c ON c.id = r.car_id
         JOIN locations l ON l.id = r.location_id
         WHERE r.session_owner = ?
         ORDER BY r.id DESC'
    );
    $stmt->execute([$ownerHash]);
}
$rows = $stmt->fetchAll();

$pageTitle = 'Мои бронирования — CityDriveTech';
$activeNav = 'bookings';
require __DIR__ . '/../app/views/header.php';
?>

<div class="container">
    <div class="page-head">
        <h1>Мои бронирования</h1>
        <p><?= $user ? 'Заявки вашего аккаунта ' . e($user['email']) : 'Заявки текущей браузерной сессии. Войдите в аккаунт, чтобы сохранять историю на всех устройствах.' ?></p>
    </div>

    <?php if (!$rows): ?>
        <div class="empty-state">
            <h3>У вас пока нет бронирований</h3>
            <p>Выберите автомобиль из каталога и подтвердите демонстрационную заявку.</p>
            <a href="/#fleet" class="btn btn-primary">Перейти в автопарк</a>
        </div>
    <?php else: ?>
        <div class="booking-list">
            <?php foreach ($rows as $row): ?>
                <article class="booking-item">
                    <div class="booking-item-main">
                        <a href="/car.php?id=<?= (int)$row['car_id'] ?>">
                            <img src="<?= e(safe_image_url($row['image_url'])) ?>" alt="<?= e($row['car_name']) ?>">
                        </a>
                        <div>
                            <h3>
                                <a href="/car.php?id=<?= (int)$row['car_id'] ?>">№<?= (int)$row['id'] ?> · <?= e($row['car_name']) ?></a>
                            </h3>
                            <p class="booking-meta"><?= e($row['location_name']) ?> · 12:00</p>
                            <p class="booking-meta tabular"><?= e(date_ru($row['pickup_date'])) ?> — <?= e(date_ru($row['dropoff_date'])) ?></p>
                        </div>
                    </div>
                    <div class="booking-item-right">
                        <strong class="tabular" style="font-size:18px;"><?= e(money_fmt((int)$row['total_price'])) ?></strong>
                        <?php if ($row['status'] === 'active'): ?>
                            <span class="badge badge-ok">Активна</span>
                            <form method="post" action="/bookings.php" data-confirm-title="Отменить бронирование?" data-confirm="Заявка №<?= (int)$row['id'] ?> (<?= e($row['car_name']) ?>) будет переведена в статус «Отменена». Даты снова станут свободны." data-confirm-ok="Отменить бронь">
                                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                <input type="hidden" name="action" value="cancel">
                                <input type="hidden" name="id" value="<?= (int)$row['id'] ?>">
                                <button type="submit" class="btn btn-danger btn-sm">Отменить</button>
                            </form>
                        <?php else: ?>
                            <span class="badge badge-muted">Отменена</span>
                        <?php endif; ?>
                    </div>
                </article>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>
</div>

<?php require __DIR__ . '/../app/views/footer.php'; ?>

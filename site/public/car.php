<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/functions.php';

$id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
if (!$id || $id <= 0) {
    http_response_code(404);
    require __DIR__ . '/404.php';
    exit;
}

$pdo = db();
$stmt = $pdo->prepare(
    'SELECT c.*, cat.title AS category, cat.slug AS category_slug
     FROM cars c
     JOIN categories cat ON cat.id = c.category_id
     WHERE c.id = :id AND c.is_published = 1
     LIMIT 1'
);
$stmt->execute([':id' => $id]);
$car = $stmt->fetch();

if (!$car) {
    http_response_code(404);
    require __DIR__ . '/404.php';
    exit;
}

$locations = $pdo->query('SELECT id, name, address FROM locations ORDER BY id')->fetchAll();

$user = current_user();
$draft = [];
if ($user && isset($_GET['resume']) && ($saved = pending_booking()) && $saved['id'] === (int)$id) {
    $draft = $saved;
    unset($_SESSION['pending_booking']);
}
$today = date('Y-m-d');
$fromVal = (string)($_POST['from'] ?? $draft['from'] ?? date('Y-m-d', strtotime('+1 day')));
$toVal = (string)($_POST['to'] ?? $draft['to'] ?? date('Y-m-d', strtotime('+4 days')));
$locVal = (int)($_POST['location_id'] ?? $draft['location_id'] ?? ($locations[0]['id'] ?? 1));
$bookError = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!$user) {
        if (csrf_verify()) {
            remember_booking((int)$id, $_POST);
        }
        header('Location: /login.php', true, 303);
        exit;
    }
    if (!csrf_verify()) {
        $bookError = 'Сессия формы устарела. Обновите страницу и повторите попытку.';
    } else {
        $result = create_booking(
            $pdo,
            (int)$car['id'],
            $locVal,
            $fromVal,
            $toVal,
            (int)$user['id'],
            session_owner_hash()
        );
        if ($result['ok']) {
            set_flash('success', sprintf(
                'Бронь №%d оформлена: %s (%s — %s, %s).',
                $result['id'],
                $result['car'],
                date_ru($fromVal),
                date_ru($toVal),
                money_fmt((int)$result['total'])
            ));
            header('Location: /bookings.php');
            exit;
        }
        $bookError = $result['error'];
    }
}

$relatedStmt = $pdo->prepare(
    'SELECT c.id, c.name, c.rate, c.hp, c.seats, c.acceleration, c.image_url, cat.title AS category
     FROM cars c JOIN categories cat ON cat.id = c.category_id
     WHERE c.category_id = :cat AND c.id <> :id AND c.is_published = 1
     ORDER BY c.id ASC LIMIT 3'
);
$relatedStmt->execute([':cat' => (int)$car['category_id'], ':id' => (int)$car['id']]);
$related = $relatedStmt->fetchAll();

$pageTitle = $car['name'] . ' — CityDriveTech';
$pageDescription = $car['summary'];
$activeNav = 'fleet';
require __DIR__ . '/../app/views/header.php';
?>

<div class="container">
    <nav class="breadcrumbs" aria-label="Хлебные крошки">
        <a href="/">Главная</a>
        <span>/</span>
        <a href="/?category=<?= e($car['category_slug']) ?>#fleet"><?= e($car['category']) ?></a>
        <span>/</span>
        <span><?= e($car['name']) ?></span>
    </nav>

    <div class="detail-grid">
        <div>
            <div class="detail-media">
                <img src="<?= e(safe_image_url($car['image_url'])) ?>" alt="<?= e($car['name']) ?>">
            </div>

            <div class="spec-grid">
                <div class="spec-box">
                    <span>Мощность</span>
                    <strong class="tabular"><?= (int)$car['hp'] ?> л. с.</strong>
                </div>
                <div class="spec-box">
                    <span>Разгон 0–100</span>
                    <strong class="tabular"><?= e($car['acceleration']) ?></strong>
                </div>
                <div class="spec-box">
                    <span>Коробка</span>
                    <strong><?= e($car['transmission']) ?></strong>
                </div>
                <div class="spec-box">
                    <span>Места</span>
                    <strong><?= e(seats_label((int)$car['seats'])) ?></strong>
                </div>
            </div>

            <div class="detail-desc">
                <h2>О модели</h2>
                <p><?= nl2br(e($car['description'])) ?></p>
            </div>
        </div>

        <aside class="book-panel" id="booking" style="scroll-margin-top:90px">
            <span class="badge badge-muted" style="margin-bottom:10px;"><?= e($car['category']) ?></span>
            <h1><?= e($car['name']) ?></h1>
            <div class="book-rate">
                <strong class="tabular"><?= e(money_fmt((int)$car['rate'])) ?></strong>
                <span>/ сутки</span>
            </div>

            <?php if ($bookError !== ''): ?>
                <div class="alert alert-error" role="alert"><?= e($bookError) ?></div>
            <?php endif; ?>

            <form method="post" action="/car.php?id=<?= (int)$car['id'] ?>">
                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">

                <div class="field">
                    <label for="location_id">Пункт выдачи</label>
                    <select id="location_id" name="location_id" required>
                        <?php foreach ($locations as $loc): ?>
                            <option value="<?= (int)$loc['id'] ?>" <?= $locVal === (int)$loc['id'] ? 'selected' : '' ?>>
                                <?= e($loc['name']) ?> — <?= e($loc['address']) ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                </div>

                <div class="field-row">
                    <div class="field">
                        <label for="detailStart">Получение</label>
                        <input type="date" id="detailStart" name="from" min="<?= e($today) ?>" value="<?= e($fromVal) ?>" required>
                    </div>
                    <div class="field">
                        <label for="detailEnd">Возврат</label>
                        <input type="date" id="detailEnd" name="to" min="<?= e($today) ?>" value="<?= e($toVal) ?>" required>
                    </div>
                </div>

                <div class="book-estimate" id="detailEstimate" data-rate="<?= (int)$car['rate'] ?>">
                    <span><?= e(money_fmt((int)$car['rate'])) ?> × 3 сут.</span>
                    <strong class="tabular"><?= e(money_fmt((int)$car['rate'] * 3)) ?></strong>
                </div>

                <button type="submit" class="btn btn-primary btn-block"><?= $user ? 'Подтвердить бронь' : 'Войти и продолжить' ?></button>
                <p class="muted-note">Учебное бронирование без оплаты и реальной выдачи автомобиля. Интервалы считаются с 12:00 до 12:00 МСК.</p>
            </form>
        </aside>
    </div>

    <?php if ($related): ?>
        <section style="margin-top:56px;">
            <div class="section-head">
                <h2>Похожие в классе «<?= e($car['category']) ?>»</h2>
            </div>
            <div class="car-grid">
                <?php foreach ($related as $item): ?>
                    <?php $powerPct = min(100, max(20, (int)round(((int)$item['hp'] / 750) * 100))); ?>
                    <article class="car-card" data-car-id="<?= (int)$item['id'] ?>">
                        <div class="car-media">
                            <a href="/car.php?id=<?= (int)$item['id'] ?>">
                                <img src="<?= e(safe_image_url($item['image_url'])) ?>" alt="<?= e($item['name']) ?>" loading="lazy">
                            </a>
                            <span class="car-badge"><?= e($item['category']) ?></span>
                            <span class="car-accel-badge">0–100 · <?= e($item['acceleration']) ?></span>
                        </div>
                        <div class="car-body">
                            <h3 class="car-title"><a href="/car.php?id=<?= (int)$item['id'] ?>"><?= e($item['name']) ?></a></h3>
                            <p class="car-specs">
                                <span><?= (int)$item['hp'] ?> л. с.</span>
                                <span class="dot">·</span>
                                <span><?= e(seats_label((int)$item['seats'])) ?></span>
                            </p>
                            <div class="power-meter">
                                <div class="power-meter-head">
                                    <span>Мощность</span>
                                    <strong><?= (int)$item['hp'] ?> л. с.</strong>
                                </div>
                                <div class="power-track">
                                    <div class="power-fill" style="--power-pct: <?= $powerPct ?>%;"></div>
                                </div>
                            </div>
                            <div class="car-foot">
                                <div class="car-price">
                                    <strong class="mono"><?= e(money_fmt((int)$item['rate'])) ?></strong>
                                    <small>/ сутки</small>
                                </div>
                                <a href="/car.php?id=<?= (int)$item['id'] ?>" class="go-btn" aria-label="Подробнее">
                                    <svg><use href="#icon-arrow"/></svg>
                                </a>
                            </div>
                        </div>
                    </article>
                <?php endforeach; ?>
            </div>
        </section>
    <?php endif; ?>
</div>

<?php require __DIR__ . '/../app/views/footer.php'; ?>

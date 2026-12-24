<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/functions.php';

$pdo = db();
$categories = $pdo->query('SELECT slug, title FROM categories ORDER BY sort_order, id')->fetchAll();

$q = trim((string)($_GET['q'] ?? ''));
$catSlug = trim((string)($_GET['category'] ?? ''));
$perPage = 6;
$page = max(1, (int)($_GET['page'] ?? 1));

$where = ['c.is_published = 1'];
$params = [];

if ($q !== '') {
    $where[] = '(c.name LIKE :q1 OR c.summary LIKE :q2 OR c.description LIKE :q3 OR cat.title LIKE :q4)';
    $like = '%' . $q . '%';
    $params[':q1'] = $like;
    $params[':q2'] = $like;
    $params[':q3'] = $like;
    $params[':q4'] = $like;
}
if ($catSlug !== '') {
    $where[] = 'cat.slug = :cat';
    $params[':cat'] = $catSlug;
}

$whereSql = implode(' AND ', $where);
$totalStmt = $pdo->prepare("SELECT COUNT(*) FROM cars c JOIN categories cat ON cat.id = c.category_id WHERE $whereSql");
foreach ($params as $k => $v) {
    $totalStmt->bindValue($k, $v, PDO::PARAM_STR);
}
$totalStmt->execute();
$total = (int)$totalStmt->fetchColumn();
$pages = max(1, (int)ceil($total / $perPage));
$page = min($page, $pages);
$offset = ($page - 1) * $perPage;

$stmt = $pdo->prepare(
    "SELECT c.id, c.name, c.summary, c.rate, c.hp, c.seats, c.transmission, c.acceleration, c.image_url, cat.title AS category
     FROM cars c
     JOIN categories cat ON cat.id = c.category_id
     WHERE $whereSql
     ORDER BY c.id ASC
     LIMIT :lim OFFSET :off"
);
foreach ($params as $k => $v) {
    $stmt->bindValue($k, $v, PDO::PARAM_STR);
}
$stmt->bindValue(':lim', $perPage, PDO::PARAM_INT);
$stmt->bindValue(':off', $offset, PDO::PARAM_INT);
$stmt->execute();
$items = $stmt->fetchAll();

$pageTitle = 'Поиск по каталогу — CityDriveTech';
$activeNav = 'search';
require __DIR__ . '/../app/views/header.php';
?>

<div class="container">
    <div class="page-head">
        <h1>Поиск автомобиля</h1>
        <p>Подберите модель по марке, типу двигателя, классу или характеристикам.</p>
    </div>

    <form method="get" action="/search.php" class="search-hero-form">
        <input type="search" name="q" value="<?= e($q) ?>" placeholder="Например: Porsche, V8, кроссовер или бизнес" aria-label="Поисковый запрос">
        <select name="category" aria-label="Категория">
            <option value="">Все категории</option>
            <?php foreach ($categories as $cat): ?>
                <option value="<?= e($cat['slug']) ?>" <?= $catSlug === $cat['slug'] ? 'selected' : '' ?>><?= e($cat['title']) ?></option>
            <?php endforeach; ?>
        </select>
        <button type="submit" class="btn btn-primary">Найти</button>
    </form>

    <div class="status-bar">
        <span>Найдено автомобилей: <strong class="mono"><?= $total ?></strong><?= $q !== '' ? ' по запросу «' . e($q) . '»' : '' ?></span>
        <?php if ($q !== '' || $catSlug !== ''): ?>
            <a href="/search.php">Сбросить поиск</a>
        <?php endif; ?>
    </div>

    <?php if (!$items): ?>
        <div class="empty-state">
            <h3>Ничего не найдено</h3>
            <p>По вашему запросу автомобили не найдены. Попробуйте другое ключевое слово или выберите другую категорию.</p>
            <a href="/search.php" class="btn btn-dark">Показать весь каталог</a>
        </div>
    <?php else: ?>
        <div class="car-grid">
            <?php foreach ($items as $car): ?>
                <?php $powerPct = min(100, max(20, (int)round(((int)$car['hp'] / 750) * 100))); ?>
                <article class="car-card" data-car-id="<?= (int)$car['id'] ?>">
                    <div class="car-media">
                        <a href="/car.php?id=<?= (int)$car['id'] ?>">
                            <img src="<?= e(safe_image_url($car['image_url'])) ?>" alt="<?= e($car['name']) ?>" loading="lazy">
                        </a>
                        <span class="car-badge"><?= e($car['category']) ?></span>
                        <span class="car-accel-badge">0–100 · <?= e($car['acceleration']) ?></span>
                        <button type="button" class="fav-btn" data-fav-id="<?= (int)$car['id'] ?>" aria-label="Добавить <?= e($car['name']) ?> в избранное" aria-pressed="false">
                            <svg><use href="#icon-heart"/></svg>
                        </button>
                    </div>
                    <div class="car-body">
                        <h3 class="car-title"><a href="/car.php?id=<?= (int)$car['id'] ?>"><?= e($car['name']) ?></a></h3>
                        <p class="car-specs">
                            <span><?= e($car['transmission']) ?></span>
                            <span class="dot">·</span>
                            <span><?= e(seats_label((int)$car['seats'])) ?></span>
                        </p>
                        <div class="power-meter">
                            <div class="power-meter-head">
                                <span>Мощность</span>
                                <strong><?= (int)$car['hp'] ?> л. с.</strong>
                            </div>
                            <div class="power-track">
                                <div class="power-fill" style="--power-pct: <?= $powerPct ?>%;"></div>
                            </div>
                        </div>
                        <div class="car-foot">
                            <div class="car-price">
                                <strong class="mono"><?= e(money_fmt((int)$car['rate'])) ?></strong>
                                <small>/ сутки</small>
                            </div>
                            <a href="/car.php?id=<?= (int)$car['id'] ?>" class="go-btn" aria-label="Открыть <?= e($car['name']) ?>">
                                <svg><use href="#icon-arrow"/></svg>
                            </a>
                        </div>
                    </div>
                </article>
            <?php endforeach; ?>
        </div>

        <?php if ($pages > 1): ?>
            <nav class="pagination" aria-label="Страницы результатов поиска">
                <?php for ($i = 1; $i <= $pages; $i++): ?>
                    <?php
                    $qs = ['page' => $i];
                    if ($q !== '') $qs['q'] = $q;
                    if ($catSlug !== '') $qs['category'] = $catSlug;
                    ?>
                    <a class="page-link <?= $i === $page ? 'is-active' : '' ?>" href="/search.php?<?= e(http_build_query($qs)) ?>"><?= $i ?></a>
                <?php endfor; ?>
            </nav>
        <?php endif; ?>
    <?php endif; ?>
</div>

<?php require __DIR__ . '/../app/views/footer.php'; ?>

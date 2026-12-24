<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/functions.php';

$pdo = db();

$categories = $pdo->query('SELECT id, slug, title FROM categories ORDER BY sort_order, id')->fetchAll();
$locations = $pdo->query('SELECT id, name FROM locations ORDER BY id')->fetchAll();

$catSlug = trim((string)($_GET['category'] ?? ''));
$sortKey = (string)($_GET['sort'] ?? 'popular');
$queryTerm = trim((string)($_GET['q'] ?? ''));
$perPage = 6;
$page = max(1, (int)($_GET['page'] ?? 1));

$where = ['c.is_published = 1'];
$params = [];

if ($catSlug !== '') {
    $where[] = 'cat.slug = :cat';
    $params[':cat'] = $catSlug;
}
if ($queryTerm !== '') {
    $where[] = '(c.name LIKE :q1 OR c.summary LIKE :q2 OR cat.title LIKE :q3)';
    $like = '%' . $queryTerm . '%';
    $params[':q1'] = $like;
    $params[':q2'] = $like;
    $params[':q3'] = $like;
}

$whereSql = implode(' AND ', $where);

$orderSql = match ($sortKey) {
    'price_asc'  => 'c.rate ASC, c.id ASC',
    'price_desc' => 'c.rate DESC, c.id ASC',
    'power_desc' => 'c.hp DESC, c.id ASC',
    default      => 'c.id ASC',
};

$countStmt = $pdo->prepare("SELECT COUNT(*) FROM cars c JOIN categories cat ON cat.id = c.category_id WHERE $whereSql");
foreach ($params as $k => $v) {
    $countStmt->bindValue($k, $v, PDO::PARAM_STR);
}
$countStmt->execute();
$total = (int)$countStmt->fetchColumn();
$pages = max(1, (int)ceil($total / $perPage));
$page = min($page, $pages);
$offset = ($page - 1) * $perPage;

$stmt = $pdo->prepare(
    "SELECT c.id, c.name, c.slug, c.summary, c.rate, c.hp, c.seats, c.transmission, c.acceleration,
            c.image_url, cat.title AS category, cat.slug AS category_slug
     FROM cars c
     JOIN categories cat ON cat.id = c.category_id
     WHERE $whereSql
     ORDER BY $orderSql
     LIMIT :lim OFFSET :off"
);
foreach ($params as $k => $v) {
    $stmt->bindValue($k, $v, PDO::PARAM_STR);
}
$stmt->bindValue(':lim', $perPage, PDO::PARAM_INT);
$stmt->bindValue(':off', $offset, PDO::PARAM_INT);
$stmt->execute();
$cars = $stmt->fetchAll();

$featured = $pdo->query(
    'SELECT c.id, c.name, c.rate, c.hp, c.acceleration, c.transmission, c.image_url, cat.title AS category
     FROM cars c JOIN categories cat ON cat.id = c.category_id
     WHERE c.is_published = 1 ORDER BY c.id ASC LIMIT 1'
)->fetch();

$today = date('Y-m-d');
$defaultFrom = date('Y-m-d', strtotime('+1 day'));
$defaultTo = date('Y-m-d', strtotime('+4 days'));

function page_url(int $p, string $cat, string $sort, string $q): string
{
    $qs = ['page' => $p];
    if ($cat !== '') $qs['category'] = $cat;
    if ($sort !== 'popular') $qs['sort'] = $sort;
    if ($q !== '') $qs['q'] = $q;
    return '/?' . http_build_query($qs) . '#fleet';
}

$pageTitle = 'CityDriveTech — аренда премиальных автомобилей в Москве';
$activeNav = 'fleet';
require __DIR__ . '/../app/views/header.php';
?>

<section class="hero">
    <div class="wrap hero-inner">
        <div class="hero-copy">
            <div class="hero-index">01 / Москва</div>
            <h1>Аренда авто<br>премиум-класса</h1>
            <p class="hero-lead">Спорткары, суперкары и флагманские внедорожники для деловых встреч, маршрутов за город и особых событий.</p>

            <div class="hero-hubs" role="group" aria-label="Выбор пункта выдачи">
                <span class="hub-label">Хабы:</span>
                <?php foreach ($locations as $idx => $loc): ?>
                    <button type="button" class="hub-pill <?= $idx === 0 ? 'is-selected' : '' ?>" data-hub-id="<?= (int)$loc['id'] ?>">
                        <svg><use href="#icon-pin"/></svg>
                        <?= e($loc['name']) ?>
                    </button>
                <?php endforeach; ?>
            </div>

            <div class="hero-actions">
                <a href="#fleet" class="btn btn-primary">Смотреть автопарк <svg><use href="#icon-arrow"/></svg></a>
                <a href="/about.php" class="btn btn-glass">Условия аренды</a>
            </div>
        </div>

        <?php if ($featured): ?>
            <?php
            $featuredJson = json_encode([
                'id' => (int)$featured['id'],
                'name' => $featured['name'],
                'category' => $featured['category'],
                'rate' => (int)$featured['rate'],
                'hp' => (int)$featured['hp'],
                'acceleration' => $featured['acceleration'],
                'transmission' => $featured['transmission'],
                'image_url' => safe_image_url($featured['image_url']),
            ], JSON_UNESCAPED_UNICODE);
            ?>
            <aside class="hero-spotlight">
                <div class="spotlight-top">
                    <span class="spotlight-kicker">Модель недели</span>
                    <a href="/car.php?id=<?= (int)$featured['id'] ?>" class="spotlight-arrow" aria-label="Открыть <?= e($featured['name']) ?>">
                        <svg><use href="#icon-arrow-up-right"/></svg>
                    </a>
                </div>
                <h2><?= e($featured['name']) ?></h2>
                <div class="spotlight-stats">
                    <div><span>Мощность</span><strong><?= (int)$featured['hp'] ?> л.с.</strong></div>
                    <div><span>0–100</span><strong><?= e($featured['acceleration']) ?></strong></div>
                    <div><span>Сутки</span><strong><?= e(number_format((int)$featured['rate'], 0, ',', ' ')) ?> ₽</strong></div>
                </div>
                <button type="button" class="btn btn-primary btn-block btn-sm" data-quick-car='<?= e($featuredJson) ?>'>Быстрая бронь</button>
            </aside>
        <?php endif; ?>
    </div>
</section>

<div class="wrap search-bar-wrap">
    <div class="booking-bar-shell">
        <form id="availabilityForm" class="booking-bar" action="/#fleet" method="get">
            <div class="bar-field">
                <svg><use href="#icon-pin"/></svg>
                <div class="bar-field-body">
                    <label for="availPlace">Место получения</label>
                    <select id="availPlace" name="location_id">
                        <?php foreach ($locations as $loc): ?>
                            <option value="<?= (int)$loc['id'] ?>"><?= e($loc['name']) ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
            </div>
            <div class="bar-field">
                <svg><use href="#icon-cal"/></svg>
                <div class="bar-field-body">
                    <label for="availStart">Дата получения</label>
                    <input type="date" id="availStart" name="from" min="<?= e($today) ?>" value="<?= e($defaultFrom) ?>" required>
                </div>
            </div>
            <div class="bar-field">
                <svg><use href="#icon-cal"/></svg>
                <div class="bar-field-body">
                    <label for="availEnd">Дата возврата</label>
                    <input type="date" id="availEnd" name="to" min="<?= e($defaultFrom) ?>" value="<?= e($defaultTo) ?>" required>
                </div>
            </div>
            <button type="submit" class="btn btn-primary">
                Проверить даты <svg><use href="#icon-arrow"/></svg>
            </button>
        </form>
    </div>
</div>

<section id="fleet" class="wrap">
    <div class="section-head">
        <h2>Автопарк <sup class="count-sup" id="fleetCount"><?= $total ?></sup></h2>
        <span class="section-meta" id="fleetMeta">СТР. <?= $page ?> / <?= $pages ?></span>
    </div>

    <div class="toolbar">
        <div class="filter-pills" role="tablist" aria-label="Фильтр по классу автомобиля">
            <a href="<?= e(page_url(1, '', $sortKey, $queryTerm)) ?>" class="pill <?= $catSlug === '' ? 'is-active' : '' ?>" role="tab" aria-selected="<?= $catSlug === '' ? 'true' : 'false' ?>">Все авто</a>
            <?php foreach ($categories as $cat): ?>
                <a href="<?= e(page_url(1, $cat['slug'], $sortKey, $queryTerm)) ?>" class="pill <?= $catSlug === $cat['slug'] ? 'is-active' : '' ?>" role="tab" aria-selected="<?= $catSlug === $cat['slug'] ? 'true' : 'false' ?>"><?= e($cat['title']) ?></a>
            <?php endforeach; ?>
        </div>

        <form class="toolbar-right" method="get" action="/#fleet">
            <?php if ($catSlug !== ''): ?>
                <input type="hidden" name="category" value="<?= e($catSlug) ?>">
            <?php endif; ?>
            <button type="button" class="fav-filter-btn" id="favFilterBtn" aria-pressed="false">
                <svg><use href="#icon-heart"/></svg>
                Избранное
                <span class="fav-count" id="favFilterCount">0</span>
            </button>
            <div class="search-pill">
                <svg><use href="#icon-search"/></svg>
                <input type="search" name="q" value="<?= e($queryTerm) ?>" placeholder="Марка или модель" aria-label="Поиск по каталогу">
            </div>
            <select name="sort" id="fleetSort" class="sort-select" aria-label="Сортировка">
                <option value="popular" <?= $sortKey === 'popular' ? 'selected' : '' ?>>По популярности</option>
                <option value="price_asc" <?= $sortKey === 'price_asc' ? 'selected' : '' ?>>Сначала дешевле</option>
                <option value="price_desc" <?= $sortKey === 'price_desc' ? 'selected' : '' ?>>Сначала дороже</option>
                <option value="power_desc" <?= $sortKey === 'power_desc' ? 'selected' : '' ?>>По мощности</option>
            </select>
        </form>
    </div>

    <div id="availabilityStatus" class="status-bar" role="status">
        <?php if ($catSlug !== '' || $queryTerm !== ''): ?>
            <span>Применены фильтры<?= $queryTerm !== '' ? ': «' . e($queryTerm) . '»' : '' ?></span>
            <a href="/#fleet">Сбросить</a>
        <?php endif; ?>
    </div>

    <div id="fleetResults">
        <?php if (!$cars): ?>
            <div class="empty-state">
                <h3>Подходящих автомобилей не найдено</h3>
                <p>Попробуйте изменить категорию или поисковый запрос.</p>
                <a href="/#fleet" class="btn btn-dark">Показать весь автопарк</a>
            </div>
        <?php else: ?>
            <div class="car-grid">
                <?php foreach ($cars as $car): ?>
                    <?php
                    $powerPct = min(100, max(20, (int)round(((int)$car['hp'] / 750) * 100)));
                    $quickData = json_encode([
                        'id' => (int)$car['id'],
                        'name' => $car['name'],
                        'category' => $car['category'],
                        'rate' => (int)$car['rate'],
                        'hp' => (int)$car['hp'],
                        'acceleration' => $car['acceleration'],
                        'transmission' => $car['transmission'],
                        'image_url' => safe_image_url($car['image_url']),
                    ], JSON_UNESCAPED_UNICODE);
                    ?>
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
                            <div class="power-meter" aria-label="Мощность <?= (int)$car['hp'] ?> лошадиных сил">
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
                                <div class="card-actions">
                                    <button type="button" class="btn btn-outline btn-sm" data-quick-car='<?= e($quickData) ?>'>Бронь</button>
                                    <a href="/car.php?id=<?= (int)$car['id'] ?>" class="go-btn" aria-label="Подробнее о <?= e($car['name']) ?>">
                                        <svg><use href="#icon-arrow"/></svg>
                                    </a>
                                </div>
                            </div>
                        </div>
                    </article>
                <?php endforeach; ?>
            </div>

            <?php if ($pages > 1): ?>
                <nav class="pagination" aria-label="Навигация по страницам">
                    <?php if ($page > 1): ?>
                        <a class="page-link" href="<?= e(page_url($page - 1, $catSlug, $sortKey, $queryTerm)) ?>">← Назад</a>
                    <?php endif; ?>
                    <?php for ($i = 1; $i <= $pages; $i++): ?>
                        <a class="page-link <?= $i === $page ? 'is-active' : '' ?>" href="<?= e(page_url($i, $catSlug, $sortKey, $queryTerm)) ?>" aria-current="<?= $i === $page ? 'page' : 'false' ?>"><?= $i ?></a>
                    <?php endfor; ?>
                    <?php if ($page < $pages): ?>
                        <a class="page-link" href="<?= e(page_url($page + 1, $catSlug, $sortKey, $queryTerm)) ?>">Вперёд →</a>
                    <?php endif; ?>
                </nav>
            <?php endif; ?>
        <?php endif; ?>
    </div>
</section>

<section id="faq" class="wrap faq-section">
    <h2>Частые вопросы</h2>
    <div class="faq-list">
        <details>
            <summary>Как забронировать автомобиль?</summary>
            <p>Выберите пункт выдачи, даты и подходящую модель. Подтвердите заявку через быстрый конфигуратор или на странице автомобиля — бронь мгновенно фиксируется за выбранными датами.</p>
        </details>
        <details>
            <summary>Что входит в стоимость аренды?</summary>
            <p>В демонстрационный тариф включены страхование и лимит пробега 250 км в сутки. Топливо оплачивается отдельно. Выдача и возврат происходят в выбранном хабе в 12:00 по Москве.</p>
        </details>
        <details>
            <summary>Как отменить бронь?</summary>
            <p>Откройте раздел «Мои брони» — там доступны все активные заявки. Отмена бесплатная в любое время и выполняется в один клик с подтверждением.</p>
        </details>
    </div>
</section>

<?php require __DIR__ . '/../app/views/footer.php'; ?>

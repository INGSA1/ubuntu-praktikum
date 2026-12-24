<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/functions.php';

$locations = db()->query('SELECT name, address, hours FROM locations ORDER BY id')->fetchAll();

$pageTitle = 'Условия аренды и пункты выдачи — CityDriveTech';
$activeNav = 'about';
require __DIR__ . '/../app/views/header.php';
?>

<div class="container">
    <div class="page-head">
        <h1>Условия аренды</h1>
        <p>CityDriveTech — учебный сервис аренды премиальных автомобилей, созданный в рамках практикума Ubuntu 24.04.</p>
    </div>

    <div class="info-grid">
        <div class="info-card">
            <h3>Срок и время расчёта</h3>
            <p>Бронирование доступно на срок от 1 до 30 суток в течение ближайшего года. Интервалы считаются с 12:00 до 12:00 по московскому времени. В день возврата автомобиль доступен для новой заявки.</p>
        </div>
        <div class="info-card">
            <h3>Что включено в тариф</h3>
            <p>Демонстрационная ставка включает страхование и пробег 250 км в сутки. Топливо оплачивается отдельно. Отмена заявки бесплатная в любое время через раздел «Мои брони».</p>
        </div>
        <div class="info-card">
            <h3>Защита данных</h3>
            <p>Все запросы к MariaDB выполняются через подготовленные выражения PDO. Пароли пользователей хешируются алгоритмом bcrypt (cost 12), формы защищены CSRF-токенами.</p>
        </div>
    </div>

    <section style="margin-top:44px;">
        <div class="section-head">
            <h2>Пункты выдачи</h2>
        </div>
        <div class="info-grid">
            <?php foreach ($locations as $loc): ?>
                <div class="info-card">
                    <h3><?= e($loc['name']) ?></h3>
                    <p><?= e($loc['address']) ?></p>
                    <p style="margin-top:8px;color:var(--ink);font-weight:600;">Режим работы: <?= e($loc['hours']) ?></p>
                </div>
            <?php endforeach; ?>
        </div>
    </section>

    <div style="margin-top:36px;">
        <a href="/#fleet" class="btn btn-primary">Выбрать автомобиль <svg><use href="#icon-arrow"/></svg></a>
    </div>
</div>

<?php require __DIR__ . '/../app/views/footer.php'; ?>

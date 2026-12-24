<?php
declare(strict_types=1);

http_response_code(404);
require_once __DIR__ . '/../app/functions.php';

$pageTitle = 'Страница не найдена (404) — CityDriveTech';
require __DIR__ . '/../app/views/header.php';
?>

<section class="container">
    <div class="state-card">
        <h1>404</h1>
        <p>Запрошенная страница или автомобиль не найдены. Возможно, ссылка устарела или запись была снята с публикации.</p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
            <a href="/" class="btn btn-primary">На главную</a>
            <a href="/search.php" class="btn btn-outline">Поиск по каталогу</a>
        </div>
    </div>
</section>

<?php require __DIR__ . '/../app/views/footer.php'; ?>

<?php
declare(strict_types=1);

require_once __DIR__ . '/../functions.php';

$pageTitle = $pageTitle ?? 'CityDriveTech — аренда премиальных автомобилей в Москве';
$pageDescription = $pageDescription ?? 'Учебный сервис аренды премиальных автомобилей CityDriveTech: каталог с фильтрацией, онлайн-бронирование через MariaDB и панель администратора.';
$activeNav = $activeNav ?? '';
$authUser = null;
try {
    $authUser = current_user();
} catch (Throwable $e) {
    $authUser = null;
}
$flash = pop_flash();
$csrf = csrf_token();
?>
<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= e($pageTitle) ?></title>
    <meta name="description" content="<?= e($pageDescription) ?>">
    <link rel="stylesheet" href="/assets/style.css?v=2">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
</head>
<body>
<svg class="sprite" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <symbol id="icon-pin" viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></symbol>
    <symbol id="icon-cal" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4"/></symbol>
    <symbol id="icon-heart" viewBox="0 0 24 24"><path d="M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z"/></symbol>
    <symbol id="icon-user" viewBox="0 0 24 24"><circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></symbol>
    <symbol id="icon-arrow" viewBox="0 0 24 24"><path d="M3 12h18m-7-7 7 7-7 7"/></symbol>
    <symbol id="icon-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></symbol>
    <symbol id="icon-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></symbol>
    <symbol id="icon-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
    <symbol id="icon-shield" viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></symbol>
    <symbol id="icon-gauge" viewBox="0 0 24 24"><path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></symbol>
</svg>

<header class="site-header">
    <div class="wrap header-inner">
        <a class="logo" href="/" aria-label="CityDriveTech — на главную">
            <span class="logo-mark" aria-hidden="true"></span>
            <span class="logo-word">CityDrive<span>Tech</span></span>
        </a>

        <nav class="site-nav" id="siteNav" aria-label="Основная навигация">
            <a href="/#fleet" class="<?= $activeNav === 'fleet' ? 'is-current' : '' ?>">Автопарк</a>
            <a href="/search.php" class="<?= $activeNav === 'search' ? 'is-current' : '' ?>">Поиск</a>
            <a href="/about.php" class="<?= $activeNav === 'about' ? 'is-current' : '' ?>">Условия</a>
            <a href="/bookings.php" class="<?= $activeNav === 'bookings' ? 'is-current' : '' ?>">Мои брони</a>
            <?php if ($authUser && ($authUser['role'] ?? '') === 'admin'): ?>
                <a href="/admin/index.php" class="nav-admin <?= $activeNav === 'admin' ? 'is-current' : '' ?>">Админка</a>
            <?php endif; ?>
        </nav>

        <div class="header-tools">
            <a href="/search.php" class="icon-btn" aria-label="Поиск по каталогу" title="Поиск">
                <svg><use href="#icon-search"/></svg>
            </a>
            <?php if ($authUser): ?>
                <div class="user-menu">
                    <span class="user-chip" title="<?= e($authUser['email']) ?>">
                        <svg><use href="#icon-user"/></svg>
                        <span><?= e($authUser['name']) ?></span>
                    </span>
                    <form method="post" action="/logout.php" class="inline-form">
                        <input type="hidden" name="csrf_token" value="<?= e($csrf) ?>">
                        <button type="submit" class="header-pill header-pill-ghost">Выход</button>
                    </form>
                </div>
            <?php else: ?>
                <a href="/login.php" class="header-pill">
                    <svg><use href="#icon-user"/></svg>
                    <span>Войти</span>
                </a>
            <?php endif; ?>
            <button type="button" class="icon-btn mobile-toggle" id="menuToggle" aria-label="Открыть меню" aria-expanded="false" aria-controls="siteNav">
                <svg><use href="#icon-menu"/></svg>
            </button>
        </div>
    </div>
</header>

<main id="main">
<?php if ($flash): ?>
    <div class="wrap flash-wrap">
        <div class="alert alert-<?= e($flash['type']) ?>" role="status">
            <?= e($flash['message']) ?>
        </div>
    </div>
<?php endif; ?>

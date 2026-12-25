<?php
declare(strict_types=1);

require_once __DIR__ . '/../functions.php';

$pageTitle = $pageTitle ?? 'CityDriveTech — аренда премиальных автомобилей в Москве';
$pageDescription = $pageDescription ?? 'Аренда премиальных спортивных автомобилей, суперкаров и внедорожников в Москве: Москва-Сити, Шереметьево, Внуково.';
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
    <script>
        (function(){
            try {
                var t = localStorage.getItem('cdtTheme');
                if (t === 'dark' || (!t && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    document.documentElement.setAttribute('data-theme', 'dark');
                } else {
                    document.documentElement.setAttribute('data-theme', 'light');
                }
            } catch (e) {}
        })();
    </script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23090B0E'/%3E%3Cg transform='skewX(-20) translate(8,10)'%3E%3Crect width='4' height='12' fill='%23FA5A1F'/%3E%3Crect x='7' width='5' height='12' fill='%23FA5A1F'/%3E%3Crect x='15' width='5' height='12' fill='%23FA5A1F'/%3E%3C/g%3E%3C/svg%3E">
    <link rel="stylesheet" href="/assets/style.css?v=7">
    <?php if (!empty($extraHeadHtml)) echo $extraHeadHtml . "\n"; ?>
</head>
<body<?= !empty($bodyClass) ? ' class="' . e((string)$bodyClass) . '"' : '' ?>>
<svg class="sprite" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <symbol id="icon-pin" viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></symbol>
    <symbol id="icon-cal" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4"/></symbol>
    <symbol id="icon-heart" viewBox="0 0 24 24"><path d="M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z"/></symbol>
    <symbol id="icon-user" viewBox="0 0 24 24"><circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></symbol>
    <symbol id="icon-arrow" viewBox="0 0 24 24"><path d="M3 12h18m-7-7 7 7-7 7"/></symbol>
    <symbol id="icon-arrow-up-right" viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8"/></symbol>
    <symbol id="icon-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></symbol>
    <symbol id="icon-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></symbol>
    <symbol id="icon-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
    <symbol id="icon-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></symbol>
    <symbol id="icon-moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></symbol>
    <symbol id="icon-check" viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></symbol>
    <symbol id="icon-alert" viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4m0 4h.01"/></symbol>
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
            <div class="theme-switch" role="group" aria-label="Тема оформления">
                <span class="theme-thumb" aria-hidden="true"></span>
                <button type="button" data-theme-set="light" aria-label="Светлая тема" title="Светлая тема">
                    <svg><use href="#icon-sun"/></svg>
                </button>
                <button type="button" data-theme-set="dark" aria-label="Тёмная тема" title="Тёмная тема">
                    <svg><use href="#icon-moon"/></svg>
                </button>
            </div>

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

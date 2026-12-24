</main>

<footer class="site-footer">
    <div class="wrap footer-inner">
        <div class="footer-brand">
            <a class="logo logo-sm" href="/">
                <span class="logo-mark" aria-hidden="true"></span>
                <span class="logo-word">CityDrive<span>Tech</span></span>
            </a>
            <p class="footer-note">Аренда премиальных автомобилей в Москве. Демонстрационный учебный проект команды 1 · 23ИСС2 (Ubuntu 24.04, nginx, PHP 8.3-FPM, MariaDB). Платежи и выдача машин не выполняются.</p>
        </div>
        <div class="footer-links">
            <a href="/#fleet">Автопарк</a>
            <a href="/search.php">Поиск</a>
            <a href="/about.php">Условия аренды</a>
            <a href="/bookings.php">Мои брони</a>
            <a href="/login.php">Вход</a>
        </div>
    </div>
</footer>

<dialog id="quickModal" class="sheet-modal" aria-label="Быстрое бронирование автомобиля">
    <div class="sheet-handle" aria-hidden="true"></div>
    <button type="button" class="modal-close" id="modalClose" aria-label="Закрыть">
        <svg><use href="#icon-close"/></svg>
    </button>
    <div id="modalBody" class="modal-body"></div>
</dialog>

<div id="toastStack" class="toast-stack" aria-live="polite" aria-atomic="true"></div>

<script src="/assets/app.js?v=3"></script>
</body>
</html>

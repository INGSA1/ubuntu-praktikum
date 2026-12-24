</main>

<footer class="site-footer">
    <div class="wrap footer-inner">
        <div class="footer-brand">
            <a class="logo logo-sm" href="/">
                <span class="logo-mark" aria-hidden="true"></span>
                <span class="logo-word">CityDrive<span>Tech</span></span>
            </a>
            <p class="footer-note">Учебный проект команды 1 · 23ИСС2 на чистой Ubuntu 24.04 (nginx + PHP 8.3-FPM + MariaDB). Тарифы демонстрационные, оплата и выдача машин не производятся.</p>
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

<dialog id="quickModal" class="sheet-modal" aria-label="Окно деталей автомобиля">
    <button type="button" class="modal-close" id="modalClose" aria-label="Закрыть">
        <svg><use href="#icon-close"/></svg>
    </button>
    <div id="modalBody" class="modal-body"></div>
</dialog>

<script src="/assets/app.js?v=2"></script>
</body>
</html>

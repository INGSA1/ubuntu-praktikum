(() => {
    const DAY_MS = 86400000;
    const money = n => Number(n).toLocaleString('ru-RU') + ' ₽';
    const dateRu = d => d ? d.split('-').reverse().join('.') : '';
    const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
    const iso = ms => new Date(ms).toISOString().slice(0, 10);

    // Toast Notification Stack
    const toastStack = document.getElementById('toastStack');
    function showToast(message) {
        if (!toastStack) return;
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = message;
        toastStack.appendChild(el);
        setTimeout(() => {
            el.classList.add('is-out');
            setTimeout(() => el.remove(), 220);
        }, 2800);
    }

    // Cosmos Theme Switcher (Ref 1463945321)
    document.querySelectorAll('[data-theme-set]').forEach(btn => {
        btn.addEventListener('click', () => {
            const theme = btn.dataset.themeSet === 'dark' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', theme);
            try {
                localStorage.setItem('cdtTheme', theme);
            } catch {}
            showToast(theme === 'dark' ? 'Включена тёмная тема' : 'Включена светлая тема');
        });
    });

    // Mobile navigation toggle
    const menuToggle = document.getElementById('menuToggle');
    const siteNav = document.getElementById('siteNav');
    if (menuToggle && siteNav) {
        menuToggle.addEventListener('click', () => {
            const open = siteNav.classList.toggle('is-open');
            menuToggle.setAttribute('aria-expanded', String(open));
        });
    }

    // Sliding Pill Indicator for Segmented Tabs (Airbnb Ref 1382587954)
    function initTabIndicators() {
        document.querySelectorAll('.filter-pills').forEach(group => {
            let indicator = group.querySelector('.tab-indicator');
            if (!indicator) {
                indicator = document.createElement('span');
                indicator.className = 'tab-indicator';
                indicator.setAttribute('aria-hidden', 'true');
                group.prepend(indicator);
            }
            group.classList.add('has-indicator');

            const moveTo = target => {
                if (!target) {
                    indicator.style.opacity = '0';
                    return;
                }
                indicator.style.width = `${target.offsetWidth}px`;
                indicator.style.transform = `translateX(${target.offsetLeft}px)`;
                indicator.style.opacity = '1';
            };

            const active = group.querySelector('.pill.is-active');
            requestAnimationFrame(() => moveTo(active));
            group._moveIndicator = moveTo;
        });
    }
    initTabIndicators();
    window.addEventListener('resize', () => {
        document.querySelectorAll('.filter-pills').forEach(g => {
            if (typeof g._moveIndicator === 'function') {
                g._moveIndicator(g.querySelector('.pill.is-active'));
            }
        });
    });

    // Favorites in localStorage + Live Toolbar Filter
    const loadFavs = () => {
        try {
            const raw = JSON.parse(localStorage.getItem('cdtFav') || '[]');
            return Array.isArray(raw) ? raw.map(Number) : [];
        } catch {
            return [];
        }
    };
    let favs = loadFavs();
    let onlyFavs = false;

    function syncFavUI() {
        document.querySelectorAll('.fav-btn[data-fav-id]').forEach(btn => {
            const id = Number(btn.dataset.favId);
            const active = favs.includes(id);
            btn.classList.toggle('is-on', active);
            btn.setAttribute('aria-pressed', String(active));
        });
        const favCountEl = document.getElementById('favFilterCount');
        if (favCountEl) favCountEl.textContent = String(favs.length);
        const favFilterBtn = document.getElementById('favFilterBtn');
        if (favFilterBtn) {
            favFilterBtn.classList.toggle('is-active', onlyFavs);
            favFilterBtn.setAttribute('aria-pressed', String(onlyFavs));
        }
        document.querySelectorAll('.car-card[data-car-id]').forEach(card => {
            const id = Number(card.dataset.carId);
            card.style.display = (!onlyFavs || favs.includes(id)) ? '' : 'none';
        });
    }
    syncFavUI();

    document.addEventListener('click', e => {
        const favFilter = e.target.closest('#favFilterBtn');
        if (favFilter) {
            onlyFavs = !onlyFavs;
            syncFavUI();
            showToast(onlyFavs ? `Показано избранное (${favs.length})` : 'Показаны все автомобили страницы');
            return;
        }

        const favBtn = e.target.closest('.fav-btn[data-fav-id]');
        if (favBtn) {
            e.preventDefault();
            const id = Number(favBtn.dataset.favId);
            const added = !favs.includes(id);
            favs = added ? [...favs, id] : favs.filter(x => x !== id);
            try {
                localStorage.setItem('cdtFav', JSON.stringify(favs));
            } catch {}
            favBtn.classList.remove('is-pop');
            void favBtn.offsetWidth;
            favBtn.classList.add('is-pop');
            syncFavUI();
            showToast(added ? 'Добавлено в избранное' : 'Удалено из избранного');
            return;
        }

        const hubBtn = e.target.closest('.hub-pill[data-hub-id]');
        if (hubBtn) {
            const hubId = hubBtn.dataset.hubId;
            document.querySelectorAll('.hub-pill[data-hub-id]').forEach(p => p.classList.toggle('is-selected', p === hubBtn));
            const sel = document.getElementById('availPlace');
            if (sel) {
                sel.value = hubId;
                showToast(`Пункт выдачи: ${hubBtn.textContent.trim()}`);
            }
            return;
        }

        const quickBtn = e.target.closest('[data-quick-car]');
        if (quickBtn) {
            e.preventDefault();
            try {
                const car = JSON.parse(quickBtn.dataset.quickCar);
                showQuickBook(car, quickBtn);
            } catch {}
        }
    });

    // Live AJAX Category Tabs, Sort & Pagination with Skeleton Shimmer (Airbnb 1382587954)
    function renderSkeletons(count = 6) {
        return `<div class="car-grid">${Array.from({ length: count }).map(() => `
            <div class="skeleton-card" aria-hidden="true">
                <div class="sk-box sk-media"></div>
                <div class="sk-body">
                    <div class="sk-box sk-line w-65"></div>
                    <div class="sk-box sk-line w-45"></div>
                    <div class="sk-box sk-line w-full"></div>
                    <div class="sk-box sk-foot"></div>
                </div>
            </div>
        `).join('')}</div>`;
    }

    async function loadFleetAjax(url, pushHistory = true) {
        const container = document.getElementById('fleetResults');
        if (!container) {
            window.location.href = url;
            return;
        }
        const skeletonWrap = document.createElement('div');
        skeletonWrap.innerHTML = renderSkeletons(6);
        container.replaceChildren(skeletonWrap.firstElementChild);

        try {
            const [res] = await Promise.all([
                fetch(url, { headers: { 'X-Requested-With': 'fetch' } }),
                new Promise(r => setTimeout(r, 170))
            ]);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const html = await res.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const nextResults = doc.getElementById('fleetResults');
            const nextCount = doc.getElementById('fleetCount');
            const nextMeta = doc.getElementById('fleetMeta');

            if (!nextResults) {
                window.location.href = url;
                return;
            }
            container.innerHTML = nextResults.innerHTML;
            if (nextCount && document.getElementById('fleetCount')) {
                document.getElementById('fleetCount').textContent = nextCount.textContent;
            }
            if (nextMeta && document.getElementById('fleetMeta')) {
                document.getElementById('fleetMeta').textContent = nextMeta.textContent;
            }
            if (pushHistory) {
                history.pushState({ fleet: true }, '', url);
            }
            onlyFavs = false;
            syncFavUI();
            initTabIndicators();
        } catch {
            window.location.href = url;
        }
    }

    document.addEventListener('click', e => {
        const tabLink = e.target.closest('.filter-pills a.pill');
        if (tabLink && document.getElementById('fleetResults') && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
            e.preventDefault();
            const group = tabLink.closest('.filter-pills');
            group.querySelectorAll('.pill').forEach(p => {
                p.classList.toggle('is-active', p === tabLink);
                p.setAttribute('aria-selected', String(p === tabLink));
            });
            if (typeof group._moveIndicator === 'function') group._moveIndicator(tabLink);
            loadFleetAjax(tabLink.getAttribute('href'));
            return;
        }

        const pageLink = e.target.closest('#fleetResults .pagination a.page-link');
        if (pageLink && document.getElementById('fleetResults') && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
            e.preventDefault();
            loadFleetAjax(pageLink.getAttribute('href'));
            document.getElementById('fleet')?.scrollIntoView({ behavior: 'smooth' });
        }
    });

    const sortSelect = document.getElementById('fleetSort');
    if (sortSelect && document.getElementById('fleetResults')) {
        sortSelect.addEventListener('change', () => {
            const url = new URL(window.location.href);
            url.searchParams.set('sort', sortSelect.value);
            url.searchParams.set('page', '1');
            url.hash = 'fleet';
            loadFleetAjax(url.pathname + url.search + url.hash);
        });
    }

    window.addEventListener('popstate', () => {
        if (document.getElementById('fleetResults')) {
            loadFleetAjax(window.location.href, false);
        }
    });

    // Modal Sheet (Plasma 1316930259 / Peaks 1918155452) with focus restore
    const modal = document.getElementById('quickModal');
    const modalBody = document.getElementById('modalBody');
    const modalClose = document.getElementById('modalClose');
    let lastTrigger = null;

    function openModal(html, trigger = null) {
        if (!modal || !modalBody) return;
        lastTrigger = trigger || document.activeElement;
        modalBody.innerHTML = html;
        if (!modal.open) modal.showModal();
        modal.scrollTop = 0;
    }

    function closeModal() {
        if (modal?.open) modal.close();
    }

    modalClose?.addEventListener('click', closeModal);
    modal?.addEventListener('click', e => {
        if (e.target === modal) closeModal();
    });
    modal?.addEventListener('close', () => {
        if (lastTrigger && typeof lastTrigger.focus === 'function') {
            lastTrigger.focus({ preventScroll: true });
        }
        lastTrigger = null;
    });

    // Date range helper
    function bindDateRange(startEl, endEl, onUpdate) {
        if (!startEl || !endEl) return;
        const update = () => {
            if (!startEl.value) return;
            const startMs = Date.parse(startEl.value + 'T00:00:00Z');
            if (Number.isNaN(startMs)) return;
            endEl.min = iso(startMs + DAY_MS);
            endEl.max = iso(startMs + 30 * DAY_MS);
            if (!endEl.value || endEl.value < endEl.min || endEl.value > endEl.max) {
                endEl.value = endEl.min;
            }
            if (typeof onUpdate === 'function') onUpdate();
        };
        startEl.addEventListener('change', update);
        endEl.addEventListener('change', () => {
            if (typeof onUpdate === 'function') onUpdate();
        });
        update();
    }

    // Car detail page live price estimate
    const detailStart = document.getElementById('detailStart');
    const detailEnd = document.getElementById('detailEnd');
    const detailEstimate = document.getElementById('detailEstimate');
    if (detailStart && detailEnd && detailEstimate) {
        const rate = Number(detailEstimate.dataset.rate || 0);
        const calc = () => {
            const s = Date.parse(detailStart.value + 'T00:00:00Z');
            const e = Date.parse(detailEnd.value + 'T00:00:00Z');
            const days = Math.max(1, Math.round((e - s) / DAY_MS));
            detailEstimate.innerHTML = `<span>${money(rate)} × ${days} сут.</span><strong class="mono">${money(rate * days)}</strong>`;
        };
        bindDateRange(detailStart, detailEnd, calc);
    }

    // Sync hero hub pills with booking bar select
    const availPlace = document.getElementById('availPlace');
    if (availPlace) {
        availPlace.addEventListener('change', () => {
            document.querySelectorAll('.hub-pill[data-hub-id]').forEach(p => {
                p.classList.toggle('is-selected', p.dataset.hubId === availPlace.value);
            });
        });
    }

    // Home page availability check via /api.php
    const availForm = document.getElementById('availabilityForm');
    const availStart = document.getElementById('availStart');
    const availEnd = document.getElementById('availEnd');
    const statusBar = document.getElementById('availabilityStatus');

    if (availStart && availEnd) {
        bindDateRange(availStart, availEnd);
    }

    function getLocationOptions() {
        if (availPlace && availPlace.options.length) {
            return Array.from(availPlace.options).map(o => ({ id: Number(o.value), name: o.text }));
        }
        return [
            { id: 1, name: 'Москва-Сити' },
            { id: 2, name: 'Шереметьево' },
            { id: 3, name: 'Внуково' }
        ];
    }

    async function apiCall(action, payload = {}) {
        const res = await fetch('/api.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-Token': document.getElementById('city-app')?.dataset.csrf || '' },
            body: JSON.stringify({ action, ...payload })
        });
        const data = await res.json().catch(() => ({ error: 'Не удалось прочитать ответ сервера.' }));
        if (res.status === 401 && action === 'book') {
            window.location.assign('/login.php');
            throw new Error('Переход ко входу…');
        }
        if (!res.ok || data.error) {
            throw new Error(data.error || 'Ошибка сервера.');
        }
        return data;
    }

    function currentDays(from, to) {
        const s = Date.parse(from + 'T00:00:00Z');
        const e = Date.parse(to + 'T00:00:00Z');
        return Math.max(1, Math.round((e - s) / DAY_MS));
    }

    function showQuickBook(car, trigger) {
        const today = iso(Date.now());
        const fromInit = availStart?.value || iso(Date.now() + DAY_MS);
        const toInit = availEnd?.value || iso(Date.now() + 4 * DAY_MS);
        const locs = getLocationOptions();
        const selectedLoc = availPlace ? Number(availPlace.value) : locs[0].id;

        openModal(
            `<div class="modal-split">
                <div class="modal-visual">
                    <img src="${esc(car.image_url)}" alt="${esc(car.name)}">
                    <div class="modal-visual-overlay">
                        <span class="car-badge-inline">${esc(car.category)}</span>
                        <h3>${esc(car.name)}</h3>
                        <p class="modal-visual-specs">${esc(car.hp)} л. с. · ${esc(car.acceleration || '—')} · ${esc(car.transmission)}</p>
                    </div>
                </div>
                <div class="modal-config">
                    <h4>Конфигуратор брони</h4>
                    <div class="field">
                        <label for="qbPlace">Пункт выдачи</label>
                        <select id="qbPlace">
                            ${locs.map(l => `<option value="${l.id}" ${l.id === selectedLoc ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="field-row">
                        <div class="field">
                            <label for="qbStart">Получение</label>
                            <input type="date" id="qbStart" min="${today}" value="${esc(fromInit)}">
                        </div>
                        <div class="field">
                            <label for="qbEnd">Возврат</label>
                            <input type="date" id="qbEnd" min="${today}" value="${esc(toInit)}">
                        </div>
                    </div>
                    <div class="modal-summary" id="qbSummary"></div>
                    <div class="modal-actions">
                        <button type="button" class="btn btn-primary btn-block" id="quickBookConfirm">${document.getElementById('city-app')?.dataset.account === '1' ? 'Подтвердить демо-бронь' : 'Войти и продолжить'}</button>
                        <a class="btn btn-outline btn-block" href="/car.php?id=${Number(car.id)}">Открыть карточку автомобиля</a>
                    </div>
                    <p class="muted-note" id="quickBookError" role="alert"></p>
                </div>
            </div>`,
            trigger
        );

        const qbPlace = document.getElementById('qbPlace');
        const qbStart = document.getElementById('qbStart');
        const qbEnd = document.getElementById('qbEnd');
        const qbSummary = document.getElementById('qbSummary');
        const updateSummary = () => {
            const d = currentDays(qbStart.value, qbEnd.value);
            qbSummary.innerHTML = `<span>${money(car.rate)} × ${d} сут.</span><strong class="mono">${money(d * Number(car.rate))}</strong>`;
        };
        bindDateRange(qbStart, qbEnd, updateSummary);

        const confirmBtn = document.getElementById('quickBookConfirm');
        const errBox = document.getElementById('quickBookError');
        confirmBtn?.addEventListener('click', async () => {
            confirmBtn.disabled = true;
            if (errBox) errBox.textContent = '';
            try {
                const res = await apiCall('book', {
                    car_id: Number(car.id),
                    location_id: Number(qbPlace.value),
                    from: qbStart.value,
                    to: qbEnd.value
                });
                openModal(
                    `<div class="modal-success">
                        <div class="check-circle"><svg><use href="#icon-check"/></svg></div>
                        <h3>Бронь №${Number(res.id)} оформлена</h3>
                        <p>${esc(res.car)} · ${esc(res.location)}<br><span class="mono">${dateRu(qbStart.value)} — ${dateRu(qbEnd.value)} (${Number(res.days)} сут.)</span></p>
                        <div class="modal-summary">
                            <span>Итого (демо)</span>
                            <strong class="mono">${money(res.total)}</strong>
                        </div>
                        <div class="modal-actions">
                            <a class="btn btn-primary btn-block" href="/bookings.php">Перейти в «Мои брони»</a>
                            <button type="button" class="btn btn-outline btn-block" id="quickBookDone">Продолжить просмотр</button>
                        </div>
                    </div>`
                );
                document.getElementById('quickBookDone')?.addEventListener('click', closeModal);
                showToast(`Бронь №${Number(res.id)} создана`);
            } catch (err) {
                confirmBtn.disabled = false;
                if (errBox) errBox.textContent = err.message;
            }
        });
    }

    if (availForm) {
        availForm.addEventListener('submit', async e => {
            e.preventDefault();
            if (!availForm.reportValidity()) return;
            try {
                const data = await apiCall('search', {
                    from: availStart.value,
                    to: availEnd.value,
                    location_id: Number(availPlace.value)
                });
                const busyIds = (data.busy || []).map(Number);
                let busyShown = 0;
                document.querySelectorAll('.car-card[data-car-id]').forEach(card => {
                    const id = Number(card.dataset.carId);
                    const isBusy = busyIds.includes(id);
                    card.classList.toggle('is-busy', isBusy);
                    if (isBusy) busyShown++;
                });
                const placeName = availPlace.options[availPlace.selectedIndex]?.text || '';
                const days = currentDays(availStart.value, availEnd.value);
                const msg = busyShown > 0
                    ? `Занято на этой странице: ${busyShown}.`
                    : 'Все показанные модели свободны на выбранные даты.';
                if (statusBar) {
                    statusBar.innerHTML = `<span>${esc(placeName)} · <span class="mono">${dateRu(availStart.value)} — ${dateRu(availEnd.value)}</span> (${days} сут.) · ${msg}</span> <button type="button" id="resetAvail">Сбросить</button>`;
                    document.getElementById('resetAvail')?.addEventListener('click', () => {
                        document.querySelectorAll('.car-card.is-busy').forEach(c => c.classList.remove('is-busy'));
                        statusBar.innerHTML = '';
                    });
                }
                showToast(msg);
                document.getElementById('fleet')?.scrollIntoView({ behavior: 'smooth' });
            } catch (err) {
                openModal(`<div class="modal-success"><h3>Ошибка проверки</h3><p>${esc(err.message)}</p></div>`);
            }
        });
    }

    // Custom destructive confirmation dialog (replaces native window.confirm)
    const confirmModal = document.getElementById('confirmModal');
    const confirmTitle = document.getElementById('confirmTitle');
    const confirmMessage = document.getElementById('confirmMessage');
    const confirmCancel = document.getElementById('confirmCancel');
    const confirmOk = document.getElementById('confirmOk');
    let pendingForm = null;
    let pendingTrigger = null;

    function closeConfirm() {
        pendingForm = null;
        if (confirmModal?.open) confirmModal.close();
    }

    confirmCancel?.addEventListener('click', closeConfirm);
    confirmModal?.addEventListener('click', e => {
        if (e.target === confirmModal) closeConfirm();
    });
    confirmModal?.addEventListener('close', () => {
        pendingForm = null;
        if (pendingTrigger && typeof pendingTrigger.focus === 'function') {
            pendingTrigger.focus({ preventScroll: true });
        }
        pendingTrigger = null;
    });
    confirmOk?.addEventListener('click', () => {
        if (!pendingForm) return;
        const formToSubmit = pendingForm;
        pendingForm = null;
        pendingTrigger = null;
        if (confirmModal?.open) confirmModal.close();
        formToSubmit.dataset.confirmed = '1';
        formToSubmit.submit();
    });

    document.addEventListener('submit', e => {
        const form = e.target.closest('form[data-confirm]');
        if (!form || form.dataset.confirmed === '1') return;
        e.preventDefault();
        if (!confirmModal) return;

        pendingForm = form;
        pendingTrigger = e.submitter || document.activeElement;
        if (confirmTitle) confirmTitle.textContent = form.dataset.confirmTitle || 'Подтвердите действие';
        if (confirmMessage) confirmMessage.textContent = form.dataset.confirm || '';
        if (confirmOk) confirmOk.textContent = form.dataset.confirmOk || 'Подтвердить';
        if (!confirmModal.open) confirmModal.showModal();
        confirmCancel?.focus({ preventScroll: true });
    });

    // Hidden mini-game (zero visible UI & zero image requests until triggered)
    let flappyCleanup = null;
    const EGG_TAPS_KEY = 'cdtEggTaps';
    const EGG_BEST_KEY = 'cdtFlappyBest';
    const EGG_WORDS = ['flappy', 'самолет', 'самолёт', 'полет', 'полёт'];
    let keyBuffer = '';

    function readBest() {
        try { return Math.max(0, parseInt(localStorage.getItem(EGG_BEST_KEY) || '0', 10) || 0); }
        catch { return 0; }
    }

    function writeBest(score) {
        try { localStorage.setItem(EGG_BEST_KEY, String(score)); } catch {}
    }

    function launchFlappy() {
        if (!modal || !modalBody) return;
        if (flappyCleanup) { flappyCleanup(); flappyCleanup = null; }

        let best = readBest();
        openModal(`
            <div class="flappy-wrap">
                <div class="flappy-head">
                    <h3 class="flappy-title">SkyDrive</h3>
                    <div class="flappy-stats">
                        <span>Счёт: <strong id="flappyScore">0</strong></span>
                        <span>Рекорд: <strong id="flappyBest">${best}</strong></span>
                    </div>
                </div>
                <canvas id="flappyCanvas" class="flappy-canvas" width="440" height="540" aria-label="Мини-игра"></canvas>
                <div class="flappy-foot">
                    <span>Пробел / ↑ / клик — взлёт</span>
                    <button type="button" class="btn btn-outline btn-sm" id="flappyRestart">Заново</button>
                </div>
            </div>
        `);

        const canvas = document.getElementById('flappyCanvas');
        const scoreEl = document.getElementById('flappyScore');
        const bestEl = document.getElementById('flappyBest');
        const restartBtn = document.getElementById('flappyRestart');
        if (!canvas) return;

        const W = 440, H = 540, GROUND_H = 62;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        // Load sprite ONLY after secret trigger
        const sprite = new Image();
        let spriteReady = false;
        sprite.onload = () => { spriteReady = true; };
        sprite.src = '/assets/secret-plane.png';

        const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';

        let state = 'ready'; // ready | play | over
        let score = 0;
        let rafId = 0;
        let lastTs = 0;
        let groundScroll = 0;
        let spawnTimer = 0;
        let clouds = [
            { x: 60, y: 80, r: 22 }, { x: 220, y: 125, r: 28 },
            { x: 370, y: 70, r: 19 }, { x: 470, y: 155, r: 24 }
        ];
        const plane = { x: 112, y: 230, vy: 0, w: 68, h: 72 };
        let pipes = [];
        const GRAVITY = 1220;
        const FLAP_V = -390;
        const PIPE_W = 64;
        const GAP_H = 166;
        const SPEED = 175;

        function resetGame() {
            state = 'ready';
            score = 0;
            plane.y = 230;
            plane.vy = 0;
            pipes = [];
            spawnTimer = 0.25;
            if (scoreEl) scoreEl.textContent = '0';
        }

        function flap() {
            if (state === 'ready') {
                state = 'play';
                plane.vy = FLAP_V;
                spawnTimer = 0.9;
            } else if (state === 'play') {
                plane.vy = FLAP_V;
            } else if (state === 'over') {
                resetGame();
                state = 'play';
                plane.vy = FLAP_V;
                spawnTimer = 0.9;
            }
        }

        function spawnPipe() {
            const minTop = 58;
            const maxTop = H - GROUND_H - GAP_H - 58;
            const topH = Math.round(minTop + Math.random() * (maxTop - minTop));
            pipes.push({ x: W + 16, topH, passed: false });
        }

        function hitTest() {
            // Forgiving inner hitbox so near-misses feel fair
            const hbX = plane.x - 19;
            const hbY = plane.y - 16;
            const hbW = 42;
            const hbH = 34;
            if (hbY + hbH >= H - GROUND_H || hbY <= -6) return true;
            for (const p of pipes) {
                if (hbX + hbW > p.x + 2 && hbX < p.x + PIPE_W - 2) {
                    if (hbY < p.topH || hbY + hbH > p.topH + GAP_H) return true;
                }
            }
            return false;
        }

        function update(dt) {
            const darkFactor = state === 'over' ? 0 : 1;
            groundScroll = (groundScroll + SPEED * dt * darkFactor * (state === 'ready' ? 0.45 : 1)) % 36;
            clouds.forEach(c => {
                c.x -= (20 + c.r * 0.4) * dt * (state === 'over' ? 0.15 : 1);
                if (c.x < -60) c.x = W + 60;
            });

            if (state === 'ready') {
                plane.y = 225 + Math.sin(performance.now() / 260) * 10;
                return;
            }
            if (state === 'over') return;

            plane.vy = Math.min(plane.vy + GRAVITY * dt, 620);
            plane.y += plane.vy * dt;

            spawnTimer -= dt;
            if (spawnTimer <= 0) {
                spawnPipe();
                spawnTimer = 1.65;
            }

            for (const p of pipes) {
                p.x -= SPEED * dt;
                if (!p.passed && p.x + PIPE_W < plane.x - 10) {
                    p.passed = true;
                    score++;
                    if (scoreEl) scoreEl.textContent = String(score);
                    if (score > best) {
                        best = score;
                        writeBest(best);
                        if (bestEl) bestEl.textContent = String(best);
                    }
                }
            }
            pipes = pipes.filter(p => p.x + PIPE_W > -20);

            if (hitTest()) {
                state = 'over';
            }
        }

        function drawSky(dark) {
            const grad = ctx.createLinearGradient(0, 0, 0, H - GROUND_H);
            if (dark) {
                grad.addColorStop(0, '#0D131B');
                grad.addColorStop(1, '#1D2838');
            } else {
                grad.addColorStop(0, '#88C8F2');
                grad.addColorStop(1, '#DCEEFF');
            }
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, W, H - GROUND_H);

            ctx.fillStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.85)';
            for (const c of clouds) {
                ctx.beginPath();
                ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
                ctx.arc(c.x + c.r * 0.85, c.y + 4, c.r * 0.72, 0, Math.PI * 2);
                ctx.arc(c.x - c.r * 0.8, c.y + 6, c.r * 0.65, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        function drawPipes(dark) {
            const body = dark ? '#1B222C' : '#11151B';
            const edge = '#FA5A1F';
            const capH = 18;
            for (const p of pipes) {
                // Top pipe
                ctx.fillStyle = body;
                ctx.fillRect(p.x + 4, 0, PIPE_W - 8, Math.max(0, p.topH - capH));
                ctx.fillStyle = edge;
                ctx.fillRect(p.x, p.topH - capH, PIPE_W, capH);
                ctx.fillStyle = 'rgba(255,255,255,0.18)';
                ctx.fillRect(p.x + 8, 0, 6, Math.max(0, p.topH - capH));
                // Bottom pipe
                const by = p.topH + GAP_H;
                ctx.fillStyle = body;
                ctx.fillRect(p.x + 4, by + capH, PIPE_W - 8, H - GROUND_H - by - capH);
                ctx.fillStyle = edge;
                ctx.fillRect(p.x, by, PIPE_W, capH);
                ctx.fillStyle = 'rgba(255,255,255,0.18)';
                ctx.fillRect(p.x + 8, by + capH, 6, H - GROUND_H - by - capH);
            }
        }

        function drawGround(dark) {
            const gy = H - GROUND_H;
            ctx.fillStyle = '#FA5A1F';
            ctx.fillRect(0, gy, W, 6);
            ctx.fillStyle = dark ? '#0F1318' : '#1A2029';
            ctx.fillRect(0, gy + 6, W, GROUND_H - 6);
            ctx.fillStyle = dark ? '#242C38' : '#2C3442';
            for (let x = -groundScroll; x < W + 36; x += 36) {
                ctx.fillRect(x, gy + 16, 18, 8);
            }
        }

        function drawPlane() {
            const angle = state === 'ready'
                ? Math.sin(performance.now() / 260) * 0.08
                : Math.max(-0.42, Math.min(0.68, plane.vy / 650));
            ctx.save();
            ctx.translate(plane.x, plane.y);
            ctx.rotate(angle);
            if (spriteReady) {
                ctx.drawImage(sprite, -plane.w / 2, -plane.h / 2 - 2, plane.w, plane.h);
            } else {
                ctx.fillStyle = '#FA5A1F';
                ctx.beginPath();
                ctx.ellipse(0, 0, 24, 14, 0, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        function drawOverlay(dark) {
            ctx.textAlign = 'center';
            if (state === 'play') {
                ctx.font = '800 38px Manrope, sans-serif';
                ctx.lineWidth = 5;
                ctx.strokeStyle = 'rgba(0,0,0,0.45)';
                ctx.strokeText(String(score), W / 2, 62);
                ctx.fillStyle = '#FFFFFF';
                ctx.fillText(String(score), W / 2, 62);
                return;
            }
            const cardBg = dark ? 'rgba(9,11,14,0.82)' : 'rgba(255,255,255,0.9)';
            const ink = dark ? '#F8FAFC' : '#11151B';
            ctx.fillStyle = cardBg;
            ctx.beginPath();
            ctx.roundRect(52, state === 'ready' ? 318 : 178, W - 104, state === 'ready' ? 92 : 148, 16);
            ctx.fill();
            ctx.fillStyle = ink;
            if (state === 'ready') {
                ctx.font = '800 18px Manrope, sans-serif';
                ctx.fillText('Нажми Пробел или кликни,', W / 2, 356);
                ctx.font = '600 15px Manrope, sans-serif';
                ctx.fillStyle = '#FA5A1F';
                ctx.fillText('чтобы взлететь', W / 2, 384);
            } else {
                ctx.font = '800 26px Manrope, sans-serif';
                ctx.fillText('Приземлились!', W / 2, 222);
                ctx.font = '700 17px Manrope, sans-serif';
                ctx.fillStyle = dark ? '#CBD5E1' : '#475569';
                ctx.fillText(`Счёт: ${score}  ·  Рекорд: ${best}`, W / 2, 256);
                ctx.font = '700 14px Manrope, sans-serif';
                ctx.fillStyle = '#FA5A1F';
                ctx.fillText('Клик / Пробел — лететь снова', W / 2, 294);
            }
        }

        function loop(ts) {
            if (!lastTs) lastTs = ts;
            const dt = Math.min((ts - lastTs) / 1000, 0.05);
            lastTs = ts;
            const dark = isDark();
            update(dt);
            drawSky(dark);
            drawPipes(dark);
            drawGround(dark);
            drawPlane();
            drawOverlay(dark);
            rafId = requestAnimationFrame(loop);
        }

        const onKeyDown = e => {
            if (!modal.open) return;
            if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
                e.preventDefault();
                flap();
            }
        };
        const onPointer = e => {
            e.preventDefault();
            flap();
        };
        const onRestart = () => { resetGame(); canvas.focus?.(); };
        const onClose = () => {
            if (flappyCleanup) { flappyCleanup(); flappyCleanup = null; }
        };

        document.addEventListener('keydown', onKeyDown);
        canvas.addEventListener('pointerdown', onPointer);
        restartBtn?.addEventListener('click', onRestart);
        modal.addEventListener('close', onClose, { once: true });

        flappyCleanup = () => {
            cancelAnimationFrame(rafId);
            document.removeEventListener('keydown', onKeyDown);
            canvas.removeEventListener('pointerdown', onPointer);
            restartBtn?.removeEventListener('click', onRestart);
            modal.removeEventListener('close', onClose);
        };

        rafId = requestAnimationFrame(loop);
    }

    // Trigger 1: 5 quick clicks/taps on any .logo within 3 seconds
    document.querySelectorAll('.logo').forEach(logo => {
        logo.addEventListener('click', e => {
            const now = Date.now();
            let taps = 0;
            let first = now;
            try {
                const raw = JSON.parse(sessionStorage.getItem(EGG_TAPS_KEY) || 'null');
                if (raw && now - raw.ts < 3000) {
                    taps = raw.count;
                    first = raw.ts;
                }
            } catch {}
            taps++;
            try { sessionStorage.setItem(EGG_TAPS_KEY, JSON.stringify({ count: taps, ts: first })); } catch {}

            const onHome = location.pathname === '/' || location.pathname === '/index.php';
            if (onHome) e.preventDefault();
            if (taps >= 5) {
                e.preventDefault();
                try { sessionStorage.removeItem(EGG_TAPS_KEY); } catch {}
                launchFlappy();
            }
        });
    });

    // Trigger 2: type "flappy" / "самолет" / "самолёт" / "полет" outside form inputs
    document.addEventListener('keydown', e => {
        if (modal?.open || confirmModal?.open) return;
        const tag = (e.target?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;
        if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
        keyBuffer = (keyBuffer + e.key.toLowerCase()).slice(-12);
        if (EGG_WORDS.some(w => keyBuffer.endsWith(w))) {
            keyBuffer = '';
            launchFlappy();
        }
    });
})();

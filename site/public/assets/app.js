(() => {
    const DAY_MS = 86400000;
    const money = n => Number(n).toLocaleString('ru-RU') + ' ₽';
    const dateRu = d => d ? d.split('-').reverse().join('.') : '';
    const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));

    // Mobile navigation toggle
    const menuToggle = document.getElementById('menuToggle');
    const siteNav = document.getElementById('siteNav');
    if (menuToggle && siteNav) {
        menuToggle.addEventListener('click', () => {
            const open = siteNav.classList.toggle('is-open');
            menuToggle.setAttribute('aria-expanded', String(open));
        });
    }

    // Modal sheet with focus restoration (Open UI Plasma/Peaks refs)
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

    // Favorites in localStorage
    const loadFavs = () => {
        try {
            const raw = JSON.parse(localStorage.getItem('cdtFav') || '[]');
            return Array.isArray(raw) ? raw.map(Number) : [];
        } catch {
            return [];
        }
    };
    let favs = loadFavs();

    function syncFavButtons() {
        document.querySelectorAll('.fav-btn[data-fav-id]').forEach(btn => {
            const id = Number(btn.dataset.favId);
            const active = favs.includes(id);
            btn.classList.toggle('is-on', active);
            btn.setAttribute('aria-pressed', String(active));
        });
    }
    syncFavButtons();

    document.addEventListener('click', e => {
        const favBtn = e.target.closest('.fav-btn[data-fav-id]');
        if (favBtn) {
            e.preventDefault();
            const id = Number(favBtn.dataset.favId);
            favs = favs.includes(id) ? favs.filter(x => x !== id) : [...favs, id];
            localStorage.setItem('cdtFav', JSON.stringify(favs));
            syncFavButtons();
            return;
        }

        const quickBtn = e.target.closest('[data-quick-car]');
        if (quickBtn) {
            e.preventDefault();
            try {
                const car = JSON.parse(quickBtn.dataset.quickCar);
                showQuickBook(car, quickBtn);
            } catch {
                // fallback to link navigation if JSON invalid
            }
        }
    });

    // Date range helper for availability form & car detail form
    function bindDateRange(startEl, endEl, onUpdate) {
        if (!startEl || !endEl) return;
        const iso = ms => new Date(ms).toISOString().slice(0, 10);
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
            detailEstimate.innerHTML = `<span>${money(rate)} × ${days} сут.</span><strong class="tabular">${money(rate * days)}</strong>`;
        };
        bindDateRange(detailStart, detailEnd, calc);
    }

    // Home page availability check via /api.php
    const availForm = document.getElementById('availabilityForm');
    const availStart = document.getElementById('availStart');
    const availEnd = document.getElementById('availEnd');
    const availPlace = document.getElementById('availPlace');
    const statusBar = document.getElementById('availabilityStatus');

    if (availStart && availEnd) {
        bindDateRange(availStart, availEnd);
    }

    async function apiCall(action, payload = {}) {
        const res = await fetch('/api.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ action, ...payload })
        });
        const data = await res.json().catch(() => ({ error: 'Не удалось прочитать ответ сервера.' }));
        if (!res.ok || data.error) {
            throw new Error(data.error || 'Ошибка сервера.');
        }
        return data;
    }

    function currentDays() {
        if (!availStart?.value || !availEnd?.value) return 3;
        const s = Date.parse(availStart.value + 'T00:00:00Z');
        const e = Date.parse(availEnd.value + 'T00:00:00Z');
        return Math.max(1, Math.round((e - s) / DAY_MS));
    }

    function showQuickBook(car, trigger) {
        const hasDates = availStart && availEnd && availPlace;
        const from = hasDates ? availStart.value : new Date(Date.now() + DAY_MS).toISOString().slice(0, 10);
        const to = hasDates ? availEnd.value : new Date(Date.now() + 4 * DAY_MS).toISOString().slice(0, 10);
        const placeId = hasDates ? Number(availPlace.value) : 1;
        const placeName = hasDates ? availPlace.options[availPlace.selectedIndex]?.text || 'Москва-Сити' : 'Москва-Сити';
        const days = Math.max(1, Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / DAY_MS));
        const total = days * Number(car.rate);

        openModal(
            `<img class="modal-hero-img" src="${esc(car.image_url)}" alt="${esc(car.name)}">
             <div class="modal-content">
                <h3>${esc(car.name)}</h3>
                <p class="modal-meta">${esc(car.category)} · ${esc(car.hp)} л. с. · ${esc(car.transmission)}</p>
                <p class="modal-meta">${esc(placeName)} · 12:00<br>${dateRu(from)} — ${dateRu(to)}</p>
                <div class="modal-summary">
                    <span>${money(car.rate)} × ${days} сут.</span>
                    <strong class="tabular">${money(total)}</strong>
                </div>
                <div class="modal-actions">
                    <button type="button" class="btn btn-primary btn-block" id="quickBookConfirm">Подтвердить демо-бронь</button>
                    <a class="btn btn-outline btn-block" href="/car.php?id=${Number(car.id)}">Открыть страницу автомобиля</a>
                </div>
                <p class="muted-note" id="quickBookError" role="alert"></p>
             </div>`,
            trigger
        );

        const confirmBtn = document.getElementById('quickBookConfirm');
        const errBox = document.getElementById('quickBookError');
        confirmBtn?.addEventListener('click', async () => {
            confirmBtn.disabled = true;
            if (errBox) errBox.textContent = '';
            try {
                const res = await apiCall('book', {
                    car_id: Number(car.id),
                    location_id: placeId,
                    from,
                    to
                });
                openModal(
                    `<div class="modal-content" style="padding-top:36px">
                        <h3>Бронь №${Number(res.id)} оформлена</h3>
                        <p class="modal-meta">${esc(res.car)} · ${esc(res.location)}<br>${dateRu(from)} — ${dateRu(to)} (${Number(res.days)} сут.)</p>
                        <div class="modal-summary">
                            <span>Итого (демо)</span>
                            <strong class="tabular">${money(res.total)}</strong>
                        </div>
                        <div class="modal-actions">
                            <a class="btn btn-primary btn-block" href="/bookings.php">Перейти в «Мои брони»</a>
                            <button type="button" class="btn btn-outline btn-block" id="quickBookDone">Продолжить просмотр</button>
                        </div>
                    </div>`
                );
                document.getElementById('quickBookDone')?.addEventListener('click', closeModal);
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
                if (statusBar) {
                    const placeName = availPlace.options[availPlace.selectedIndex]?.text || '';
                    const msg = busyShown > 0
                        ? `Занято на этой странице: ${busyShown}.`
                        : 'Все показанные автомобили свободны на выбранные даты.';
                    statusBar.innerHTML = `<span>${esc(placeName)} · ${dateRu(availStart.value)} — ${dateRu(availEnd.value)} (${currentDays()} сут.) · ${msg}</span> <button type="button" id="resetAvail">Сбросить</button>`;
                    document.getElementById('resetAvail')?.addEventListener('click', () => {
                        document.querySelectorAll('.car-card.is-busy').forEach(c => c.classList.remove('is-busy'));
                        statusBar.innerHTML = '';
                    });
                }
                document.getElementById('fleet')?.scrollIntoView({ behavior: 'smooth' });
            } catch (err) {
                openModal(`<div class="modal-content" style="padding-top:36px"><h3>Ошибка проверки</h3><p class="modal-meta">${esc(err.message)}</p></div>`);
            }
        });
    }

    // Confirm delete forms cleanly
    document.addEventListener('submit', e => {
        const form = e.target.closest('form[data-confirm]');
        if (form && !window.confirm(form.dataset.confirm)) {
            e.preventDefault();
        }
    });
})();

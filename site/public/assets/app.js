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
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ action, ...payload })
        });
        const data = await res.json().catch(() => ({ error: 'Не удалось прочитать ответ сервера.' }));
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
                        <button type="button" class="btn btn-primary btn-block" id="quickBookConfirm">Подтвердить демо-бронь</button>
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
})();

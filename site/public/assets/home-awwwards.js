/* CityDriveTech — Awwwards 6-Section Homepage (ES Module)
 * 1. Real Three.js r160 Ferrari 458 Italia 3D GLB Showroom (GLTFLoader + DRACOLoader + RoomEnvironment)
 * 2. GSAP + ScrollTrigger choreography across all 6 sections
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- Header scroll polish ---------------- */
const header = document.querySelector('.site-header');
if (header) {
    const syncHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 36);
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
}

/* ---------------- Hub selector shortcut in Section 05 ---------------- */
document.querySelectorAll('[data-select-hub]').forEach((btn) => {
    btn.addEventListener('click', () => {
        const hubId = btn.getAttribute('data-select-hub');
        const sel = document.getElementById('availPlace');
        if (sel && hubId) {
            sel.value = hubId;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        document.querySelectorAll('.hub-pill[data-hub-id]').forEach((pill) => {
            pill.classList.toggle('is-selected', pill.getAttribute('data-hub-id') === hubId);
        });
        const target = document.getElementById('sec-booking');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
});

/* ---------------- Section 02 Craft chapters ---------------- */
const chapters = Array.from(document.querySelectorAll('.aw-chapter'));
const craftImgs = Array.from(document.querySelectorAll('.aw-craft-img'));
const hudIdx = document.getElementById('awHudIdx');
const hudStat = document.getElementById('awHudStat');
const hudLabel = document.getElementById('awHudLabel');

function setCraftChapter(idx) {
    const safe = Math.max(0, Math.min(chapters.length - 1, idx));
    chapters.forEach((ch, i) => ch.classList.toggle('is-active', i === safe));
    craftImgs.forEach((im, i) => im.classList.toggle('is-active', i === safe));
    const active = chapters[safe];
    if (active) {
        if (hudIdx) hudIdx.textContent = `0${safe + 1} / 0${chapters.length}`;
        if (hudStat) hudStat.textContent = active.dataset.stat || '';
        if (hudLabel) hudLabel.textContent = active.dataset.label || '';
    }
}

chapters.forEach((ch, i) => {
    ch.addEventListener('click', () => setCraftChapter(i));
});

/* ---------------- Vertical Progress Rail ---------------- */
const railItems = Array.from(document.querySelectorAll('.aw-rail-item'));
const sections = Array.from(document.querySelectorAll('main > section[data-section]'));
if (railItems.length && sections.length && 'IntersectionObserver' in window) {
    const railObserver = new IntersectionObserver(
        (entries) => {
            const visible = entries
                .filter((e) => e.isIntersecting)
                .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
            if (!visible) return;
            const secId = visible.target.getAttribute('data-section');
            railItems.forEach((item) => {
                item.classList.toggle('is-active', item.getAttribute('data-rail') === secId);
            });
        },
        { threshold: [0.25, 0.5, 0.75], rootMargin: '-12% 0px -12% 0px' }
    );
    sections.forEach((s) => railObserver.observe(s));
}

/* ---------------- Real Three.js r160 Ferrari 458 Italia GLB Showroom ---------------- */
function initHero3D() {
    const canvas = document.getElementById('hero3dCanvas');
    if (!canvas) return;

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
        });
    } catch (err) {
        console.warn('WebGL unavailable:', err);
        return;
    }

    const getSize = () => ({
        w: Math.max(320, canvas.parentElement.clientWidth || window.innerWidth),
        h: Math.max(420, canvas.parentElement.clientHeight || window.innerHeight),
    });

    let size = getSize();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size.w, size.h, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;

    const scene = new THREE.Scene();

    // Realistic studio softbox reflections via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    pmremGenerator.dispose();

    const isMobile = size.w < 820;

    const camera = new THREE.PerspectiveCamera(36, size.w / size.h, 0.1, 100);
    const camPresets = {
        threeQuarter: isMobile
            ? { pos: [5.0, 1.9, 5.4], look: [0.0, 0.45, 0.0] }
            : { pos: [4.55, 1.48, 4.85], look: [-0.62, 0.56, 0.0] },
        profile: { pos: [5.7, 1.12, 0.35], look: [-0.35, 0.56, 0.0] },
        aerial:  { pos: [2.8, 4.3, 3.6],   look: [-0.35, 0.38, 0.0] },
    };
    const camTarget = new THREE.Vector3(...camPresets.threeQuarter.look);
    camera.position.set(...camPresets.threeQuarter.pos);
    camera.lookAt(camTarget);

    // Studio Lighting Rig
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(5, 8, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9ac3ff, 1.05);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    const bounceLight = new THREE.PointLight(0xffb48a, 0.75, 16);
    bounceLight.position.set(-3, 1.2, 4);
    scene.add(bounceLight);

    // Subtle dark radial studio floor disc + thin pedestal ring
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 512;
    floorCanvas.height = 512;
    const fctx = floorCanvas.getContext('2d');
    const grad = fctx.createRadialGradient(256, 256, 20, 256, 256, 250);
    grad.addColorStop(0, 'rgba(24, 29, 39, 0.96)');
    grad.addColorStop(0.55, 'rgba(13, 17, 24, 0.72)');
    grad.addColorStop(1, 'rgba(5, 6, 8, 0.0)');
    fctx.fillStyle = grad;
    fctx.fillRect(0, 0, 512, 512);

    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 16),
        new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(floorCanvas),
            transparent: true,
            depthWrite: false,
        })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.002;
    scene.add(floor);

    const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.95, 2.97, 96),
        new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.14,
            side: THREE.DoubleSide,
        })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.004;
    scene.add(ring);

    // PBR Materials matching Three.js official Ferrari showcase
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xb8140a,
        metalness: 0.92,
        roughness: 0.24,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
    });

    const detailsMaterial = new THREE.MeshStandardMaterial({
        color: 0x383e48,
        metalness: 0.92,
        roughness: 0.24,
    });

    const glassMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x0b0f16,
        metalness: 0.18,
        roughness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.78,
    });

    // Root turntable rig
    const carRig = new THREE.Group();
    carRig.position.set(0.0, isMobile ? -0.05 : 0.0, 0.0);
    // Iconic 3/4 side-front pose showing hood, sculpted side line, and forged wheels
    let targetRotY = -1.88;
    let curRotY = targetRotY;
    carRig.rotation.y = curRotY;
    scene.add(carRig);

    const wheels = [];
    const shadowTex = new THREE.TextureLoader().load('/assets/models/ferrari_ao.png');

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/assets/vendor/draco/');

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load(
        '/assets/models/ferrari.glb',
        (gltf) => {
            const carModel = gltf.scene.children[0];
            const setMat = (name, mat) => {
                const obj = carModel.getObjectByName(name);
                if (obj) obj.material = mat;
            };
            setMat('body', bodyMaterial);
            setMat('rim_fl', detailsMaterial);
            setMat('rim_fr', detailsMaterial);
            setMat('rim_rl', detailsMaterial);
            setMat('rim_rr', detailsMaterial);
            setMat('trim', detailsMaterial);
            setMat('glass', glassMaterial);

            ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].forEach((wn) => {
                const w = carModel.getObjectByName(wn);
                if (w) wheels.push(w);
            });

            // Ground contact AO shadow
            const shadowMesh = new THREE.Mesh(
                new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4),
                new THREE.MeshBasicMaterial({
                    map: shadowTex,
                    blending: THREE.MultiplyBlending,
                    toneMapped: false,
                    transparent: true,
                    depthWrite: false,
                })
            );
            shadowMesh.rotation.x = -Math.PI / 2;
            shadowMesh.position.y = 0.008;
            shadowMesh.renderOrder = 2;
            carModel.add(shadowMesh);

            carRig.add(carModel);
        },
        undefined,
        (err) => console.error('Failed to load ferrari.glb:', err)
    );

    // Interactive pointer drag with damping
    let isDragging = false;
    let lastX = 0;

    canvas.addEventListener('pointerdown', (e) => {
        isDragging = true;
        lastX = e.clientX;
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    });
    canvas.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        targetRotY += dx * 0.0085;
    });
    const stopDrag = () => { isDragging = false; };
    canvas.addEventListener('pointerup', stopDrag);
    canvas.addEventListener('pointercancel', stopDrag);

    // Paint swatches (GSAP smooth clearcoat color tween)
    const paintNameEl = document.getElementById('awPaintName');
    document.querySelectorAll('.aw-swatch[data-paint]').forEach((sw) => {
        sw.addEventListener('click', () => {
            const hex = sw.getAttribute('data-paint');
            const label = sw.getAttribute('data-paint-name') || '';
            document.querySelectorAll('.aw-swatch').forEach((b) => b.classList.toggle('is-active', b === sw));
            if (paintNameEl) paintNameEl.textContent = label;
            const nextCol = new THREE.Color(hex);
            if (window.gsap) {
                window.gsap.to(bodyMaterial.color, {
                    r: nextCol.r,
                    g: nextCol.g,
                    b: nextCol.b,
                    duration: 0.55,
                    ease: 'power2.out',
                });
            } else {
                bodyMaterial.color.copy(nextCol);
            }
        });
    });

    // Camera presets
    document.querySelectorAll('.aw-cam[data-cam]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const preset = camPresets[btn.getAttribute('data-cam')];
            if (!preset) return;
            document.querySelectorAll('.aw-cam').forEach((b) => b.classList.toggle('is-active', b === btn));
            if (window.gsap) {
                window.gsap.to(camera.position, {
                    x: preset.pos[0],
                    y: preset.pos[1],
                    z: preset.pos[2],
                    duration: 0.95,
                    ease: 'power3.inOut',
                });
                window.gsap.to(camTarget, {
                    x: preset.look[0],
                    y: preset.look[1],
                    z: preset.look[2],
                    duration: 0.95,
                    ease: 'power3.inOut',
                });
            } else {
                camera.position.set(...preset.pos);
                camTarget.set(...preset.look);
            }
        });
    });

    // Resize handling
    const onResize = () => {
        size = getSize();
        camera.aspect = size.w / size.h;
        camera.updateProjectionMatrix();
        renderer.setSize(size.w, size.h, false);
    };
    window.addEventListener('resize', onResize, { passive: true });

    // Render loop (pauses cleanly when Hero scrolls off-screen)
    let isVisible = true;
    let rafId = 0;
    const heroSec = document.getElementById('sec-hero');
    if (heroSec && 'IntersectionObserver' in window) {
        const obs = new IntersectionObserver((entries) => {
            isVisible = entries[0].isIntersecting;
            if (isVisible && !rafId) loop();
        }, { threshold: 0.02 });
        obs.observe(heroSec);
    }

    const clock = new THREE.Clock();
    function loop() {
        if (!isVisible) {
            rafId = 0;
            return;
        }
        rafId = requestAnimationFrame(loop);
        const dt = Math.min(clock.getDelta(), 0.05);
        if (!isDragging && !prefersReduced) {
            targetRotY += dt * 0.075;
            wheels.forEach((w) => {
                w.rotation.x -= dt * 0.45;
            });
        }
        curRotY += (targetRotY - curRotY) * 0.08;
        carRig.rotation.y = curRotY;
        camera.lookAt(camTarget);
        renderer.render(scene, camera);
    }
    loop();
}

/* ---------------- GSAP + ScrollTrigger Choreography ---------------- */
function initAnimations() {
    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    if (prefersReduced || !gsap) return;
    if (ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

    // Section 01 Hero entrance
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.from('.aw-eyebrow', { y: 18, opacity: 0, duration: 0.5 })
      .from('.aw-line > span', { yPercent: 110, duration: 0.8, stagger: 0.1 }, '-=0.28')
      .from('.aw-hero-lead', { y: 18, opacity: 0, duration: 0.55 }, '-=0.42')
      .from('.aw-hero-actions, .aw-hero-metrics, .aw-3d-panel', { y: 20, opacity: 0, duration: 0.55, stagger: 0.07 }, '-=0.35');

    // Numeric count-up on hero metrics
    document.querySelectorAll('.aw-metric strong[data-count]').forEach((el) => {
        const target = Number(el.getAttribute('data-count')) || 0;
        const prefix = el.getAttribute('data-prefix') || '';
        const state = { val: 0 };
        gsap.to(state, {
            val: target,
            duration: 1.25,
            delay: 0.3,
            ease: 'power2.out',
            onUpdate: () => {
                el.textContent = prefix + Math.round(state.val);
            },
        });
    });

    // Continuous ticker marquee
    const track = document.getElementById('awMarqueeTrack');
    if (track) {
        gsap.to(track, {
            xPercent: -50,
            duration: 28,
            ease: 'none',
            repeat: -1,
        });
    }

    if (!ScrollTrigger) return;

    // Section 02 Craft chapters activate on scroll
    chapters.forEach((ch, idx) => {
        ScrollTrigger.create({
            trigger: ch,
            start: 'top 62%',
            end: 'bottom 38%',
            onEnter: () => setCraftChapter(idx),
            onEnterBack: () => setCraftChapter(idx),
        });
    });

    // Section 03 Flagship reveal
    gsap.from('.aw-flagship-visual', {
        y: 32,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        scrollTrigger: { trigger: '#sec-booking', start: 'top 78%', once: true },
    });
    gsap.from('.aw-booking-console', {
        y: 32,
        opacity: 0,
        duration: 0.75,
        delay: 0.1,
        ease: 'power3.out',
        scrollTrigger: { trigger: '#sec-booking', start: 'top 78%', once: true },
    });

    // Section 04 Fleet cards stagger (and re-run after AJAX swaps)
    function animateCards() {
        const cards = document.querySelectorAll('#fleetResults .car-card');
        if (!cards.length) return;
        gsap.fromTo(
            cards,
            { y: 22, opacity: 0 },
            {
                y: 0,
                opacity: 1,
                duration: 0.48,
                stagger: 0.05,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
            }
        );
    }
    ScrollTrigger.create({
        trigger: '#fleet',
        start: 'top 80%',
        once: true,
        onEnter: animateCards,
    });
    const fleetResults = document.getElementById('fleetResults');
    if (fleetResults && 'MutationObserver' in window) {
        let timer;
        new MutationObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(animateCards, 60);
        }).observe(fleetResults, { childList: true });
    }

    // Section 05 Hubs architectural parallax + crisp card stagger
    const hubsImg = document.getElementById('awHubsParallax');
    if (hubsImg) {
        gsap.fromTo(
            hubsImg,
            { yPercent: -8 },
            {
                yPercent: 8,
                ease: 'none',
                scrollTrigger: {
                    trigger: '#sec-hubs',
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: true,
                },
            }
        );
    }
    gsap.from('.aw-hub-card', {
        y: 26,
        opacity: 0,
        duration: 0.45,
        stagger: 0.07,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '.aw-hub-grid', start: 'top 84%', once: true },
    });

    // Section 06 Finale reveal
    gsap.from('.aw-finale-cta, .aw-finale-faq', {
        y: 22,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '#faq', start: 'top 86%', once: true },
    });
}

initHero3D();
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAnimations, { once: true });
} else {
    initAnimations();
}

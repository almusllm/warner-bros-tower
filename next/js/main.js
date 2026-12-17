/* Warner Bros. Tower: page direction. */
const root = document.documentElement;
const still = root.classList.contains('still');
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// cache key for files that change between deploys, taken from this module's own URL
const V = new URL(import.meta.url).search;
const mobile = matchMedia('(max-width: 760px)').matches;
const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

/* ---------- the opening gets the connection to itself ----------
   Pictures further down the page (the presentation, the massing steps, the film's cover, the fallback
   still) start downloading once the opening has played, or as soon as the visitor scrolls near them,
   whichever comes first. Nothing on screen changes; the model just stops sharing the line on a phone. */
let openNow;
const opened = new Promise((r) => { openNow = r; });
const afterOpening = (fn) => opened.then(() => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 300)));
setTimeout(() => openNow(), 45000);
const setStill = () => { const p = $('.ascent .poster'); if (p && p.dataset.bg && !p.style.backgroundImage) p.style.backgroundImage = `url(${p.dataset.bg})`; };
afterOpening(setStill);

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!still && window.Lenis) {
  lenis = new Lenis({ lerp: 0.08, smoothWheel: true, allowNestedScroll: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const go = (target) => {
  const el = typeof target === 'string' ? (target === '#top' ? null : $(target)) : target;
  const y = el ? el.getBoundingClientRect().top + scrollY : 0;
  if (lenis) lenis.scrollTo(y, { duration: Math.min(2.6, Math.max(1, Math.abs(y - scrollY) / 2400)), easing: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2) });
  else scrollTo({ top: y, behavior: still ? 'auto' : 'smooth' });
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault();
  closeMenu();
  go(a.getAttribute('href'));
});

/* ---------- index ---------- */
const menu = $('#menu');
function openMenu() { menu.classList.add('open'); $('#openMenu').setAttribute('aria-expanded', 'true'); lenis && lenis.stop(); }
function closeMenu() { if (!menu.classList.contains('open')) return; menu.classList.remove('open'); $('#openMenu').setAttribute('aria-expanded', 'false'); lenis && lenis.start(); }
$('#openMenu').addEventListener('click', openMenu);
$('#closeMenu').addEventListener('click', closeMenu);
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

/* ---------- words ---------- */
function split(el) {
  const out = [];
  const walk = (n) => {
    [...n.childNodes].forEach((c) => {
      if (c.nodeType === 3) {
        const f = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) { f.append(p); return; }
          const w = document.createElement('span'), i = document.createElement('span');
          w.className = 'w'; i.className = 'wi'; i.textContent = p; w.append(i); f.append(w); out.push(i);
        });
        c.replaceWith(f);
      } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
    });
  };
  walk(el);
  return out;
}
if (!still) {
  $$('.split').forEach((el) => {
    const words = split(el);
    gsap.set(words, { yPercent: 112, rotate: 5 });
    ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => gsap.to(words, { yPercent: 0, rotate: 0, duration: 1.4, ease: 'expo.out', stagger: 0.05 }) });
  });
}

/* ---------- the bar knows where you are ---------- */
const chapters = [['#top', '00', 'The ascent'], ['#brief', '01', 'The brief'], ['#route', '02', 'Story to screen'], ['#form', '03', 'Form'], ['#scenes', '04', 'Ten scenes'], ['#book', '05', 'The presentation'], ['#film', '06', 'The film'], ['#credits', '07', 'Credits']];
chapters.forEach(([id, n, t]) => ScrollTrigger.create({ trigger: id, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => { if (s.isActive) { $('#nowN').textContent = n; $('#nowT').textContent = t; } } }));

/* ================= 00 THE ASCENT ================= */
const ascent = $('.ascent');
// the last shot: the finished building cut out on the page (default), or the framed render (?screen)
const CUT = !new URLSearchParams(location.search).has('screen');
if (CUT) {
  root.classList.add('cut');
  $('.ascent .poster').dataset.bg = `assets/img/final-poster.jpg${V}`;
  const fl = $('#fin .mono'); if (fl) fl.textContent = '06 · Final render';
  const fp = $('#fin p');
  if (fp) fp.textContent = 'Everything before this frame was drawn live from the project\'s Revit model. The last shot is the finished building, seen through the exact same camera.';
}
const caps = $$('.cap');
let activeCap = -1;
const capRanges = [[0.03, 0.11], [0.13, 0.245], [0.26, 0.375], [0.39, 0.515], [0.53, 0.655], [0.67, 0.79]];
function showCap(i) {
  if (i === activeCap) return;
  const prev = caps[activeCap];
  if (prev) gsap.to(prev, { autoAlpha: 0, y: -18, duration: 0.45, ease: 'power2.in', overwrite: true });
  activeCap = i;
  const c = caps[i];
  if (!c) return;
  gsap.set(c, { autoAlpha: 1, y: 0 });
  gsap.fromTo($$('.row>span, .row>em', c), { yPercent: 110 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08, overwrite: true });
  gsap.fromTo($$('.k, .f, p', c), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.07, delay: 0.15, overwrite: true });
}
const pad = (n, l = 2) => String(Math.floor(n)).padStart(l, '0');
function timecode(p) {
  const s = p * 96;                         // the film runs 1 min 36 s, 24 fps
  return `00:${pad(s / 60)}:${pad(s % 60)}:${pad((s % 1) * 24)}`;
}
let finShown = false;
function hud(p, cam) {
  const fov = cam ? cam.fov : 7;
  const mm = 12 / Math.tan((fov * Math.PI) / 360);   // 35 mm equivalent
  $('#hudLens').textContent = `f ${Math.round(mm)} mm`;
  if (cam) {
    const az = ((Math.atan2(-cam.position.z, cam.position.x) * 180) / Math.PI + 360) % 360;
    $('#hudAz').textContent = `Az ${az.toFixed(1)}° · h ${Math.max(0, cam.position.y).toFixed(0)} m`;
  }
  const deg = clamp(p) * 360;
  $('#dialTxt').textContent = `${pad(deg, 3)}°`;
  $('#dialVal').style.strokeDashoffset = 226.2 * (1 - clamp(p));
  $('#hudTc').textContent = timecode(p);
  let ci = -1;
  capRanges.forEach(([a, b], i) => { if (p >= a && p < b) ci = i; });
  showCap(ci);
  $('#hudScene').textContent = `Scene ${pad(Math.max(ci, 0))}`;
  gsap.set('.hud', { autoAlpha: clamp((p - 0.012) / 0.03) * (1 - clamp((p - 0.84) / 0.04)) });
  ascent.style.setProperty('--veil', (clamp((p - 0.02) / 0.04) * (1 - clamp((p - 0.82) / 0.05))).toFixed(3));
  // the title steps aside once the camera moves
  gsap.set('#title', { autoAlpha: 1 - clamp((p - 0.01) / 0.05) });
  const fin = p > 0.975;
  if (fin !== finShown) {
    finShown = fin;
    gsap.to('#fin', { autoAlpha: fin ? 1 : 0, y: fin ? 0 : 20, duration: 0.8, ease: 'expo.out' });
  }
}

async function startHero() {
  const canvas = $('#tower');
  if (root.classList.contains('no-webgl')) { ascent.classList.remove('intro'); return fallbackHero(); }
  let Hero;
  try { ({ Hero } = await import('./hero.bundle.js' + V)); } catch (e) { console.warn(e); return fallbackHero(); }
  const hero = new Hero(canvas, CUT ? {
    model: 'assets/model/tower.glb' + V, modelLite: 'assets/model/tower-lite.glb' + V, cutout: true,
    render: 'assets/img/final-2560.webp' + V, renderLite: 'assets/img/final-1600.webp' + V,
  } : {
    model: 'assets/model/tower.glb' + V, modelLite: 'assets/model/tower-lite.glb' + V,
    render: 'assets/img/screen-2560.jpg' + V, renderLite: 'assets/img/screen-1600.jpg' + V,
  });
  hero.on((e) => {
    if (e.type === 'progress') { $('#loadBar').style.transform = `scaleX(${e.value})`; $('#loadTxt').textContent = `Loading the model ${Math.round(e.value * 100)}%`; }
    if (e.type === 'stage') $('#loadTxt').textContent = e.text;
    if (e.type === 'frame') hud(e.progress, e.camera);
    if (e.type === 'lost') { canvas.style.display = 'none'; fallbackHero(); }
  });
  try { await hero.init(); } catch (e) { console.warn(e); return fallbackHero(); }
  $('#load').classList.add('done');
  ScrollTrigger.create({
    // the film ends one screen before the section does: that last screen is where the brief slides over it
    trigger: ascent, start: 'top top', end: () => `bottom-=${still || root.classList.contains('no-webgl') ? 0 : innerHeight} bottom`, invalidateOnRefresh: true,
    onUpdate: (s) => hero.set(s.progress),
  });
  ScrollTrigger.create({ trigger: ascent, start: 'top top', end: 'bottom top', onLeave: () => { hero.paused = true; }, onEnterBack: () => { hero.paused = false; hero.dirty = true; } });
  // the entrance: the elevation is plotted from the ground up, then the title arrives
  const rows = $$('#title h1 .row>span');
  gsap.set(rows, { yPercent: 110 });
  gsap.set(['#title .over', '#cue'], { autoAlpha: 0, y: 12 });
  if (still) {
    // reduced motion: one still frame, the finished screen, and no long scroll
    hero.intro = 1; ascent.style.height = '100vh'; hero.set(1); hero.shown = 1; hero.dirty = true;
    ScrollTrigger.refresh();
  } else { await hero.playIntro(2.8); }
  gsap.to(rows, { yPercent: 0, duration: 1.5, ease: 'expo.out', stagger: 0.1 });
  gsap.to(['#title .over', '#cue'], { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power3.out', stagger: 0.12, delay: 0.3 });
  ascent.classList.remove('intro');
  root.classList.remove('loading');
  performance.mark('wbt:open');
  window.__hero = hero;
  openNow();
  nudge();
}
/* a visitor who stays still for a few seconds in the film (no scroll, no touch) gets a small sign on the right:
   a finger swiping on a phone, a mouse wheel on a computer, showing how to carry on. No words. It goes at the
   first touch or scroll and can come back after another pause, a few times at most, and only inside the film. */
function nudge() {
  if (still) return;
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  const el = document.createElement('div');
  el.className = 'nudge'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = touch
    ? '<svg width="22" height="32" viewBox="2 2 22 34"><path class="trail" d="M13 13.5V5M9.6 8.2 13 4.8l3.4 3.4" stroke="#80364c" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><g class="hand"><path d="M10.5 27V17.2a1.9 1.9 0 0 1 3.8 0v6.3l4.6 1a2.2 2.2 0 0 1 1.7 2.5l-.8 5A3.6 3.6 0 0 1 16.2 35h-4a3.6 3.6 0 0 1-2.9-1.4l-3.1-4.1a1.6 1.6 0 0 1 2.4-2.1z" fill="#f2f0eb" stroke="#191817" stroke-width="1.3" stroke-linejoin="round"/></g></svg>'
    : '<svg width="18" height="28" viewBox="0 0 22 34"><rect x="1.5" y="1.5" width="19" height="31" rx="9.5" fill="none" stroke="#191817" stroke-width="1.5"/><circle class="wheel" cx="11" cy="10" r="2.3" fill="#80364c"/></svg>';
  $('.ascent .view').append(el);
  const hud = $('.hud.br');
  const place = () => { const r = hud.getBoundingClientRect(); if (r.height) el.style.bottom = `${Math.round(innerHeight - r.top + 12)}px`; };
  const inFilm = () => scrollY < ascent.offsetTop + ascent.offsetHeight - innerHeight * 1.5 && !menu.classList.contains('open');
  let timer = 0, shown = 0;
  const arm = () => {
    clearTimeout(timer);
    el.classList.remove('on');
    if (shown >= 4) return;
    timer = setTimeout(() => { if (!inFilm()) return; place(); el.classList.add('on'); shown += 1; }, shown ? 8000 : 5000);
  };
  ['scroll', 'wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, arm, { passive: true }));
  arm();
}
function fallbackHero() {
  root.classList.add('no-webgl');
  $('#load').classList.add('done');
  ascent.style.height = '100vh';
  setStill();
  $('.ascent .poster').style.opacity = 1;
  openNow();
  gsap.set('#title', { autoAlpha: 1 });
}
startHero();

/* ================= 01 THE BRIEF ================= */
{
  const q = $('#question');
  const words = [];
  const walk = (n, it) => [...n.childNodes].forEach((c) => {
    if (c.nodeType === 3) {
      const f = document.createDocumentFragment();
      c.textContent.split(/(\s+)/).forEach((p) => { if (!p) return; if (/^\s+$/.test(p)) { f.append(p); return; } const s = document.createElement('span'); s.className = 'fw' + (it ? ' it' : ''); s.textContent = p; f.append(s); words.push(s); });
      c.replaceWith(f);
    } else if (c.nodeType === 1) walk(c, it || c.tagName === 'EM');
  });
  walk(q, false);
  if (still) words.forEach((w) => w.classList.add('on'));
  else ScrollTrigger.create({ trigger: q, start: 'top 78%', end: 'bottom 42%', scrub: true, onUpdate: (s) => { const n = Math.round(s.progress * words.length); words.forEach((w, i) => w.classList.toggle('on', i < n)); } });
  if (!still) gsap.from('.brief .body p, .facts > div', { autoAlpha: 0, y: 26, duration: 1.1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.brief .body', start: 'top 85%', once: true } });
}

/* ================= 02 THE ROUTE ================= */
{
  const svg = $('#routeSvg');
  const NS = 'http://www.w3.org/2000/svg';
  const narrow = innerWidth < 700;
  const L = narrow
    ? { vb: [0, 0, 420, 760], cols: [10, 150, 290], w: 120, h: 104, rows: [500, 340, 180, 20], name: 15, small: 9.5, start: 690, podY: 640 }
    : { vb: [0, 0, 900, 640], cols: [30, 345, 660], w: 210, h: 80, rows: [420, 290, 160, 30], name: 19, small: 10.5, start: 590, podY: 540 };
  svg.setAttribute('viewBox', L.vb.join(' '));
  const el = (t, a, p = svg) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
  const N = [
    { id: 's1', c: 0, r: 0, n: '01', t: ['Research', '& Strategy'], a: '11,881 m²', g: 'story' },
    { id: 'b1', c: 1, r: 0, n: 'HM 01', t: ['Regional', 'Activation'], a: '1,800 m²', g: 'bridge', cls: 'bridge' },
    { id: 'c4', c: 2, r: 0, n: '04', t: ['Production', '& Making'], a: '15,499 m²', g: 'screen' },
    { id: 'c5', c: 2, r: 1, n: '05', t: ['Production', 'Support'], a: '17,883 m²', g: 'screen' },
    { id: 'b2', c: 1, r: 1, n: 'HM 02', t: ['Story-to-', 'Screen'], a: '1,800 m²', g: 'bridge', cls: 'bridge' },
    { id: 's2', c: 0, r: 1, n: '02', t: ['Development', '& Intelligence'], a: '17,087 m²', g: 'story' },
    { id: 's3', c: 0, r: 2, n: '03', t: ['Creative', 'Leadership'], a: '13,082 m²', g: 'story' },
    { id: 'b3', c: 1, r: 2, n: 'HM 03', t: ['Audience', '& Live Media'], a: '1,800 m²', g: 'bridge', cls: 'bridge' },
    { id: 'c6', c: 2, r: 2, n: '06', t: ['Post-Production', '& Media'], a: '11,326 m²', g: 'screen' },
    { id: 'c7', c: 2, r: 3, n: '07', t: ['Regional Leadership', '& Executive'], a: '8,942 m²', g: 'screen', cls: 'lead' },
  ];
  const cx = (n) => L.cols[n.c] + L.w / 2, cy = (n) => L.rows[n.r] + L.h / 2;
  // column heads and the podium base
  ['Story Tower', 'Hybrid masses', 'Screen Tower'].forEach((t, i) => { const tx = el('text', { x: L.cols[i], y: L.rows[3] + (i === 2 ? -10 : L.h / 2 + 4), class: 'colh' }); tx.textContent = t; });
  const pod = el('g', { class: 'node pod' });
  el('rect', { x: L.cols[0], y: L.podY, width: L.cols[2] + L.w - L.cols[0], height: narrow ? 34 : 30, rx: 1, class: 'ghost', style: 'fill:none' }, pod);
  const pt = el('text', { x: L.cols[0] + 12, y: L.podY + (narrow ? 21 : 19), class: 'colh' }, pod); pt.textContent = narrow ? '08 Podium · 15,000 m²' : '08 Podium · Experience 9,000 m² · Conferences & VIP 6,000 m²';
  // the route
  const s1 = N[0];
  const d = [`M${cx(s1)},${L.start}`, `L${cx(s1)},${cy(s1)}`, `L${cx(N[2])},${cy(N[2])}`, `L${cx(N[3])},${cy(N[3])}`, `L${cx(N[5])},${cy(N[5])}`, `L${cx(N[6])},${cy(N[6])}`, `L${cx(N[8])},${cy(N[8])}`, `L${cx(N[9])},${L.rows[3] + 2}`].join(' ');
  el('path', { d, class: 'ghost' });
  const path = el('path', { d, class: 'path' });
  const head = el('circle', { r: 5, class: 'head', cx: cx(s1), cy: L.start });
  const start = el('text', { x: cx(s1), y: L.start + (narrow ? 26 : 30), 'text-anchor': 'middle', class: 'colh' });
  start.textContent = 'Content & partnerships';
  const len = path.getTotalLength();
  path.style.strokeDasharray = `${len} ${len}`;
  path.style.strokeDashoffset = len;
  // nodes on top of the route
  const at = [];
  N.forEach((n) => {
    const g = el('g', { class: `node ${n.cls || ''}` });
    el('rect', { x: L.cols[n.c], y: L.rows[n.r], width: L.w, height: L.h, rx: 1 }, g);
    const t1 = el('text', { x: L.cols[n.c] + 12, y: L.rows[n.r] + 20 }, g); t1.textContent = n.n;
    const t2 = el('text', { x: L.cols[n.c] + L.w - 12, y: L.rows[n.r] + 20, 'text-anchor': 'end' }, g); t2.textContent = n.a;
    n.t.forEach((line, k) => { const tt = el('text', { x: L.cols[n.c] + 12, y: L.rows[n.r] + (narrow ? 48 : 44) + k * (L.name + 2), class: 'nm', style: `font-size:${L.name}px` }, g); tt.textContent = line; });
    $$('text:not(.nm)', g).forEach((t) => (t.style.fontSize = `${L.small}px`));
    // how far along the route this node sits
    let best = 0, bd = 1e9;
    for (let s = 0; s <= len; s += 2) { const p = path.getPointAtLength(s); const dd = Math.hypot(p.x - cx(n), p.y - cy(n)); if (dd < bd) { bd = dd; best = s; } }
    at.push({ g, s: best, grp: n.g });
  });
  const ledger = $$('#ledger .row');
  const paint = (p) => {
    const drawn = len * p;
    path.style.strokeDashoffset = len - drawn;
    const q = path.getPointAtLength(Math.max(0, drawn));
    head.setAttribute('cx', q.x); head.setAttribute('cy', q.y);
    const on = new Set();
    at.forEach((a) => { const v = drawn >= a.s - 4; a.g.classList.toggle('on', v); if (v) on.add(a.grp); });
    if (p > 0.995) on.add('podium');
    ledger.forEach((r) => r.dataset.g && r.classList.toggle('on', on.has(r.dataset.g)));
  };
  if (still) paint(1);
  else ScrollTrigger.create({ trigger: '#routePin', start: 'top top', end: 'bottom bottom', scrub: 0.6, onUpdate: (s) => paint(clamp(s.progress * 1.08)) });
}

/* ================= 03 FORM ================= */
{
  const pics = $$('#formPics img'), steps = $$('#formSteps .step'), ticks = $$('#formSteps .tick b');
  let cur = -1;
  const set = (i) => {
    if (i === cur) return;
    const prev = steps[cur];
    cur = i;
    pics.forEach((p, k) => p.classList.toggle('on', k === i));
    if (prev) gsap.to(prev, { autoAlpha: 0, y: -20, duration: 0.4, ease: 'power2.in', overwrite: true });
    gsap.fromTo(steps[i], { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out', overwrite: true });
  };
  set(0);
  ScrollTrigger.create({
    trigger: '#formPin', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: (s) => {
      const f = clamp(s.progress) * 6;
      const i = Math.min(5, Math.floor(f));
      set(i);
      ticks.forEach((t, k) => (t.style.transform = `scaleX(${clamp(f - k)})`));
    },
  });
  // warm the images so the cross-fades never wait (once the opening has played)
  afterOpening(() => pics.forEach((p) => { p.loading = 'eager'; }));
}

/* ================= 04 SCENES ================= */
{
  const S = [['01', 'The Main Entrance'], ['02', 'The Entrance'], ['03', 'Beneath the Bridges'], ['04', 'Different Worlds'], ['05', 'The Green Ribbon'], ['06', 'The Cinema Experience'], ['07', 'The Skybridge'], ['08', 'Above the Bridges'], ['09', 'The Grand Perspective'], ['10', 'The Grand Perspective']];
  const track = $('#track');
  track.innerHTML = S.map(([n, t]) => `<figure class="scene"><div class="frame"><img src="assets/scenes/scene-${n}${mobile ? '-s' : ''}.webp" alt="Scene ${n}, ${t}" loading="lazy" decoding="async"></div><figcaption class="meta"><h3>${t}</h3><span class="r mono"><i></i>Scene ${n}</span></figcaption></figure>`).join('');
  const pin = $('#scenesPin');
  const count = $('#sceneCount');
  // on a phone the renders are wider than the screen, so the reel moves a little faster than the finger
  const size = () => { const dist = Math.max(0, track.scrollWidth - innerWidth); pin.style.height = `${dist * (mobile ? 0.62 : 1) + innerHeight}px`; return dist; };
  let dist = size();
  addEventListener('resize', () => { dist = size(); ScrollTrigger.refresh(); });
  ScrollTrigger.create({
    trigger: pin, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true,
    onUpdate: (s) => {
      const x = -dist * s.progress;
      track.style.transform = `translate3d(${x}px,0,0)`;
      count.textContent = `Scene ${pad(Math.min(10, 1 + Math.floor(s.progress * 9.999)))} / 10`;
    },
  });
}

/* ================= 05 THE BOOK ================= */
{
  const N = 35, st = $('#st'), tb = $('#tb'), pv = $('#pv'), nx = $('#nx'), ct = $('#ct'), pb = $('#pb'), fb = $('#fb');
  const src = (i) => (i >= 0 && i < N ? `p/s-${String(i + 1).padStart(2, '0')}.jpg` : '');
  const cache = {};
  // the pages wait for the opening (or for the visitor to come near the book) before downloading
  let net = false;
  const wake = () => { if (net) return; net = true; paint(); };
  const load = (i) => { if (!net || i < 0 || i >= N) return Promise.resolve(); if (!cache[i]) { const im = new Image(); im.decoding = 'async'; im.src = src(i); cache[i] = (im.decode ? im.decode() : new Promise((r) => { im.onload = im.onerror = r; })).catch(() => {}); } return cache[i]; };
  let queued = 0, anims = [];
  const reduce = still;
  const mq = matchMedia('(max-width: 760px)');
  const EASE = 'cubic-bezier(.45,.05,.2,1)', SLOW = 1150, QUICK = 520, RUSH = 2.2;
  tb.innerHTML = Array.from({ length: N }, (_, i) => `<button class="th" data-i="${i}" aria-label="Go to page ${i + 1}"><img src="${src(i)}" alt="" loading="lazy"></button>`).join('');
  const ths = [...tb.children];
  const chips = $$('#chap button');
  st.innerHTML = '<div class="half L"><i class="cast"></i></div><div class="half R"><i class="cast"></i></div>';
  const Lh = st.querySelector('.L'), R = st.querySelector('.R'), cL = Lh.firstChild, cR = R.firstChild;
  let one = mq.matches, s = 0, busy = false;
  const maxS = () => (one ? N - 1 : Math.ceil((N - 1) / 2));
  const pages = (x) => (one ? [x] : [2 * x - 1, 2 * x].filter((i) => i >= 0 && i < N));
  const setH = (el, i) => { const u = src(i); el.style.backgroundImage = u && net ? `url(${u})` : 'none'; el.classList.toggle('empty', !u); };
  function ui() {
    const ps = pages(s), a = ps[0] + 1, b = ps[ps.length - 1] + 1;
    ths.forEach((t, k) => t.classList.toggle('on', ps.includes(k)));
    ct.innerHTML = `${a === b ? a : a + '–' + b} <i>/ ${N}</i>`; pb.style.width = `${(b / N) * 100}%`; pv.disabled = s === 0; nx.disabled = s === maxS();
    let c = -1; chips.forEach((x, j) => { if (+x.dataset.p <= b - 1) c = j; }); chips.forEach((x, j) => x.classList.toggle('on', j === c));
    const t = ths[ps[0]]; tb.scrollTo({ left: t.offsetLeft - tb.clientWidth / 2 + t.clientWidth, behavior: 'smooth' });
    (one ? [s + 1, s + 2, s - 1] : [2 * s + 1, 2 * s + 2, 2 * s + 3, 2 * s - 3, 2 * s - 2]).forEach(load);
  }
  function paint() { st.classList.toggle('one', one); if (one) setH(R, s); else { setH(Lh, 2 * s - 1); setH(R, 2 * s); } ui(); }
  const rush = () => anims.forEach((a) => { try { a.updatePlaybackRate ? a.updatePlaybackRate(RUSH) : (a.playbackRate = RUSH); } catch (_) {} });
  const next = () => { if (queued) { const q = Math.sign(queued); queued -= q; turn(q); } };
  async function turn(dir) {
    wake();
    const t = s + dir; if (t < 0 || t > maxS()) return;
    if (busy) { queued += dir; rush(); return; }
    busy = true;
    let fr, bk;
    if (one) { fr = dir > 0 ? s : t; bk = -1; } else if (dir > 0) { fr = 2 * s; bk = 2 * t - 1; } else { fr = 2 * t; bk = 2 * s - 1; }
    await Promise.race([Promise.all((one ? [t, fr] : [fr, bk, 2 * t - 1, 2 * t]).map(load)), new Promise((r) => setTimeout(r, 1500))]);
    if (reduce || !st.animate) { s = t; paint(); busy = false; next(); return; }
    if (one) { turnOne(dir, t); return; }
    const lf = document.createElement('div'); lf.className = 'leaf';
    lf.innerHTML = '<div class="fr"><i class="sh"></i></div><div class="bk"><i class="sh"></i></div>';
    const f = lf.firstChild, k = lf.lastChild;
    f.style.backgroundImage = src(fr) ? `url(${src(fr)})` : 'none'; k.style.backgroundImage = src(bk) ? `url(${src(bk)})` : 'none'; if (!src(bk)) k.style.backgroundColor = 'var(--paper-2)';
    const a0 = dir > 0 ? 0 : -180, a1 = dir > 0 ? -180 : 0;
    if (dir > 0) { if (one) setH(R, t); else setH(R, 2 * t); } else if (!one) setH(Lh, 2 * t - 1);
    lf.style.transform = `rotateY(${a0}deg)`;
    st.appendChild(lf); s = t; ui();
    const o = { duration: queued ? QUICK : SLOW, easing: EASE, fill: 'forwards' };
    const first = (dir > 0 ? f : k).firstChild, second = (dir > 0 ? k : f).firstChild;
    const lift = one ? (dir > 0 ? cR : null) : dir > 0 ? cR : cL, land = one ? (dir > 0 ? null : cR) : dir > 0 ? cL : cR;
    anims = [lf.animate([{ transform: `rotateY(${a0}deg)` }, { transform: `rotateY(${a1}deg)` }], o),
      first.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], o),
      second.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], o)];
    if (lift) anims.push(lift.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 0, offset: 0.55 }, { opacity: 0 }], o));
    if (land) anims.push(land.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 0.9, offset: 0.86 }, { opacity: 0 }], o));
    if (queued) rush();
    let fin = false;
    const done = () => { if (fin) return; fin = true; paint(); lf.remove(); anims.forEach((a) => { try { a.cancel(); } catch (_) {} }); anims = []; busy = false; next(); };
    anims[0].onfinish = done; setTimeout(done, o.duration + 600);
  }
  // a single page (phones) turns away around its spine at the left edge and vanishes edge-on, with the next
  // page already waiting beneath; going back, the previous page swings in over it. Nothing leaves the frame.
  function turnOne(dir, t) {
    const lf = document.createElement('div'); lf.className = 'leaf solo';
    lf.innerHTML = '<div class="fr"><i class="sh"></i></div>';
    const f = lf.firstChild, sh = f.firstChild;
    f.style.backgroundImage = `url(${src(dir > 0 ? s : t)})`;
    if (dir > 0) setH(R, t);
    const a0 = dir > 0 ? 0 : -90, a1 = dir > 0 ? -90 : 0;
    lf.style.transform = `rotateY(${a0}deg)`;
    st.appendChild(lf); s = t; ui();
    const o = { duration: queued ? QUICK * 0.8 : SLOW * 0.62, easing: dir > 0 ? 'cubic-bezier(.5,.05,.75,.35)' : 'cubic-bezier(.25,.65,.4,1)', fill: 'forwards' };
    anims = [lf.animate([{ transform: `rotateY(${a0}deg)` }, { transform: `rotateY(${a1}deg)` }], o),
      sh.animate([{ opacity: dir > 0 ? 0 : 0.6 }, { opacity: dir > 0 ? 0.6 : 0 }], o),
      cR.animate(dir > 0 ? [{ opacity: 0.7 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 0.7 }], o)];
    if (queued) rush();
    let fin = false;
    const done = () => { if (fin) return; fin = true; paint(); lf.remove(); anims.forEach((x) => { try { x.cancel(); } catch (_) {} }); anims = []; busy = false; next(); };
    anims[0].onfinish = done; setTimeout(done, o.duration + 600);
  }
  const fade = (apply) => { if (reduce || !st.animate) { apply(); return; } const out = st.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-in', fill: 'forwards' }); out.onfinish = () => { apply(); st.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' }); out.cancel(); }; };
  function jump(p) { wake(); const t = one ? p : Math.ceil(p / 2); if (t === s) return; if (busy) { setTimeout(() => jump(p), 300); return; } if (Math.abs(t - s) === 1) { turn(t - s); return; } busy = true; Promise.race([Promise.all(pages(t).map(load)), new Promise((r) => setTimeout(r, 1200))]).then(() => fade(() => { s = t; paint(); busy = false; })); }
  pv.onclick = () => turn(-1); nx.onclick = () => turn(1);
  tb.onclick = (e) => { const b = e.target.closest('.th'); if (b) jump(+b.dataset.i); };
  $('#chap').onclick = (e) => { const b = e.target.closest('button'); if (b) { jump(+b.dataset.p); go(fb); } };
  let sx = null, sw = false;
  st.addEventListener('pointerdown', (e) => { sx = e.clientX; sw = false; });
  st.addEventListener('pointerup', (e) => { if (sx === null) return; const d = e.clientX - sx; sx = null; if (Math.abs(d) > 40) { sw = true; turn(d < 0 ? 1 : -1); } });
  st.addEventListener('click', (e) => { if (sw) { sw = false; return; } const r = st.getBoundingClientRect(); turn(e.clientX - r.left > r.width / 2 ? 1 : -1); });
  document.addEventListener('keydown', (e) => { if (e.target.closest('input,textarea,video')) return; const r = fb.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; if (e.key === 'ArrowRight') { e.preventDefault(); turn(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-1); } });
  $('#fs').onclick = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else fb.requestFullscreen().catch(() => {}); } catch (_) {} };
  document.addEventListener('fullscreenchange', () => { if (!lenis) return; if (document.fullscreenElement) lenis.stop(); else lenis.start(); });
  mq.addEventListener('change', () => { const p = pages(s)[0] || 0; one = mq.matches; s = one ? p : Math.ceil(p / 2); paint(); });
  paint();
  afterOpening(wake);
  const warm = () => { if (warm.on) return; warm.on = 1; wake(); (async () => { for (let i = 0; i < N; i++) await load(i); })(); };
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { warm(); io.disconnect(); } }, { rootMargin: '1200px 0px' }); io.observe(fb); }
  else wake();
  if (!still) gsap.from('.fb', { y: 60, autoAlpha: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.fb', start: 'top 90%', once: true } });
}

/* ================= 06 THE FILM ================= */
{
  const v = $('#video'), film = $('#film');
  // the film's cover arrives after the opening (or when the visitor comes near)
  const cover = () => { if (!v.getAttribute('poster') && v.dataset.poster) v.poster = v.dataset.poster; };
  // its first bytes (length, size) also wait for the opening; then it reads them as before
  afterOpening(() => { cover(); if (v.preload === 'none') v.preload = 'metadata'; });
  // start buffering the film a little before it comes into view, so it plays straight through
  if ('IntersectionObserver' in window) {
    const vo = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { cover(); v.preload = 'auto'; if (v.readyState < 3 && v.paused) v.load(); vo.disconnect(); } }, { rootMargin: '1600px 0px' });
    vo.observe(film);
  } else cover();
  $('#play').addEventListener('click', () => { v.controls = true; v.play(); });
  v.addEventListener('play', () => film.classList.add('playing'));
  v.addEventListener('pause', () => { if (v.currentTime === 0 || v.ended) film.classList.remove('playing'); });
  v.addEventListener('ended', () => film.classList.remove('playing'));
  if (!still) gsap.from('.film .screen', { y: 90, scale: 0.94, autoAlpha: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.film', start: 'top 70%', once: true } });
}

/* ================= credits ================= */
if (!still) gsap.from('.credits .cols > div, .credits .fine', { y: 24, autoAlpha: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.credits .cols', start: 'top 92%', once: true } });

addEventListener('load', () => ScrollTrigger.refresh());
if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());

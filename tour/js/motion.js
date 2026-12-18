/* Warner Bros. Tower: motion layer
   Smooth scrolling (Lenis) and scroll choreography (GSAP ScrollTrigger), modelled on
   mnzil.com: masked text reveals, spring appears, a hero that grows as you scroll,
   curved section edges that open up, a morphing pill nav and a custom cursor.
   Progressive enhancement: the page is complete without this file, and none of it
   runs when the visitor prefers reduced motion. */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('motion') || !window.gsap || !window.ScrollTrigger) {
    root.classList.remove('motion');
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const mobile = matchMedia('(max-width: 800px)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const RISE = mobile ? 28 : 46;
  const SPRING = 'back.out(1.3)';

  /* ---------- Smooth scrolling ---------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, allowNestedScroll: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const easeInOutQuart = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
  const NAV_OFFSET = -80;
  window.siteScrollTo = (target, offset = NAV_OFFSET) => {
    const el = typeof target === 'string' ? $(target) : target;
    const y = Math.max(0, el ? el.getBoundingClientRect().top + scrollY + offset : 0);
    const duration = Math.min(2.2, Math.max(0.9, Math.abs(y - scrollY) / 1700));
    if (lenis) lenis.scrollTo(y, { duration, easing: easeInOutQuart });
    else scrollTo({ top: y, behavior: 'smooth' });
  };

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const el = id === '#top' ? null : $(id);
    if (id !== '#top' && !el) return;
    e.preventDefault();
    siteScrollTo(el);
    history.replaceState(null, '', id === '#top' ? location.pathname : id);
  });

  /* ---------- Text helpers ---------- */
  // Wrap each word in a mask so it can rise from behind its own baseline.
  function splitWords(el) {
    if (!el) return [];
    if (el._words) return el._words;
    const walk = (node) => {
      [...node.childNodes].forEach((c) => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const w = document.createElement('span');
            const i = document.createElement('span');
            w.className = 'w'; i.className = 'wi'; i.textContent = part;
            w.append(i); frag.append(w);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1 && c.tagName !== 'BR') {
          walk(c);
        }
      });
    };
    walk(el);
    return (el._words = $$('.wi', el));
  }

  // Words on the same line share a start time, so text rises line by line.
  function lineStagger(words, step, wordStep = 0) {
    const rows = words.map((w) => Math.round(w.parentNode.getBoundingClientRect().top / 8));
    const lines = [...new Set(rows)].sort((a, b) => a - b);
    const seen = {};
    const pos = rows.map((r) => (seen[r] = (seen[r] ?? -1) + 1));
    return (i) => lines.indexOf(rows[i]) * step + pos[i] * wordStep;
  }

  const HEADING = { rotate: 6, step: 0.12, wordStep: 0.055, dur: 1.35 };
  const PARAGRAPH = { rotate: 0, step: 0.075, wordStep: 0.004, dur: 1.15 };

  function revealText(el, o = {}) {
    if (!el) return;
    const { start = 'top 88%', step, wordStep, dur, rotate, delay = 0 } = { ...PARAGRAPH, ...o };
    const words = splitWords(el);
    gsap.set(words, { yPercent: 115, rotate });
    ScrollTrigger.create({
      trigger: el, start, once: true,
      onEnter: () => gsap.to(words, {
        yPercent: 0, rotate: 0, duration: dur, ease: 'expo.out', delay,
        stagger: lineStagger(words, step, wordStep), clearProps: 'transform',
      }),
    });
  }

  // Spring "appear": rise, settle with a little overshoot, fade in. Elements that
  // enter together are staggered together.
  function appear(targets, o = {}) {
    const els = gsap.utils.toArray(targets);
    if (!els.length) return;
    const {
      start = 'top 90%', y = RISE, rotate = 0, scale = 1, dur = 1.1, stagger = 0.09,
      delay = 0, ease = SPRING, origin = '50% 100%', onBatch,
    } = o;
    gsap.set(els, { y, rotate, scale, opacity: 0, transformOrigin: origin });
    ScrollTrigger.batch(els, {
      start, once: true, interval: 0.12,
      onEnter: (batch) => {
        gsap.to(batch, { y: 0, rotate: 0, scale: 1, duration: dur, ease, stagger, delay, clearProps: 'transform' });
        gsap.to(batch, { opacity: 1, duration: dur * 0.6, ease: 'power2.out', stagger, delay, clearProps: 'opacity' });
        if (onBatch) onBatch(batch);
      },
    });
  }

  // A large frame opens from a smaller rounded window.
  function frameReveal(el, radius) {
    if (!el) return;
    gsap.set(el, { clipPath: `inset(8% 6% 8% 6% round ${radius * 2.4}px)`, y: mobile ? 40 : 80, opacity: 0.001 });
    ScrollTrigger.create({
      trigger: el, start: 'top 94%', once: true,
      onEnter: () => {
        gsap.to(el, { clipPath: `inset(0% 0% 0% 0% round ${radius}px)`, y: 0, duration: 1.7, ease: 'expo.out', clearProps: 'clipPath,transform' });
        gsap.to(el, { opacity: 1, duration: 0.7, ease: 'power1.out', clearProps: 'opacity' });
      },
    });
  }

  /* ---------- Hero ---------- */
  const hero = $('.hero');
  const heroBg = $('.hero .bg');
  const nav = $('.topnav');
  const h1Words = splitWords($('.hero h1'));
  const introWords = splitWords($('.hero .intro'));

  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .fromTo(heroBg, { opacity: 0 }, { opacity: 1, duration: 1.8, ease: 'power2.out' }, 0)
    .from(heroBg, { y: mobile ? 36 : 96, duration: 2.8 }, 0)
    .from(h1Words, { yPercent: 118, rotate: 7, duration: 1.5, stagger: 0.085 }, 0.3)
    .from('.hero p[data-up]', { opacity: 0, letterSpacing: '0.5em', duration: 1.9 }, 0.75)
    .from(introWords, { yPercent: 115, duration: 1.2, stagger: lineStagger(introWords, 0.08, 0.004) }, 0.85)
    .from('.hero .ctas', { y: 24, opacity: 0, duration: 1.2, ease: 'back.out(1.7)' }, 1.15)
    .add(() => nav.classList.add('on'), 1.3);
  root.classList.add('ready');

  // As you leave the hero the tower grows and drifts, and the text lifts away.
  const heroScroll = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
  if (!mobile) {
    gsap.to(heroBg, { scale: 1.14, yPercent: 9, ease: 'none', scrollTrigger: heroScroll });
    gsap.to('.hero .txt', { y: -110, opacity: 0.1, ease: 'none', scrollTrigger: { ...heroScroll } });
  } else {
    gsap.to(heroBg, { scale: 1.08, ease: 'none', scrollTrigger: heroScroll });
  }

  /* ---------- Nav, progress ---------- */
  ScrollTrigger.create({
    trigger: hero, start: 'bottom 35%',
    onEnter: () => nav.classList.add('full'),
    onLeaveBack: () => nav.classList.remove('full', 'compact'),
  });
  // Shrink to a slim bar while reading downwards, open again on the way up.
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => {
      if (self.scroll() < hero.offsetHeight * 0.8) { nav.classList.remove('compact'); return; }
      if (self.progress > 0.995) { nav.classList.remove('compact'); return; }
      if (self.direction > 0 && Math.abs(self.getVelocity()) > 240) nav.classList.add('compact');
      else if (self.direction < 0) nav.classList.remove('compact');
    },
  });
  const openNav = () => nav.classList.remove('compact');
  nav.addEventListener('pointerenter', openNav);
  nav.addEventListener('focusin', openNav);

  [['#idea', '.idea'], ['#book', '.book'], ['#film', '.film']].forEach(([href, sel]) => {
    const link = $(`.topnav a[href="${href}"]`);
    ScrollTrigger.create({
      trigger: href === '#film' ? '#film' : sel, endTrigger: sel, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => link.classList.toggle('act', self.isActive),
    });
  });
  gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

  /* ---------- The idea ---------- */
  revealText($('.idea h2'), HEADING);
  $$('.idea .lead p').forEach((p) => revealText(p));
  gsap.set('.chain article', { '--s': 0 });
  appear('.chain article', {
    y: mobile ? 32 : 60, rotate: mobile ? 0 : 1.8, origin: '0% 100%', stagger: 0.12, start: 'top 88%',
    onBatch: (batch) => gsap.to(batch, { '--s': 1, duration: 1.5, ease: 'expo.inOut', stagger: 0.12 }),
  });
  revealText($('.idea .close'));

  const num = $('[data-count]');
  if (num) {
    const to = +num.dataset.count;
    const o = { v: 0 };
    num.textContent = '0';
    ScrollTrigger.create({
      trigger: num, start: 'top 90%', once: true,
      onEnter: () => gsap.to(o, {
        v: to, duration: 2.4, ease: 'power3.out',
        onUpdate: () => { num.textContent = Math.round(o.v).toLocaleString('en-US'); },
      }),
    });
  }
  appear('.prog2 .t > span', { y: 16 });
  gsap.fromTo('.bars i', { scaleX: 0 }, {
    scaleX: 1, transformOrigin: 'left center', duration: 1.5, ease: 'expo.inOut', stagger: 0.13,
    scrollTrigger: { trigger: '.bars', start: 'top 92%', once: true },
  });
  appear('.keys > div', { y: 24, stagger: 0.08 });

  /* ---------- The presentation ---------- */
  revealText($('.book h2'), HEADING);
  revealText($('.book .head p'));
  appear('.chap button', { y: 16, scale: 0.86, dur: 0.95, stagger: 0.05, ease: 'back.out(2)' });
  frameReveal($('.fb'), 14);

  /* ---------- The film ---------- */
  revealText($('.filmhead h2'), HEADING);
  revealText($('.filmhead p'));

  // Curved edges: the dark film section rises as a dome and opens out flat, then
  // the page below does the same on the way out.
  const DOME = 'M0,100 Q50,-92 100,100 L100,100 L0,100 Z';
  const FLAT = 'M0,0 Q50,0 100,0 L100,100 L0,100 Z';
  $$('.curve').forEach((c) => {
    const span = c.classList.contains('t') ? 0.62 : 0.5;
    const top = () => c.getBoundingClientRect().top + scrollY;
    const start = () => top() - innerHeight;
    // the bottom curve sits near the end of the page, so it must finish before the page does
    const end = () => Math.max(start() + 120, Math.min(start() + innerHeight * span, ScrollTrigger.maxScroll(window) - 6));
    gsap.fromTo($('path', c), { attr: { d: DOME } }, {
      attr: { d: FLAT }, ease: 'none',
      scrollTrigger: { trigger: c, start, end, scrub: 0.6, invalidateOnRefresh: true },
    });
  });

  gsap.from('.vid', {
    y: mobile ? 60 : 110, scale: 0.9, rotate: mobile ? 0 : -3, opacity: 0, duration: 1.7, ease: 'expo.out',
    scrollTrigger: { trigger: '.film', start: 'top 80%', once: true },
  });
  const stack = $('.film .stack');
  const books = $$('i', stack);
  const tilt = [-22, 18, -16, 14];
  books.forEach((b, i) => {
    gsap.from(b, {
      y: mobile ? 90 : 160, rotation: `+=${tilt[i % tilt.length]}`, scale: 0.7, opacity: 0,
      duration: 1.45, ease: 'back.out(1.15)', delay: 0.2 + i * 0.12,
      clearProps: 'transform,opacity',
      onComplete: i === books.length - 1 ? () => stack.classList.add('done') : undefined,
      scrollTrigger: { trigger: stack, start: 'top 86%', once: true },
    });
  });
  if (!mobile) {
    gsap.fromTo(stack, { y: 50 }, {
      y: -60, ease: 'none',
      scrollTrigger: { trigger: '.film', start: 'top bottom', end: 'bottom top', scrub: true },
    });
  }

  /* ---------- Footer ---------- */
  revealText($('.foot h2'), HEADING);
  appear('.foot .role', { y: 18, start: 'top 98%' });
  appear('.ct > *', { y: 22, stagger: 0.08, start: 'top 98%' });
  appear('.foot .fine', { y: 14, start: 'top bottom' });

  /* ---------- Desktop pointer: cursor, magnets, tilt ---------- */
  if (finePointer && !mobile) {
    const cur = document.createElement('div');
    cur.className = 'cursor';
    cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<i class="c-dot"><u></u></i><i class="c-ring"><u><b></b></u></i>';
    document.body.append(cur);
    const [dotEl, ringEl] = cur.children;
    const ring = $('u', ringEl);
    const label = $('b', ringEl);
    const setDX = gsap.quickSetter(dotEl, 'x', 'px');
    const setDY = gsap.quickSetter(dotEl, 'y', 'px');
    const ringX = gsap.quickTo(ringEl, 'x', { duration: 0.45, ease: 'power3.out' });
    const ringY = gsap.quickTo(ringEl, 'y', { duration: 0.45, ease: 'power3.out' });
    const stage = $('#st');
    const video = $('.vid video');
    const btnPrev = $('#pv');
    const btnNext = $('#nx');
    let mode = '';
    let text = '';
    const widths = {};
    const measure = (t) => {
      if (!(t in widths)) { label.textContent = t; widths[t] = label.offsetWidth + 34; }
      return widths[t];
    };
    const apply = (m, t, dark) => {
      cur.classList.toggle('dark', dark);
      if (m === mode && t === text) return;
      mode = m; text = t;
      cur.classList.toggle('link', m === 'link');
      cur.classList.toggle('label', m === 'label');
      if (m === 'label') { ring.style.width = measure(t) + 'px'; label.textContent = t; }
      else ring.style.width = '';
    };
    const read = (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      const dark = !!t.closest('.film');
      if (stage && t.closest('#st')) {
        const r = stage.getBoundingClientRect();
        const right = e.clientX - r.left > r.width / 2;
        const ok = right ? !btnNext.disabled : !btnPrev.disabled;
        return ok ? apply('label', right ? 'Next\u2002→' : '←\u2002Back', false) : apply('', '', false);
      }
      if (video && t.closest('.vid')) {
        const r = video.getBoundingClientRect();
        if (e.clientY < r.bottom - 64) return apply('label', video.paused ? 'Play' : 'Pause', true);
        return apply('link', '', true);
      }
      if (t.closest('.film .stack')) return apply('label', 'Open', true);
      if (t.closest('a, button, [role="button"], label')) return apply('link', '', dark);
      apply('', '', dark);
    };
    let shown = false;
    let last = null;
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      setDX(e.clientX); setDY(e.clientY); ringX(e.clientX); ringY(e.clientY);
      if (!shown) { shown = true; gsap.set(ringEl, { x: e.clientX, y: e.clientY }); cur.classList.add('in'); root.classList.add('has-cursor'); }
      last = { clientX: e.clientX, clientY: e.clientY };
      read(e);
    }, { passive: true });
    // The page moves under a still pointer while scrolling: keep the label honest.
    let rq = 0;
    const reread = () => {
      if (rq || !last || !shown) return;
      rq = requestAnimationFrame(() => {
        rq = 0;
        const t = document.elementFromPoint(last.clientX, last.clientY);
        if (t) read({ target: t, clientX: last.clientX, clientY: last.clientY });
      });
    };
    if (lenis) lenis.on('scroll', reread); else addEventListener('scroll', reread, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => { cur.classList.remove('in'); shown = false; });
    addEventListener('pointerdown', () => cur.classList.add('down'));
    addEventListener('pointerup', () => cur.classList.remove('down'));
    if (video) ['play', 'pause'].forEach((ev) => video.addEventListener(ev, () => { if (mode === 'label' && /Play|Pause/.test(text)) apply('label', video.paused ? 'Play' : 'Pause', true); }));
    const onFullscreen = () => {
      const fs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      root.classList.toggle('has-cursor', !fs && shown);
      cur.style.display = fs ? 'none' : '';
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('webkitfullscreenchange', onFullscreen);

    // Buttons lean towards the pointer.
    $$('.btn, .nb').forEach((b) => {
      const mx = gsap.quickTo(b, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.45)' });
      const my = gsap.quickTo(b, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.45)' });
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        mx((e.clientX - (r.left + r.width / 2)) * 0.28);
        my((e.clientY - (r.top + r.height / 2)) * 0.34);
      });
      b.addEventListener('pointerleave', () => { mx(0); my(0); });
    });

    // The booklet pile tilts towards the pointer.
    gsap.set(stack, { transformPerspective: 900 });
    const rx = gsap.quickTo(stack, 'rotationX', { duration: 0.9, ease: 'power3.out' });
    const ry = gsap.quickTo(stack, 'rotationY', { duration: 0.9, ease: 'power3.out' });
    stack.addEventListener('pointermove', (e) => {
      const r = stack.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 12);
      rx(-((e.clientY - r.top) / r.height - 0.5) * 9);
    });
    stack.addEventListener('pointerleave', () => { rx(0); ry(0); });
  }

  /* ---------- Fullscreen, refresh, deep links ---------- */
  document.addEventListener('fullscreenchange', () => {
    if (!lenis) return;
    if (document.fullscreenElement) lenis.stop(); else lenis.start();
  });
  const refresh = () => ScrollTrigger.refresh();
  addEventListener('load', refresh);
  if (document.fonts) document.fonts.ready.then(refresh);
  if (location.hash && $(location.hash)) {
    addEventListener('load', () => siteScrollTo(location.hash), { once: true });
  }
})();

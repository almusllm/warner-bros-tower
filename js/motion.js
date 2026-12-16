/* Warner Bros. Tower — scroll motion layer
   Smooth scrolling (Lenis) + scroll-triggered reveals (GSAP ScrollTrigger).
   Progressive enhancement: the page is complete without this file, and nothing
   here runs when the visitor prefers reduced motion. */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('motion') || !window.gsap || !window.ScrollTrigger) {
    root.classList.remove('motion');
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const mobile = matchMedia('(max-width: 800px)').matches;
  const RISE = mobile ? 24 : 40;
  const EASE = 'expo.out';

  /* ---------- Smooth scrolling ---------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true, allowNestedScroll: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.addEventListener('fullscreenchange', () =>
      document.fullscreenElement ? lenis.stop() : lenis.start());
  }

  const NAV_OFFSET = -76;
  window.siteScrollTo = (target, offset = NAV_OFFSET) => {
    const el = typeof target === 'string' ? $(target) : target;
    if (lenis) lenis.scrollTo(el ?? 0, { offset: el ? offset : 0, duration: 1.4 });
    else if (el) el.scrollIntoView({ behavior: 'smooth' });
    else scrollTo({ top: 0, behavior: 'smooth' });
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

  /* ---------- Helpers ---------- */
  // Wrap every word in a mask so it can slide up from behind its own edge.
  function splitWords(el) {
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
    return $$('.wi', el);
  }

  const onEnter = (trigger, start = 'top 86%') => ({ trigger, start, once: true });

  function rise(targets, vars = {}, trigger) {
    const els = gsap.utils.toArray(targets);
    if (!els.length) return;
    gsap.from(els, {
      y: RISE, opacity: 0, duration: 1.1, ease: EASE, stagger: 0.09,
      ...vars, scrollTrigger: onEnter(trigger || els[0], vars.start),
    });
  }

  function headline(el) {
    if (!el) return;
    gsap.from(splitWords(el), {
      yPercent: 115, duration: 1.2, ease: EASE, stagger: 0.06,
      scrollTrigger: onEnter(el, 'top 88%'),
    });
  }

  /* ---------- Hero ---------- */
  const hero = $('.hero');
  const intro = gsap.timeline({ defaults: { ease: EASE } });
  intro
    .from('.hero .bg', { opacity: 0, scale: 1.08, duration: 2.4, ease: 'power2.out' }, 0)
    .from(splitWords($('.hero h1')), { yPercent: 115, duration: 1.3, stagger: 0.09 }, 0.2)
    .from('.hero [data-up]', { y: RISE, opacity: 0, duration: 1.1, stagger: 0.1 }, 0.6);
  root.classList.add('ready');

  if (!mobile) {
    gsap.to('.hero .bg', {
      yPercent: 10, ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
    });
    gsap.to('.hero .txt', {
      y: -90, opacity: 0.2, ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
    });
  }

  /* ---------- Pinned nav + progress ---------- */
  const nav = $('.topnav');
  ScrollTrigger.create({
    trigger: hero, start: 'bottom 40%',
    onEnter: () => nav.classList.add('on'),
    onLeaveBack: () => nav.classList.remove('on'),
  });
  [['#idea', '.idea'], ['#book', '.book'], ['#film', '.film']].forEach(([href, sel]) => {
    const link = $(`.topnav a[href="${href}"]`);
    const start = href === '#film' ? '#film' : sel;
    ScrollTrigger.create({
      trigger: start, endTrigger: sel, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => link.classList.toggle('act', self.isActive),
    });
  });
  gsap.to('.progress', {
    scaleX: 1, ease: 'none',
    scrollTrigger: { start: 0, end: 'max', scrub: 0.3 },
  });

  /* ---------- The idea ---------- */
  headline($('.idea h2'));
  rise('.idea .lead p');
  const cards = $$('.chain article');
  rise(cards, { stagger: 0.12 }, '.chain');
  gsap.fromTo(cards, { '--s': 0 }, {
    '--s': 1, duration: 1.4, ease: 'expo.inOut', stagger: 0.12,
    scrollTrigger: onEnter('.chain'),
  });
  rise('.idea .close');

  const num = $('[data-count]');
  if (num) {
    const to = +num.dataset.count, o = { v: 0 };
    num.textContent = '0';
    gsap.to(o, {
      v: to, duration: 2.2, ease: 'power3.out',
      onUpdate: () => { num.textContent = Math.round(o.v).toLocaleString('en-US'); },
      scrollTrigger: onEnter(num, 'top 90%'),
    });
  }
  rise('.prog2 .t>span', {}, '.prog2');
  gsap.from('.bars i', {
    scaleX: 0, transformOrigin: 'left center', duration: 1.4, ease: EASE, stagger: 0.12,
    scrollTrigger: onEnter('.bars', 'top 92%'),
  });
  rise('.keys > div', { stagger: 0.08 }, '.keys');

  /* ---------- The presentation ---------- */
  headline($('.book h2'));
  rise('.book .head p', {}, '.book .head');
  rise('.chap button', { y: 16, stagger: 0.05, duration: 0.9 }, '.chap');
  gsap.from('.fb', {
    y: mobile ? 40 : 90, opacity: 0, scale: 0.965, duration: 1.5, ease: EASE,
    scrollTrigger: onEnter('.fb', 'top 92%'),
  });

  /* ---------- The film ---------- */
  headline($('.filmhead h2'));
  rise('.filmhead p', {}, '.filmhead');
  gsap.from('.vid', {
    y: mobile ? 50 : 90, opacity: 0, scale: 0.94, duration: 1.5, ease: EASE,
    scrollTrigger: onEnter('.film', 'top 78%'),
  });
  const stack = $('.film .stack');
  const books = $$('.stack i', stack);
  const tilt = [-22, 18, -16, 14];
  books.forEach((b, i) => {
    gsap.from(b, {
      y: mobile ? 90 : 150, rotation: `+=${tilt[i % tilt.length]}`, scale: 0.72, opacity: 0,
      duration: 1.4, ease: 'back.out(1.15)', delay: 0.15 + i * 0.12,
      clearProps: 'transform,opacity',
      onComplete: i === books.length - 1 ? () => stack.classList.add('done') : undefined,
      scrollTrigger: onEnter(stack, 'top 84%'),
    });
  });
  if (!mobile) {
    gsap.to(stack, {
      y: -60, ease: 'none',
      scrollTrigger: { trigger: '.film', start: 'top bottom', end: 'bottom top', scrub: true },
    });
  }

  /* ---------- Footer ---------- */
  rise('.foot .row > *', { stagger: 0.12 }, '.foot');
  rise('.foot .fine', {}, '.foot .fine');

  /* Re-measure once images and fonts have settled. */
  const refresh = () => ScrollTrigger.refresh();
  addEventListener('load', refresh);
  document.fonts && document.fonts.ready.then(refresh);
  if (location.hash && $(location.hash)) {
    addEventListener('load', () => siteScrollTo(location.hash), { once: true });
  }
})();

// Everything about the occasions that needs a script, next to
// maverick-wave-occasions.min.css. As a classic script in <head> it picks
// today's occasion before the first paint, so the decoration arrives with the
// page instead of shifting it a moment later. Once the page is there it plays
// the intro and the particles that drift with the scroll.
//
//   <html data-mw-occasions='[{"effect": "snow", "from": "2026-12-05",
//     "until": "2027-02-05", "yearly": true, "scroll": true, "size": "sm"}]'>
//   <script src="maverick-wave-occasions.min.js"></script>
(function () {
  'use strict';

  const EFFECTS = [
    'snow',
    'christmas',
    'newyear',
    'spring',
    'easter',
    'summer',
    'autumn',
    'football',
    'birthday',
    'anniversary',
  ];

  const html = document.documentElement;
  const params = new URLSearchParams(location.search);
  // ?mw-occasion=snow&mw-occasion-size=lg&mw-occasion-scroll&mw-occasion-intro
  // shows an occasion on the live page before anyone books it
  const preview = params.get('mw-occasion');
  let entry = null;

  if (preview !== null) {
    entry = {
      effect: preview,
      size: params.get('mw-occasion-size'),
      scroll: params.has('mw-occasion-scroll'),
      intro: params.has('mw-occasion-intro') && 'preview',
    };
  } else if (html.dataset.mwOccasions) {
    try {
      entry = activeOccasion(JSON.parse(html.dataset.mwOccasions), new Date());
    } catch (error) {
      console.warn('MaverickWave: data-mw-occasions is not valid JSON', error);
    }
  }

  if (entry && EFFECTS.includes(entry.effect)) wear(entry);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', play);
  } else {
    play();
  }

  function wear(occasion) {
    EFFECTS.forEach((name) => html.classList.remove('mw-occasion-' + name));
    html.classList.add('mw-occasion-' + occasion.effect);
    html.classList.toggle('mw-occasion-scroll', !!occasion.scroll);
    html.classList.toggle('mw-occasion-sm', occasion.size === 'sm');
    html.classList.toggle('mw-occasion-lg', occasion.size === 'lg');
    // 'preview' plays on every load, an empty value once per visit
    if (occasion.intro) {
      html.setAttribute(
        'data-mw-occasion-intro',
        occasion.intro === 'preview' ? 'preview' : ''
      );
    } else {
      html.removeAttribute('data-mw-occasion-intro');
    }
  }

  function play() {
    if (reducedMotion()) return;
    const effect = EFFECTS.find((name) =>
      html.classList.contains('mw-occasion-' + name)
    );
    initOccasionArrivals(effect);
    if (!effect) return;

    if (html.classList.contains('mw-occasion-scroll'))
      startOccasionDrift(effect);

    const intro = html.getAttribute('data-mw-occasion-intro');
    const saveData = navigator.connection && navigator.connection.saveData;
    if (
      intro !== null &&
      !saveData &&
      (intro === 'preview' || !occasionSeen(effect))
    ) {
      whenShown(() => playOccasionIntro(effect));
    }
  }

  function reducedMotion() {
    return (
      html.classList.contains('mw-motion-off') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  // The shortest window that contains today wins, so Christmas beats the snow
  // season around it without anyone having to order the list
  function activeOccasion(entries, now) {
    let best = null;

    (Array.isArray(entries) ? entries : []).forEach((candidate) => {
      // An effect this version does not draw must not win the day for nothing
      if (!EFFECTS.includes(candidate.effect)) return;
      const span = occasionWindow(candidate, now);
      if (span && (!best || span.end - span.start < best.length)) {
        best = { entry: candidate, length: span.end - span.start };
      }
    });

    return best && best.entry;
  }

  // Local days, the last one included. A yearly window keeps month and day and
  // may run over New Year - 5 December to 5 February.
  function occasionWindow(candidate, now) {
    const from = localDay(candidate.from);
    const until = localDay(candidate.until);
    if (!from || !until || until < from) return null;

    const years = candidate.yearly
      ? [now.getFullYear() - 1, now.getFullYear()]
      : [from.getFullYear()];

    for (const year of years) {
      const shift = year - from.getFullYear();
      const start = new Date(year, from.getMonth(), from.getDate());
      const end = new Date(
        until.getFullYear() + shift,
        until.getMonth(),
        until.getDate() + 1
      );
      if (start <= now && now < end) return { start, end };
    }

    return null;
  }

  function localDay(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    return match ? new Date(+match[1], match[2] - 1, +match[3]) : null;
  }

  // Once per visit - on every page it would be a nuisance by the third click
  function occasionSeen(effect) {
    try {
      if (sessionStorage.getItem('mw-occasion-intro') === effect) return true;
      sessionStorage.setItem('mw-occasion-intro', effect);
    } catch {
      // Storage blocked: twice is better than never
    }
    return false;
  }

  // After the load, so it does not compete with the page for the first frames,
  // and not into a background tab, where nobody would see it
  function whenShown(run) {
    function visible() {
      if (!document.hidden) return run();
      document.addEventListener('visibilitychange', function wait() {
        if (document.hidden) return;
        document.removeEventListener('visibilitychange', wait);
        run();
      });
    }

    if (document.readyState === 'complete') visible();
    else window.addEventListener('load', visible, { once: true });
  }

  function between(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function signed(min, max) {
    return (Math.random() < 0.5 ? -1 : 1) * between(min, max);
  }

  // CSSOM and not a style attribute - a CSP without 'unsafe-inline' allows
  // the one and drops the other
  function occasionParticle(layer, shape, motion, vars) {
    const el = document.createElement('span');
    el.className =
      'mw-occasion-particle mw-occasion-' + shape + ' mw-occasion-' + motion;
    Object.keys(vars).forEach((name) => el.style.setProperty(name, vars[name]));
    layer.appendChild(el);
  }

  // A phone gets fewer particles than a desktop, a slow device half of that
  function occasionDensity() {
    const area = (window.innerWidth * window.innerHeight) / (1440 * 900);
    const weak =
      (navigator.hardwareConcurrency || 8) <= 4 ||
      (navigator.deviceMemory || 8) <= 4;
    return (
      Math.min(1, Math.max(0.4, area)) * (weak ? 0.5 : 1) * occasionAmount()
    );
  }

  // --mw-occasion-amount, set by mw-occasion-sm / -lg or by the site itself
  function occasionAmount() {
    const amount = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        '--mw-occasion-amount'
      )
    );
    return amount > 0 ? amount : 1;
  }

  // Confetti flips end over end. A leaf or a petal that did the same would
  // spend half its fall edge-on, a sliver nobody reads as a leaf - it mostly
  // turns in the plane and only tilts.
  function occasionAxis(flip) {
    if (flip === 'soft') {
      return (
        between(0.2, 0.6).toFixed(2) + ' ' + between(0, 0.5).toFixed(2) + ' 1'
      );
    }
    return flip ? '1 ' + between(0, 1).toFixed(2) + ' 0.3' : 'z';
  }

  function occasionFall(layer, count, shapes, o) {
    for (let i = 0; i < count; i++) {
      occasionParticle(layer, pick(shapes), o.rising ? 'rising' : 'falling', {
        '--mw-occasion-x': between(-5, 100).toFixed(1) + 'vw',
        '--mw-occasion-drift':
          between(o.drift[0], o.drift[1]).toFixed(1) + 'vw',
        '--mw-occasion-size': between(o.size[0], o.size[1]).toFixed(1) + 'px',
        '--mw-occasion-time': between(o.time[0], o.time[1]).toFixed(2) + 's',
        '--mw-occasion-delay': between(0, o.spread).toFixed(2) + 's',
        '--mw-occasion-sway': between(6, 22).toFixed(0) + 'px',
        '--mw-occasion-sway-time': between(1.2, 2.4).toFixed(2) + 's',
        '--mw-occasion-spin': signed(0.3, o.spin || 0.3).toFixed(2) + 'turn',
        '--mw-occasion-spin-time': between(2.5, 5).toFixed(2) + 's',
        '--mw-occasion-axis': occasionAxis(o.flip),
      });
    }
  }

  // Two confetti cannons in the bottom corners, a second volley a moment later
  function occasionBurst(layer, count, shapes, o) {
    for (let i = 0; i < count; i++) {
      const left = i % 2 === 0;
      occasionParticle(layer, pick(shapes), 'bursting', {
        '--mw-occasion-x': left ? '-2vw' : '100vw',
        '--mw-occasion-dx': (left ? 1 : -1) * between(8, 62) + 'vw',
        '--mw-occasion-peak': between(55, 92) + 'vh',
        '--mw-occasion-size': between(o.size[0], o.size[1]).toFixed(1) + 'px',
        '--mw-occasion-time': between(2.6, 3.6).toFixed(2) + 's',
        '--mw-occasion-delay':
          (between(0, 0.35) + (i % 3 === 2 ? 0.9 : 0)).toFixed(2) + 's',
        '--mw-occasion-spin': signed(1.5, o.spin).toFixed(2) + 'turn',
        '--mw-occasion-spin-time': between(0.8, 1.6).toFixed(2) + 's',
        '--mw-occasion-axis': occasionAxis(o.flip),
      });
    }
  }

  // Glints of sunlight, most of them near the sun in the top right corner
  function occasionTwinkle(layer, count) {
    for (let i = 0; i < count; i++) {
      occasionParticle(layer, 'glint', 'twinkling', {
        '--mw-occasion-x': between(35, 96).toFixed(1) + 'vw',
        '--mw-occasion-y': between(4, 62).toFixed(1) + 'vh',
        '--mw-occasion-size': between(14, 30).toFixed(1) + 'px',
        '--mw-occasion-time': between(1.2, 2.2).toFixed(2) + 's',
        '--mw-occasion-delay': between(0.4, 2.8).toFixed(2) + 's',
        '--mw-occasion-spin': signed(0.1, 0.25).toFixed(2) + 'turn',
      });
    }
  }

  function occasionFireworks(layer, bursts, sparks) {
    const tints = ['#ffd166', '#fff1c1', '#ff6b6b', '#4cc9f0', '#c4a7ff'];

    for (let b = 0; b < bursts; b++) {
      const x = between(14, 86).toFixed(1) + 'vw';
      const y = between(14, 46).toFixed(1) + 'vh';
      const start = b * 0.55 + between(0, 0.2);
      const bang = (start + 0.65).toFixed(2) + 's';

      occasionParticle(layer, 'trail', 'launching', {
        '--mw-occasion-x': x,
        '--mw-occasion-y': y,
        '--mw-occasion-size': '6px',
        '--mw-occasion-delay': start.toFixed(2) + 's',
      });
      occasionParticle(layer, 'flash', 'flashing', {
        '--mw-occasion-x': x,
        '--mw-occasion-y': y,
        '--mw-occasion-size': '26vmin',
        '--mw-occasion-delay': bang,
      });

      for (let i = 0; i < sparks; i++) {
        const inner = i % 3 === 0;
        const angle = (360 / sparks) * i + between(-5, 5);
        const reach = inner ? between(6, 10) : between(14, 22);
        const rad = (angle * Math.PI) / 180;
        occasionParticle(layer, 'spark', 'exploding', {
          '--mw-occasion-x': x,
          '--mw-occasion-y': y,
          '--mw-occasion-dx': (Math.cos(rad) * reach).toFixed(2) + 'vmin',
          '--mw-occasion-dy': (Math.sin(rad) * reach).toFixed(2) + 'vmin',
          '--mw-occasion-angle': (angle + 90).toFixed(0) + 'deg',
          '--mw-occasion-size': inner ? '12px' : '20px',
          '--mw-occasion-tint': tints[b % tints.length],
          '--mw-occasion-time': between(1.3, 1.8).toFixed(2) + 's',
          '--mw-occasion-delay': bang,
        });
      }
    }
  }

  // Attributes only - a style attribute in here would fall to the CSP
  function occasionTree() {
    const lights = [
      [46.5, 46.5],
      [61, 48.5],
      [74.5, 45.1],
      [39, 74],
      [53.7, 77],
      [68.2, 75.6],
      [81.3, 70.3],
      [31.6, 103.7],
      [49.8, 107.5],
      [69.3, 106.5],
      [88.6, 100.3],
    ]
      .map(
        ([x, y]) =>
          '<g class="mw-occasion-tree-light">' +
          `<circle cx="${x}" cy="${y}" r="4.6" fill="url(#mw-tree-light)"/>` +
          `<circle cx="${x}" cy="${y}" r="1.4" fill="#fffbe6"/></g>`
      )
      .join('');

    return (
      '<svg class="mw-occasion-tree" viewBox="0 0 120 150">' +
      '<defs>' +
      '<linearGradient id="mw-tree-fir" x1="0" x2="1"><stop offset="0" stop-color="#2a7a45"/><stop offset=".55" stop-color="#17532d"/><stop offset="1" stop-color="#0d3a1e"/></linearGradient>' +
      '<radialGradient id="mw-tree-light"><stop offset="0" stop-color="#fffbe6"/><stop offset=".35" stop-color="#ffe08a"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="mw-tree-glow"><stop offset="0" stop-color="#fff3b0" stop-opacity=".9"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="mw-tree-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4c2"/><stop offset=".5" stop-color="#f1c84b"/><stop offset="1" stop-color="#b8860b"/></linearGradient>' +
      '</defs>' +
      '<rect x="53" y="108" width="14" height="18" rx="2" fill="#6b4226"/>' +
      '<g fill="url(#mw-tree-fir)">' +
      '<path d="M60 56C70 76 86 94 106 112C84 106 36 106 14 112C34 94 50 76 60 56Z"/>' +
      '<path d="M60 32C68 48 80 64 96 80C80 76 40 76 24 80C40 64 52 48 60 32Z"/>' +
      '<path d="M60 12C66 24 74 36 86 50C76 47 44 47 34 50C46 36 54 24 60 12Z"/>' +
      '</g>' +
      '<g fill="none" stroke="#e9c46a" stroke-width="1.4" stroke-opacity=".85">' +
      '<path d="M40 44Q62 54 80 42"/><path d="M30 70Q60 86 88 66"/><path d="M22 100Q62 118 100 94"/>' +
      '</g>' +
      '<circle cx="54" cy="38" r="3.4" fill="#d62839"/><circle cx="68" cy="39" r="3" fill="#e9b949"/>' +
      '<circle cx="46" cy="62" r="3.4" fill="#e9b949"/><circle cx="74" cy="62" r="3.4" fill="#d62839"/><circle cx="60" cy="66" r="3" fill="#cfd6de"/>' +
      '<circle cx="40" cy="94" r="3.6" fill="#d62839"/><circle cx="62" cy="95" r="3.6" fill="#e9b949"/><circle cx="84" cy="92" r="3.4" fill="#cfd6de"/>' +
      '<g>' +
      lights +
      '</g>' +
      '<circle class="mw-occasion-tree-glow" cx="60" cy="12" r="18" fill="url(#mw-tree-glow)"/>' +
      '<path class="mw-occasion-tree-star" fill="url(#mw-tree-gold)" d="M60 3L62.23 8.93L68.56 9.22L63.61 13.17L65.29 19.28L60 15.8L54.71 19.28L56.39 13.17L51.44 9.22L57.77 8.93Z"/>' +
      '</svg>'
    );
  }

  // One recipe per occasion: what the intro throws, how many, how fast
  function occasionRecipes() {
    const petals = {
      size: [18, 28],
      drift: [12, 40],
      time: [3, 4.2],
      spread: 1.4,
      spin: 1.2,
      flip: 'soft',
    };

    return {
      snow: (layer, n) =>
        occasionFall(layer, n(70), ['flake', 'flake', 'flake', 'crystal'], {
          size: [6, 17],
          drift: [-4, 6],
          time: [4.2, 6.2],
          spread: 2.4,
          spin: 0.5,
        }),
      christmas: (layer, n) => {
        layer.insertAdjacentHTML('beforeend', occasionTree());
        occasionFall(layer, n(34), ['flake', 'flake', 'star'], {
          size: [6, 16],
          drift: [-4, 6],
          time: [4.4, 6.4],
          spread: 2.4,
          spin: 0.6,
        });
      },
      newyear: (layer, n) =>
        occasionFireworks(
          layer,
          Math.min(6, Math.max(3, n(5))),
          Math.max(18, n(36))
        ),
      spring: (layer, n) => occasionFall(layer, n(44), ['petal'], petals),
      easter: (layer, n) => occasionFall(layer, n(44), ['petal'], petals),
      summer: (layer, n) => {
        const sun = document.createElement('div');
        sun.className = 'mw-occasion-sun';
        layer.appendChild(sun);
        occasionTwinkle(layer, n(18));
      },
      autumn: (layer, n) =>
        occasionFall(layer, n(32), ['maple', 'oak', 'birch'], {
          size: [30, 46],
          drift: [-8, 22],
          time: [3, 4.2],
          spread: 1.4,
          spin: 1.5,
          flip: 'soft',
        }),
      football: (layer, n) => {
        occasionBurst(layer, n(80), ['strip'], {
          size: [12, 20],
          spin: 5,
          flip: true,
        });
        occasionBurst(layer, 3, ['ball'], { size: [34, 46], spin: 3 });
      },
      birthday: (layer, n) => {
        occasionBurst(layer, n(90), ['confetti'], {
          size: [10, 15],
          spin: 5,
          flip: true,
        });
        occasionFall(layer, Math.max(4, n(8)), ['balloon'], {
          size: [44, 62],
          drift: [-6, 6],
          time: [3.8, 4.8],
          spread: 0.8,
          rising: true,
        });
      },
      anniversary: (layer, n) =>
        occasionBurst(layer, n(90), ['confetti', 'confetti', 'glint'], {
          size: [10, 16],
          spin: 5,
          flip: true,
        }),
    };
  }

  // Click-through from the first frame; any click, key or scroll takes it
  // away early instead of making the reader wait for it
  function playOccasionIntro(effect) {
    const layer = document.createElement('div');
    layer.className = 'mw-occasion-intro mw-occasion-intro-' + effect;
    layer.setAttribute('aria-hidden', 'true');
    const density = occasionDensity();
    occasionRecipes()[effect](layer, (count) =>
      Math.max(1, Math.round(count * density))
    );
    document.body.appendChild(layer);

    const events = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
    function remove() {
      layer.remove();
      events.forEach((type) => window.removeEventListener(type, leave));
    }
    function leave() {
      layer.classList.add('mw-occasion-leaving');
      setTimeout(remove, 350);
    }

    events.forEach((type) =>
      window.addEventListener(type, leave, { once: true, passive: true })
    );
    layer.addEventListener('animationend', (event) => {
      if (event.target === layer) remove();
    });
  }

  // No view timeline for the card pieces (Firefox before 159): an observer
  // plays them
  function initOccasionArrivals(effect) {
    if (CSS.supports('animation-timeline', 'view()')) return;

    const siteWide =
      effect &&
      document.documentElement.classList.contains('mw-occasion-scroll');
    const hosts = [
      ...document.querySelectorAll(
        siteWide
          ? '.mw-card:not(.mw-card-link), .mw-panel, .mw-testimonial, .mw-occasion-spot'
          : '.mw-occasion-scroll:not(:root)'
      ),
    ].filter((el) => el.getBoundingClientRect().top >= window.innerHeight);
    if (!hosts.length) return;

    const obs = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          // In over the top edge: same as the reveals, already arrived
          if (entry.boundingClientRect.top < 0) {
            entry.target.classList.remove('mw-occasion-waiting');
            return;
          }
          entry.target.classList.replace(
            'mw-occasion-waiting',
            'mw-occasion-arriving'
          );
        });
      },
      { threshold: 0.15 }
    );

    hosts.forEach((el) => {
      el.classList.add('mw-occasion-waiting');
      obs.observe(el);
    });
  }

  // Not CSS.supports, and not window.ScrollTimeline either: Firefox has both
  // since 159, but plays every lap over the whole page instead of sharing the
  // scroll out, and pieces that crawl read as stuck. An engine that shares
  // reports the two laps as one full timeline - asked of the behaviour, so a
  // fixed release takes the scrubbed path on its own.
  function scrollSharesLaps() {
    if (!window.ScrollTimeline) return false;
    try {
      const root = document.documentElement;
      const probe = root.animate(null, {
        iterations: 2,
        timeline: new ScrollTimeline({ source: root }),
      });
      const active = String(probe.effect.getComputedTiming().activeDuration);
      probe.cancel();
      return active === '100%';
    } catch {
      return false;
    }
  }

  // Scrubbed by the scroll on the compositor, so it stands still whenever the
  // page does. A lap is a little more than a screen of scrolling, which makes
  // the count a matter of page length.
  function startOccasionDrift(effect) {
    const layer = document.createElement('div');
    layer.className = 'mw-occasion-drift';
    layer.setAttribute('aria-hidden', 'true');
    const driven = !scrollSharesLaps();
    // Before the append, or the particles start on the clock and park mid-lap
    if (driven) layer.classList.add('mw-occasion-driven');
    if (effect === 'summer') occasionBeams(layer);
    else occasionDriftParticles(layer, effect);
    document.body.appendChild(layer);
    if (driven) driveOccasionDrift(layer);

    function laps() {
      const scrollable = document.documentElement.scrollHeight - innerHeight;
      layer.style.setProperty(
        '--mw-occasion-laps',
        String(Math.max(1, Math.round(scrollable / (innerHeight * 1.2))))
      );
    }
    laps();
    window.addEventListener('load', laps);
    window.addEventListener('resize', laps, { passive: true });
  }

  // Hands the CSS the progress scroll(root) would; hidden where that is idle
  function driveOccasionDrift(layer) {
    const root = document.documentElement;
    let queued = false;

    const update = () => {
      queued = false;
      const scrollable = root.scrollHeight - root.clientHeight;
      const progress =
        scrollable > 0 ? Math.min(1, Math.max(0, scrollY / scrollable)) : 0;
      layer.style.visibility = scrollable > 0 ? '' : 'hidden';
      layer.style.setProperty('--mw-occasion-progress', progress.toFixed(4));
    };

    const request = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };

    update();
    window.addEventListener('load', request);
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request, { passive: true });
  }

  // Sizes at a 1280px window, scaled with it within limits. Smaller than this a
  // leaf on the page reads as a speck, and a speck as a rendering fault.
  function occasionDriftParticles(layer, effect) {
    const shapes = {
      snow: ['flake', 'flake', 'crystal'],
      christmas: ['flake', 'flake', 'star'],
      newyear: ['glint'],
      spring: ['petal'],
      easter: ['petal'],
      autumn: ['maple', 'oak', 'birch'],
      football: ['strip'],
      birthday: ['confetti'],
      anniversary: ['confetti', 'glint'],
    }[effect];
    const sizes = {
      flake: [9, 16],
      crystal: [16, 22],
      star: [14, 20],
      glint: [16, 24],
      petal: [18, 26],
      maple: [28, 40],
      oak: [28, 40],
      birch: [24, 34],
      strip: [12, 18],
      confetti: [11, 17],
    };
    const scale = Math.min(1.15, Math.max(0.85, window.innerWidth / 1280));
    const count = Math.round(
      (window.innerWidth < 768 ? 11 : 18) * occasionAmount()
    );

    for (let i = 0; i < count; i++) {
      const shape = shapes[i % shapes.length];
      const soft = ['maple', 'oak', 'birch', 'petal'].includes(shape);
      const start = ((i * 37) % 100) * 0.3;
      occasionParticle(layer, shape, 'falling', {
        '--mw-occasion-x':
          ((i + between(0.1, 0.9)) * (100 / count)).toFixed(1) + 'vw',
        '--mw-occasion-size':
          (between(sizes[shape][0], sizes[shape][1]) * scale).toFixed(1) + 'px',
        '--mw-occasion-start': start.toFixed(1) + '%',
        // The start again as a number - a calc() cannot turn a % into one
        '--mw-occasion-from': (start / 100).toFixed(3),
        '--mw-occasion-lap': String(i % 3),
        '--mw-occasion-drift': between(-6, 6).toFixed(1) + 'vw',
        '--mw-occasion-sway': between(8, 24).toFixed(0) + 'px',
        '--mw-occasion-spin': signed(0.5, 2).toFixed(2) + 'turn',
        '--mw-occasion-axis': occasionAxis(
          soft ? 'soft' : ['confetti', 'strip'].includes(shape)
        ),
      });
    }
  }

  // Summer has no particles, it has rays - fanned out from above the top right
  // corner and swinging with the scroll
  function occasionBeams(layer) {
    const count = Math.round(5 * Math.min(1.4, occasionAmount()));

    for (let i = 0; i < count; i++) {
      occasionParticle(layer, 'beam', 'beaming', {
        '--mw-occasion-size': between(9, 16).toFixed(1) + 'vw',
        '--mw-occasion-angle':
          (24 + (i * 54) / Math.max(1, count - 1) + between(-3, 3)).toFixed(1) +
          'deg',
        '--mw-occasion-lap': String(i % 2),
      });
    }
  }
})();

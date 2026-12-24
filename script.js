/* script.js: page behaviour. Scrolling, reveals, project demos and camera control.
   The 3D scenes live in js/stage.js, the chatbot in js/robo.js. */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, S = Stage.state;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => Stage.calm || reduced.matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const wide = () => innerWidth >= 900;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const EMAIL = 'iamishusaini@gmail.com';
  const Page = (window.Page = {});

  /* ---------- scrolling ---------- */

  let lenis = null;
  if (window.Lenis && !reduced.matches) {
    lenis = new Lenis({ lerp: 0.12 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  Page.goTo = (target) => {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    if (lenis && !calm()) lenis.scrollTo(el, { duration: 1.7, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: 'auto' });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains('skip')) return;
    e.preventDefault();
    closeMenu();
    Page.goTo(a.getAttribute('href'));
    history.replaceState(null, '', a.getAttribute('href'));
  });

  /* ---------- top bar ---------- */

  const top = $('#top'), menuButton = $('#menu-button'), paper = $('#paper');
  const closeMenu = () => { top.classList.remove('open'); menuButton.setAttribute('aria-expanded', 'false'); menuButton.textContent = 'Menu'; if (lenis) lenis.start(); };
  menuButton.addEventListener('click', () => {
    if (top.classList.contains('open')) return closeMenu();
    top.classList.add('open'); menuButton.setAttribute('aria-expanded', 'true'); menuButton.textContent = 'Close';
    if (lenis) lenis.stop();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  const spots = [['#work', '#records'], ['#experience', '.marquee'], ['#skills', '#resume'], ['#resume', '#contact'], ['#contact', null]].map(([from, to]) => ({ link: $(`.menu a[href="${from}"]`), from: $(from), to: to && $(to) }));
  let lastY = 0;
  function onScroll() {
    const y = scrollY, r = paper.getBoundingClientRect();
    top.classList.toggle('on-paper', r.top < 34 && r.bottom > 34);
    top.classList.toggle('moved', y > 60);
    if (Math.abs(y - lastY) > 6) { top.classList.toggle('away', y > lastY && y > 300 && !top.contains(document.activeElement)); lastY = y; }
    const mid = innerHeight * 0.4;
    for (const s of spots) {
      const on = s.from.getBoundingClientRect().top <= mid && (!s.to || s.to.getBoundingClientRect().top > mid);
      if (on) s.link.setAttribute('aria-current', 'true'); else s.link.removeAttribute('aria-current');
    }
  }
  addEventListener('scroll', onScroll, { passive: true });

  /* ---------- the name: letter weight = how sure the classifier is ---------- */

  const NAME = ['I', 'S', 'H', 'U'], letters = $$('#letters b');
  const weight = [0, 0, 0, 0], aim = [0, 0, 0, 0];
  let full = false, nextSign = 0, signAt = 0;
  Stage.onhand = (points, scene) => {
    if (scene !== 'hero' || full) return;
    const score = Hand.classify(points);
    NAME.forEach((l, i) => { aim[i] = score[l]; });
    if (cam.on) spell(score);
  };
  const setLetters = (v) => NAME.forEach((_, i) => { aim[i] = v; });
  const LOOP = [['rest', 2800], ['I', 1500], ['S', 1500], ['H', 1700], ['U', 1700]];
  function runName(time, delta) {
    const k = calm() ? 1 : 1 - Math.exp((-delta / 1000) * 8);
    letters.forEach((el, i) => {
      if (Math.abs(aim[i] - weight[i]) < 0.003) return;
      weight[i] += (aim[i] - weight[i]) * k;
      el.style.setProperty('--p', weight[i].toFixed(3));
    });
    if (booting || cam.on || Stage.scene !== 'hero' || document.hidden) return;
    if (calm()) { full = true; setLetters(1); S.sign = 'rest'; return; }
    if (time * 1000 > signAt) {
      const [sign, hold] = LOOP[nextSign];
      S.sign = sign; full = sign === 'rest'; if (full) setLetters(1);
      signAt = time * 1000 + hold; nextSign = (nextSign + 1) % LOOP.length;
    }
  }
  letters.forEach((el) => el.addEventListener('click', () => {
    if (cam.on) return;
    full = false; S.sign = el.dataset.l; signAt = gsap.ticker.time * 1000 + 3600; nextSign = 0; Stage.wake(2500);
  }));

  // While the page loads, the name fills in letter by letter.
  let booting = true;
  async function boot() {
    const fonts = Promise.all([document.fonts.load('700 46px Anek'), document.fonts.load('400 18px Anek')]);
    await Promise.race([fonts, wait(1800)]);
    const started = Stage.start($('#stage'));
    if (!started || calm()) { full = true; setLetters(1); }
    else { full = true; for (let i = 0; i < 4; i++) { aim[i] = 1; await wait(230); } }
    signAt = gsap.ticker.time * 1000 + 2600; nextSign = 1;
    booting = false;
    reveal();
    ScrollTrigger.refresh();
    onScroll();
    if (location.hash.length > 1) { const el = document.getElementById(location.hash.slice(1)); if (el) setTimeout(() => (lenis ? lenis.scrollTo(el, { immediate: true, force: true }) : el.scrollIntoView()), 80); }
  }
  gsap.ticker.add(runName);

  /* ---------- reveals ---------- */

  function reveal() {
    if (reduced.matches) return;
    gsap.from('.hero-foot > *, .top > *', { autoAlpha: 0, y: 22, duration: 1.1, stagger: 0.08, ease: 'power3.out', clearProps: 'all' });
    $$('[data-lines]').forEach((el) => SplitText.create(el, {
      type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true,
      onSplit: (self) => gsap.from(self.lines, { yPercent: 108, duration: 1.15, stagger: 0.09, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }),
    }));
    const words = SplitText.create('#big span', { type: 'words' }).words;
    gsap.fromTo(words, { opacity: 0.12 }, { opacity: 1, stagger: 0.06, ease: 'none', scrollTrigger: { trigger: '#about', start: 'top 55%', end: 'bottom 100%', scrub: 0.4 } });
    // On wide screens a project's text sits still, so its parts arrive with the section.
    $$('.work .copy').forEach((c) => {
      const parts = $$(':scope > :not([data-lines])', c), from = { autoAlpha: 0, y: 26, duration: 0.9, ease: 'power3.out' };
      if (wide()) gsap.from(parts, { ...from, stagger: 0.1, scrollTrigger: { trigger: c.parentElement, start: 'top 45%', once: true } });
      else parts.forEach((el) => gsap.from(el, { ...from, scrollTrigger: { trigger: el, start: 'top 94%', once: true } }));
    });
    $$('.job > *, .earlier > *, .facts > div, .rows li, .skills .row, .intro, .mail').forEach((el) =>
      gsap.from(el, { autoAlpha: 0, y: 26, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 94%', once: true } }));
    $$('[data-count]').forEach((el) => {
      const end = +el.dataset.count, o = { v: 0 };
      gsap.to(o, { v: end, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true }, onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('en-US'); } });
    });
    gsap.fromTo('.curve', { scaleY: 1 }, { scaleY: 0, ease: 'none', scrollTrigger: { trigger: '#paper', start: 'top 100%', end: 'top 10%', scrub: true } });
    gsap.fromTo('#sheets img:first-child', { rotate: 1, xPercent: -10 }, { rotate: 6, xPercent: 0, ease: 'none', scrollTrigger: { trigger: '#sheets', start: 'top 95%', end: 'top 25%', scrub: 0.6 } });
    gsap.fromTo('#sheets img:last-child', { rotate: 0, xPercent: 10 }, { rotate: -3, xPercent: 0, ease: 'none', scrollTrigger: { trigger: '#sheets', start: 'top 95%', end: 'top 25%', scrub: 0.6 } });
  }

  // A text column taller than the window scrolls to its end before it sticks.
  const stick = () => $$('.work .copy').forEach((el) => el.style.setProperty('--stick', Math.min(0, innerHeight - el.offsetHeight) + 'px'));
  const sizes = new ResizeObserver(stick);
  $$('.work .copy').forEach((el) => sizes.observe(el));
  addEventListener('resize', stick);

  /* ---------- pointer details ---------- */

  const cursor = $('#cursor');
  if (mouse) {
    const cx = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' }), cy = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });
    addEventListener('pointermove', (e) => {
      if (cam.on || e.pointerType !== 'mouse') return;
      cx(e.clientX); cy(e.clientY);
      const t = e.target;
      cursor.classList.toggle('seen', !(t.closest && t.closest('#slot-keys, .bot, .cam')));
      cursor.classList.toggle('over', !!(t.closest && t.closest('a, button, label, #letters b')));
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.remove('seen'));
    $$('[data-magnet]').forEach((el) => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.7, ease: 'elastic.out(1, 0.45)' }), my = gsap.quickTo(el, 'y', { duration: 0.7, ease: 'elastic.out(1, 0.45)' });
      el.addEventListener('pointermove', (e) => { if (calm()) return; const r = el.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * 0.32); my((e.clientY - r.top - r.height / 2) * 0.42); });
      el.addEventListener('pointerleave', () => { mx(0); my(0); });
    });
    const sheets = $('#sheets');
    sheets.addEventListener('pointermove', (e) => { if (calm()) return; const r = sheets.getBoundingClientRect(); gsap.to(sheets, { rotateY: ((e.clientX - r.left) / r.width - 0.5) * 16, rotateX: -((e.clientY - r.top) / r.height - 0.5) * 12, transformPerspective: 1300, duration: 0.7 }); });
    sheets.addEventListener('pointerleave', () => gsap.to(sheets, { rotateX: 0, rotateY: 0, duration: 1 }));
  }
  $$('#rows a').forEach((a) => {
    const on = () => { if (wide()) { S.preview = a.dataset.preview; Stage.wake(2500); } }, off = () => { if (S.preview === a.dataset.preview) S.preview = null; Stage.wake(2500); };
    a.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && on()); a.addEventListener('pointerleave', off);
    a.addEventListener('focus', on); a.addEventListener('blur', off);
  });

  /* ---------- small helpers for the demos ---------- */

  const press = (group, el) => $$('button', group).forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
  // Repeats a step while its scene is on screen, until the visitor takes over.
  function autoplay(scene, every, step) {
    let on = true, t = 0;
    gsap.ticker.add((time) => { if (!on || calm() || document.hidden || Stage.scene !== scene) { t = time; return; } if (time - t > every) { t = time; step(); } });
    return () => { on = false; };
  }

  /* ---------- ROBO ---------- */

  const route = $('#route'), stops = $$('li', route), roboOut = $('#robo-out');
  const SAY = [
    { heard: '“Hey Robo, open the browser”', tool: 'open an app', reply: '“Opening your browser.”' },
    { heard: '“Hey Robo, volume kam karo”', tool: 'change the volume', reply: '“Volume kam kar diya.”' },
    { heard: 'हे रोबो, ब्राउज़र खोलो', tool: 'open an app', reply: 'ब्राउज़र खुल रहा है।' },
  ];
  let roboRun = 0;
  async function askRobo(n) {
    const run = ++roboRun, s = SAY[n], still = () => run === roboRun, quick = calm();
    const go = async (i, text) => {
      if (!still()) return;
      stops.forEach((el, k) => el.classList.toggle('on', k === i));
      gsap.to(route, { '--at': i + (i === 3 ? 1 : 0.02), duration: quick ? 0 : 0.8, ease: 'power2.inOut' });
      roboOut.textContent = text;
      await wait(quick ? 900 : 2100);
    };
    route.style.setProperty('--at', 0); route.style.setProperty('--going', 1);
    S.listen = 1; Stage.wake(12000);
    await go(0, `Vosk hears ${s.heard} on the PC itself, with no internet.`);
    if (!still()) return;
    S.listen = 0.3;
    await go(1, S.offline ? 'Gemini is cut off, so the local Ollama model works out what you want.' : 'Gemini works out what you want.');
    await go(2, `It picks one of its 40+ tools: ${s.tool}.`);
    if (!still()) return;
    S.listen = 0; S.voice = 1;
    await go(3, `Kokoro speaks the reply: ${s.reply}`);
    if (still()) S.voice = 0;
  }
  $('#robo-say').addEventListener('click', (e) => { const b = e.target.closest('[data-say]'); if (b) askRobo(+b.dataset.say); });
  $('#robo-offline').addEventListener('change', (e) => {
    S.offline = e.target.checked; route.classList.toggle('offline', S.offline);
    roboOut.textContent = S.offline ? 'Gemini is cut off. Requests now go to the local Ollama model.' : 'Gemini is back. Ollama waits as the backup.';
  });

  /* ---------- GTA PIET ---------- */

  const slotGta = $('#slot-gta'), driveButton = $('#drive'), nightButton = $('#night'), pad = $('#pad'), driveOut = $('#drive-out'), held = new Set();
  function setDrive(on) {
    S.drive = on; S.goal = null; held.clear(); steer();
    driveButton.setAttribute('aria-pressed', String(on)); $('span', driveButton).textContent = on ? 'Stop driving' : 'Drive the bus';
    slotGta.classList.toggle('driving', on); pad.hidden = !(on && !mouse);
    driveOut.textContent = on ? (mouse ? 'Use the arrow keys or WASD, or hold the mouse on the campus and the bus follows.' : 'Use the arrows, or hold a spot on the campus and the bus follows.') : 'A scan-style model made for this page. The real game runs in Unity.';
    Stage.wake(3000);
  }
  function steer() { S.turn = (held.has('left') ? 1 : 0) - (held.has('right') ? 1 : 0); S.gas = (held.has('up') ? 1 : 0) - (held.has('down') ? 0.6 : 0); Stage.wake(3000); }
  Page.night = (on) => { S.night = on; nightButton.setAttribute('aria-pressed', String(on)); $('span', nightButton).textContent = on ? 'Switch to day' : 'Switch to night'; Stage.wake(3000); };
  Page.drive = setDrive;
  driveButton.addEventListener('click', () => { setDrive(!S.drive); if (S.drive && !wide()) slotGta.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
  nightButton.addEventListener('click', () => Page.night(!S.night));
  const ARROWS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
  addEventListener('keydown', (e) => {
    const k = ARROWS[e.key] || ARROWS[e.key.toLowerCase && e.key.toLowerCase()];
    if (!S.drive || !k || /INPUT|TEXTAREA/.test(e.target.tagName) || Stage.scene !== 'gta') return;
    e.preventDefault(); S.goal = null; held.add(k); steer();
  });
  addEventListener('keyup', (e) => { const k = ARROWS[e.key] || ARROWS[e.key.toLowerCase && e.key.toLowerCase()]; if (k) { held.delete(k); steer(); } });
  $$('button', pad).forEach((b) => {
    const set = (on) => (e) => { e.preventDefault(); e.stopPropagation(); b.classList.toggle('held', on); if (on) { S.goal = null; held.add(b.dataset.pad); } else held.delete(b.dataset.pad); steer(); };
    b.addEventListener('pointerdown', set(true)); ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => b.addEventListener(n, set(false)));
  });
  const follow = (e) => { if (S.drive) S.goal = Stage.toGround(e.clientX, e.clientY); Stage.wake(3000); };
  slotGta.addEventListener('pointerdown', (e) => { if (!S.drive) return; slotGta.setPointerCapture(e.pointerId); follow(e); });
  slotGta.addEventListener('pointermove', (e) => { if (S.goal) follow(e); });
  ['pointerup', 'pointercancel'].forEach((n) => slotGta.addEventListener(n, () => { S.goal = null; }));

  /* ---------- Gesture to Voice ---------- */

  const SIGNS = { open: ['Hello', 'नमस्ते'], thumbsUp: ['Yes', 'हाँ'], S: ['Stop', 'रुको'], I: ['Wait', 'रुकिए'], okay: ['Okay', 'ठीक है'], love: ['I love you', 'मैं प्यार करता हूँ'] };
  const signBox = $('#signs'), saidEn = $('#said-en'), saidHi = $('#said-hi'), speakOut = $('#speak-out');
  let voiceTimer;
  const pulse = (ms) => { clearTimeout(voiceTimer); S.voice = 1; Stage.wake(ms + 1500); voiceTimer = setTimeout(() => { S.voice = 0; }, ms); };
  Page.sign = (name) => {
    S.sign2 = name; [saidEn.textContent, saidHi.textContent] = SIGNS[name];
    press(signBox, $(`[data-sign="${name}"]`, signBox)); pulse(1100);
  };
  const stopSigns = autoplay('gesture', 3.2, () => { const all = Object.keys(SIGNS); Page.sign(all[(all.indexOf(S.sign2) + 1) % all.length]); });
  signBox.addEventListener('click', (e) => { const b = e.target.closest('[data-sign]'); if (b) { stopSigns(); Page.sign(b.dataset.sign); speakOut.textContent = ''; } });

  Page.speak = (text, lang) => {
    if (!('speechSynthesis' in window)) return 'none';
    const voices = speechSynthesis.getVoices(), want = lang === 'hi' ? /^hi/i : /^en[-_]IN/i;
    const voice = voices.find((v) => want.test(v.lang)) || (lang === 'hi' ? null : voices.find((v) => /^en/i.test(v.lang)));
    if (lang === 'hi' && voices.length && !voice) return 'no-voice';
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'; if (voice) u.voice = voice; u.rate = 0.98;
    u.onstart = () => { clearTimeout(voiceTimer); S.voice = 1; Stage.wake(20000); };
    u.onend = u.onerror = () => { S.voice = 0; };
    speechSynthesis.speak(u);
    return 'ok';
  };
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  $$('[data-speak]').forEach((b) => b.addEventListener('click', () => {
    stopSigns();
    const r = Page.speak(SIGNS[S.sign2][b.dataset.speak === 'hi' ? 1 : 0], b.dataset.speak);
    speakOut.textContent = r === 'no-voice' ? 'This device has no Hindi voice installed. Try it on an Android phone with Chrome.' : r === 'none' ? 'This browser cannot speak text aloud.' : '';
    if (r !== 'ok') pulse(1100);
  }));

  /* ---------- Swastik Care ---------- */

  const devices = $('#devices');
  const setDevice = (d) => { S.device = d; press(devices, $(`[data-device="${d}"]`, devices)); Stage.wake(2500); };
  const stopDevices = autoplay('swastik', 4.2, () => setDevice(S.device === 'phone' ? 'desktop' : 'phone'));
  devices.addEventListener('click', (e) => { const b = e.target.closest('[data-device]'); if (b) { stopDevices(); setDevice(b.dataset.device); } });

  /* ---------- Air Keyboard ---------- */

  const slotKeys = $('#slot-keys'), airText = $('#air-text'), airSend = $('#air-send');
  let keyTimer, demo = true;
  const keyAt = (p) => Stage.keys.findIndex((k) => Math.abs(p.x - k.x) < k.w / 2 + 0.012 && Math.abs(p.y - k.y) < 0.103);
  function overKeys(x, y) {
    const p = Stage.toLocal(x, y);
    if (!p) return -1;
    S.key.x = clamp(p.x, -1.05, 1.05); S.key.y = clamp(p.y, -0.7, 0.6); Stage.wake(1500);
    return (S.key.hover = keyAt(p));
  }
  function hit(i) {
    if (i < 0) return;
    const ch = Stage.keys[i].ch;
    S.key.hit = i; S.key.at = Stage.now(); Stage.wake(1500);
    clearTimeout(keyTimer); keyTimer = setTimeout(() => { S.key.hit = -1; }, 330);
    airText.value = (ch === 'back' ? airText.value.slice(0, -1) : airText.value + (ch === 'space' ? ' ' : ch.toLowerCase())).slice(0, 80);
    mailText();
  }
  const mailText = () => { airSend.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Hello from your portfolio')}` + (airText.value.trim() ? `&body=${encodeURIComponent(airText.value.trim())}` : ''); };
  const endDemo = () => { if (demo) { demo = false; airText.value = ''; mailText(); } };
  slotKeys.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { endDemo(); overKeys(e.clientX, e.clientY); } });
  slotKeys.addEventListener('pointerdown', (e) => { endDemo(); hit(overKeys(e.clientX, e.clientY)); });
  airText.addEventListener('focus', endDemo);
  airText.addEventListener('input', mailText);
  airText.addEventListener('keydown', (e) => { // a real keyboard moves the floating keys too
    const i = Stage.keys.findIndex((k) => k.ch === (e.key === ' ' ? 'space' : e.key === 'Backspace' ? 'back' : e.key.toUpperCase()));
    if (i < 0) return;
    gsap.to(S.key, { x: Stage.keys[i].x, y: Stage.keys[i].y, duration: 0.12, overwrite: true });
    S.key.hit = i; S.key.at = Stage.now(); Stage.wake(1500); clearTimeout(keyTimer); keyTimer = setTimeout(() => { S.key.hit = -1; }, 330);
  });
  let typed = 0; // until someone joins in, the hand types a greeting by itself
  autoplay('keys', 0.62, () => {
    if (!demo) return;
    const text = 'HI ISHU', ch = text[typed];
    if (ch === undefined) return;
    const i = Stage.keys.findIndex((k) => k.ch === (ch === ' ' ? 'space' : ch)), k = Stage.keys[i];
    typed++;
    gsap.to(S.key, { x: k.x, y: k.y, duration: 0.36, ease: 'power2.inOut', onComplete: () => { if (demo) hit(i); } });
  });

  /* ---------- Interview Platform ---------- */

  const faces = $('#faces'), talkQ = $('#talk-q'), talkA = $('#talk-a');
  const setFace = (f) => { S.face = f; press(faces, $(`[data-face="${f}"]`, faces)); Stage.wake(2000); };
  faces.addEventListener('click', (e) => { const b = e.target.closest('[data-face]'); if (b) setFace(b.dataset.face); });
  const START = { q: '“Tell me about a project you built.”', a: [['I made an app.', 0, 'vague'], ['I built an app that 40 students used.', 1, 'clear']] };
  const NEXT = {
    vague: { q: '“Who used it, and what changed for them?”', a: [['It saved them time.', 0], ['It cut a two-hour job to ten minutes.', 1]] },
    clear: { q: '“What was the hardest part?”', a: [['There were some bugs.', 0], ['It loaded slowly, so I cached the data.', 1]] },
  };
  const CARD = [
    ['Short and direct.', 'Say who used it, what changed, and by how much.'],
    ['One answer had real detail.', 'Give every answer a number or an example.'],
    ['Clear examples with real numbers.', 'Add what you would do differently next time.'],
  ];
  let points = 0;
  function ask(step, last) {
    talkQ.className = ''; talkQ.textContent = step.q; talkA.textContent = '';
    step.a.forEach(([text, good, key]) => {
      const b = document.createElement('button'), s = document.createElement('span');
      b.type = 'button'; b.className = 'btn small'; s.textContent = text; b.append(s);
      b.addEventListener('click', () => { points += good; setFace(good ? 'happy' : 'neutral'); if (last) score(); else ask(NEXT[key], true); });
      talkA.append(b);
    });
  }
  function score() {
    const [good, better] = CARD[points];
    talkQ.className = 'score'; talkQ.textContent = ''; talkA.textContent = '';
    [['Strength: ', good], ['To improve: ', better]].forEach(([l, t], i) => { const st = document.createElement('strong'); st.textContent = l; if (i) talkQ.append(document.createElement('br')); talkQ.append(st, t); });
    const b = document.createElement('button'), s = document.createElement('span');
    b.type = 'button'; b.className = 'btn small'; s.textContent = 'Start again'; b.append(s);
    b.addEventListener('click', () => { points = 0; ask(START); });
    talkA.append(b);
  }
  ask(START);

  /* ---------- 50,000 records ---------- */

  const phases = $$('.phase span');
  const phase = (n) => phases.forEach((el, i) => el.classList.toggle('on', i === n));
  // One screen tall. The dots tidy themselves up by themselves, so nobody has to scroll through it.
  const tidy = gsap.timeline({ paused: true, onUpdate: () => Stage.wake(1500) })
    .to(S, { records: 1, duration: 1.1, ease: 'power2.inOut' }, 0.35).call(phase, [1], 0.8)
    .to(S, { records: 2, duration: 1.1, ease: 'power2.inOut' }, 1.95).call(phase, [2], 2.4);
  ScrollTrigger.create({
    trigger: '#records', start: 'top 60%', end: 'bottom top',
    onEnter: () => { if (calm()) { tidy.progress(1); phase(2); } else tidy.play(); },
    onLeaveBack: () => { tidy.pause(0); phase(0); },
  });

  /* ---------- months chart ---------- */

  const months = $('#months'), monthOf = (s) => { if (s === 'now') { const d = new Date(); return d.getFullYear() * 12 + d.getMonth(); } const [y, m] = s.split('-'); return +y * 12 + +m - 1; };
  const first = monthOf('2025-07'), lastMonth = Math.max(monthOf('now'), monthOf('2026-06')), span = lastMonth - first + 1;
  for (let m = first; m <= lastMonth; m++) {
    if (m % (wide() ? 3 : 6) !== 0 && m !== first) continue;
    if (m !== first && m - first < (wide() ? 2 : 4)) continue;
    const i = document.createElement('i');
    i.style.left = ((m - first) / span) * 100 + '%';
    i.dataset.t = new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    months.append(i);
  }
  $$('.bar', months).forEach((b) => {
    const a = monthOf(b.dataset.from), z = b.dataset.to === 'now' ? lastMonth : monthOf(b.dataset.to);
    b.style.left = ((a - first) / span) * 100 + '%'; b.style.width = ((z - a + 1) / span) * 100 + '%';
    const fit = () => { b.classList.remove('out'); b.classList.toggle('out', $('span', b).offsetWidth + 28 > b.offsetWidth); };
    new ResizeObserver(fit).observe(months);
    if (!reduced.matches) gsap.fromTo(b, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 -700% 0 0)', duration: 1.8, ease: 'power3.inOut', scrollTrigger: { trigger: months, start: 'top 82%', once: true } });
  });

  /* ---------- moving line of text ---------- */

  const line = $('#marquee');
  if (!reduced.matches) {
    line.innerHTML += line.innerHTML; line.innerHTML += line.innerHTML;
    let x = 0, skew = 0, dir = -1, inView = false;
    ScrollTrigger.create({ trigger: line, start: 'top bottom', end: 'bottom top', onToggle: (t) => { inView = t.isActive; } });
    gsap.ticker.add((_, delta) => {
      if (!inView || calm()) return;
      const v = lenis ? lenis.velocity : 0;
      if (Math.abs(v) > 0.4) dir = v > 0 ? -1 : 1;
      x += dir * (delta / 1000) * (90 + Math.min(1400, Math.abs(v) * 42));
      const loop = line.scrollWidth / 4;
      x = ((x % loop) - loop) % loop;
      skew += (clamp(v * -0.5, -9, 9) - skew) * 0.1;
      line.style.transform = `translate3d(${x.toFixed(1)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
    });
  }

  /* ---------- skills ---------- */

  const wall = $('#wall'), pick = $('#skill-pick');
  Page.skills = (key) => {
    const off = pick.dataset.on === key, on = off ? '' : key;
    pick.dataset.on = on; press(pick, on ? $(`[data-use="${on}"]`, pick) : null); wall.classList.toggle('picked', !!on);
    $$('dd span', wall).forEach((s) => s.classList.toggle('on', !!on && (s.dataset.in || '').split(' ').includes(on)));
  };
  pick.addEventListener('click', (e) => { const b = e.target.closest('[data-use]'); if (b) Page.skills(b.dataset.use); });

  /* ---------- contact ---------- */

  const copyButton = $('#copy-mail');
  Page.copyMail = async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(EMAIL); } catch (e) {
      const t = document.createElement('textarea'); t.value = EMAIL; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; } t.remove();
    }
    $('span', copyButton).textContent = ok ? 'Email copied' : EMAIL;
    setTimeout(() => { $('span', copyButton).textContent = 'Copy email'; }, 2600);
    return ok;
  };
  copyButton.addEventListener('click', Page.copyMail);
  $('#year').textContent = new Date().getFullYear();

  const motion = $('#motion');
  Page.motion = (on) => {
    Stage.calm = !on; root.classList.toggle('calm', !on);
    motion.setAttribute('aria-pressed', String(!on)); motion.textContent = on ? 'Pause motion' : 'Play motion';
    if (on) { full = false; signAt = 0; nextSign = 1; }
    Stage.wake(2000);
  };
  motion.addEventListener('click', () => Page.motion(Stage.calm));

  /* ---------- camera control ----------
     Video never leaves the browser. MediaPipe finds the hand, the fingertip
     moves the pointer, a pinch clicks, and pinch-and-drag scrolls. */

  const cam = Hand.camera, camBox = $('#cam'), camNote = $('#cam-note'), video = $('#cam-video'), draw = $('#cam-draw').getContext('2d');
  const HOW = { I: 'Little finger up, other fingers closed.', S: 'Make a fist, thumb in front.', H: 'Two fingers together, pointing sideways.', U: 'Same two fingers, pointing up.' };
  let done = 0, sure = 0, spelled = false, starting = false;
  const at = { x: 0, y: 0, ready: false }, grab = { on: false, x: 0, y: 0, y0: 0, moved: 0 };
  const say = (t) => { if (camNote.textContent !== t) camNote.textContent = t; };

  function spell(score) { // the opening screen: sign I, S, H, U to spell the name
    if (spelled) { setLetters(1); return; }
    NAME.forEach((_, i) => { if (i < done) aim[i] = 1; else if (i > done) aim[i] = Math.min(aim[i], 0.35); });
    const l = NAME[done];
    sure = score[l] > 0.72 ? sure + 1 : Math.max(0, sure - 1);
    if (sure > 9) { done++; sure = 0; if (done === 4) { spelled = true; setLetters(1); } }
  }
  function hint() {
    if (!cam.seen) return say('Show one hand to the camera.');
    if (Stage.scene === 'hero' && !spelled) return say(`Spell my name. Sign ${NAME[done]}: ${HOW[NAME[done]]}`);
    if (Stage.scene === 'hero' && spelled) return say('You spelled Ishu. Pinch and drag to scroll down.');
    if (Stage.scene === 'keys') return say('Point at a key, then pinch to press it.');
    say('Point to move, pinch to click, pinch and drag to scroll.');
  }
  function sketch() {
    draw.clearRect(0, 0, 320, 240);
    if (!cam.seen || !cam.image) return;
    draw.strokeStyle = '#ff4a1c'; draw.lineWidth = 2; draw.beginPath();
    Hand.BONES.forEach(([a, b]) => { draw.moveTo(cam.image[a].x * 320, cam.image[a].y * 240); draw.lineTo(cam.image[b].x * 320, cam.image[b].y * 240); });
    draw.stroke(); draw.fillStyle = '#fff';
    cam.image.forEach((p) => { draw.beginPath(); draw.arc(p.x * 320, p.y * 240, 2.6, 0, 7); draw.fill(); });
  }
  function onCamera() {
    Stage.wake(1500); sketch(); hint();
    cursor.classList.toggle('hand', cam.seen);
    if (!cam.seen) { if (grab.on) release(false); at.ready = false; return; }
    const tx = clamp((cam.tip.x - 0.18) / 0.64, 0, 1) * innerWidth, ty = clamp((cam.tip.y - 0.12) / 0.6, 0, 1) * innerHeight;
    const k = at.ready ? clamp(Math.hypot(tx - at.x, ty - at.y) / 160, 0.16, 0.75) : 1;   // steady when slow, quick when fast
    at.x += (tx - at.x) * k; at.y += (ty - at.y) * k; at.ready = true;
    gsap.set(cursor, { x: at.x, y: at.y });
    if (Stage.scene === 'keys') { endDemo(); overKeys(at.x, at.y); }
    // A pinch needs the index finger out, so a closed fist does not count.
    const p = cam.points, reach = Math.hypot(p[24], p[25], p[26]);
    if (!grab.on && cam.pinch < 0.34 && reach > 1.05) { grab.on = true; grab.moved = 0; grab.x = at.x; grab.y0 = grab.y = at.y; cursor.classList.add('pinch'); if (Stage.scene === 'keys') hit(S.key.hover); }
    else if (grab.on && cam.pinch > 0.52) release(true);
    if (grab.on && Stage.scene !== 'keys') {
      const dy = at.y - grab.y; grab.y = at.y; grab.moved = Math.max(grab.moved, Math.abs(at.y - grab.y0));
      if (grab.moved > 26) { const to = scrollY - dy * 2.4; if (lenis) lenis.scrollTo(to, { immediate: true }); else scrollTo(0, to); }
    }
  }
  function release(click) {
    grab.on = false; cursor.classList.remove('pinch');
    if (!click || grab.moved > 26 || Stage.scene === 'keys' || (Stage.scene === 'hero' && !spelled && done > 0)) return;
    const el = document.elementFromPoint(grab.x, grab.y0), target = el && el.closest('a, button, label, input, #letters b');
    if (target) target.click();
  }
  Page.camera = async (on) => {
    if (!on) {
      Hand.stopCamera(); camBox.hidden = true; cursor.classList.remove('hand', 'pinch', 'seen'); draw.clearRect(0, 0, 320, 240);
      full = false; signAt = 0; nextSign = 0;
      $$('[data-camera]').forEach((b) => b.setAttribute('aria-pressed', 'false')); Stage.wake(2000);
      return;
    }
    if (cam.on || starting) return;
    starting = true; camBox.hidden = false; done = 0; sure = 0; spelled = false; full = false;
    say('Allow the camera when your browser asks. Loading the hand model, about 20 MB. Your video stays on this device.');
    try {
      await Hand.startCamera(video, onCamera);
      if (camBox.hidden) Hand.stopCamera(); else $$('[data-camera]').forEach((b) => b.setAttribute('aria-pressed', 'true'));
    } catch (err) { say(err.message); }
    starting = false;
  };
  $$('[data-camera]').forEach((b) => b.addEventListener('click', () => Page.camera(!cam.on)));
  $('#cam-stop').addEventListener('click', () => Page.camera(false));

  document.addEventListener('stage:scene', (e) => { $('#said').classList.toggle('off', e.detail !== 'gesture'); if (e.detail !== 'gta' && S.drive) setDrive(false); if (e.detail !== 'robo') { roboRun++; S.listen = 0; if (e.detail !== 'gesture') S.voice = 0; } });

  boot();
})();

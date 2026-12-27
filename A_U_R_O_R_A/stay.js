// The place where the reader stopped, and the sound of the machine.
// Both live in the reader's own browser (localStorage). Nothing is sent.
(() => {
  const root = document.documentElement;
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* No storage: nothing is remembered. */ } },
    drop: (k) => { try { localStorage.removeItem(k); } catch { /* Same. */ } },
  };

  // ── The place ──
  const PLACE = '790.place';
  const parts = [...document.querySelectorAll('.part[id]')], finale = document.getElementById('finale');
  const top = (el) => el.getBoundingClientRect().top + window.scrollY;
  const here = () => {
    const y = window.scrollY + window.innerHeight * 0.42;
    for (let k = parts.length - 1; k >= 0; k--) if (top(parts[k]) <= y) return { k, share: Math.min(1, (y - top(parts[k])) / parts[k].offsetHeight) };
    return { k: -1, share: 0 };
  };
  let offer = null, late = 0;
  const keep = () => {
    late = 0;
    const { k, share } = here();
    if (offer) { if (k < 2) return; close(); }
    if (finale && finale.getBoundingClientRect().top < window.innerHeight * 0.5) store.drop(PLACE);
    else if (k > 0) store.set(PLACE, `${parts[k].id} ${share.toFixed(4)}`);
  };
  const close = () => { offer.remove(); offer = null; };
  window.addEventListener('scroll', () => { if (!late) late = setTimeout(keep, 700); }, { passive: true });
  window.addEventListener('pagehide', keep);

  const [id, share] = (store.get(PLACE) || '').split(' ');
  const part = parts.find((el) => el.id === id);
  const came = performance.getEntriesByType('navigation')[0];
  if (part && !location.hash && (!came || came.type === 'navigate')) {
    const n = part.querySelector('h2') ? `Part ${parseInt(part.querySelector('h2').textContent, 10)}` : '';
    offer = document.createElement('section');
    offer.className = 'again';
    offer.setAttribute('aria-label', 'Your place in this file');
    offer.innerHTML = '<p></p><button type="button" class="yes"></button><button type="button">Start again</button>';
    offer.firstChild.textContent = n ? `You stopped at ${n}. It waited.` : 'You stopped before the end. It waited.';
    offer.querySelector('.yes').textContent = n ? `Go back to ${n}` : 'Go back';
    offer.querySelector('.yes').addEventListener('click', () => {
      close();
      root.dataset.back = 'yes';
      window.scrollTo({ top: top(part) + part.offsetHeight * (Number(share) || 0) - window.innerHeight * 0.42, behavior: 'instant' });
    });
    offer.lastChild.addEventListener('click', () => { close(); store.drop(PLACE); });
    document.body.append(offer);
  }

  // ── The sound: the two loops of the machine, very low. Browsers wait for a click, a tap or a key before they play anything. ──
  const Audio = window.AudioContext || window.webkitAudioContext, bar = document.querySelector('.status');
  if (!Audio || !window.fetch || !bar) return;
  const MUTE = '790.sound';
  // file, exact length of the loop in seconds, volume at the first page, volume at the last one
  const LOOPS = [['snd/hall.mp3', 741673 / 44100, 0.09, 0.15], ['snd/core.mp3', 158302 / 44100, 0, 0.05]];
  let ctx = null, master = null, gains = [], state = store.get(MUTE) === 'off' ? 'off' : 'idle', silent = 0;

  const wave = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="box" d="M3 9.2v5.6h3.8L12 19V5L6.8 9.2z"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.2a8.2 8.2 0 0 1 0 11.6"/><path class="off" d="M15.8 9.3l5.4 5.4M21.2 9.3l-5.4 5.4"/></svg>';
  const buttons = [bar, finale && finale.querySelector('.scene')].filter(Boolean).map((where) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sound';
    b.innerHTML = wave;
    b.addEventListener('click', (e) => { e.stopPropagation(); if (state === 'on') stop(); else start(); });
    if (where === bar) where.append(b); else where.prepend(b);
    return b;
  });
  const draw = () => buttons.forEach((b) => {
    b.dataset.state = state;
    b.setAttribute('aria-label', state === 'on' ? 'Turn the sound off' : 'Turn the sound on');
    b.title = b.getAttribute('aria-label');
  });

  const ramp = (param, to, time) => {
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(to, now + time);
  };
  // Louder as one reads, and never loud.
  const level = (time = 1.5) => {
    if (!ctx) return;
    const length = Math.max(1, (finale ? top(finale) : root.scrollHeight) - window.innerHeight);
    const p = Math.min(1, Math.max(0, window.scrollY / length));
    const more = finale && finale.classList.contains('panic') ? 1.5 : 1;
    gains.forEach((g, k) => ramp(g.gain, (LOOPS[k][2] + (LOOPS[k][3] - LOOPS[k][2]) * p ** 1.4) * more, time));
  };
  const load = async ([file, period], k) => {
    const sound = await ctx.decodeAudioData(await (await fetch(file)).arrayBuffer());
    const source = ctx.createBufferSource();
    source.buffer = sound;
    source.loop = true;
    source.loopStart = 0.5; // The files hold a little more than one turn: any whole turn inside them has no seam.
    source.loopEnd = 0.5 + period;
    source.connect(gains[k]);
    source.start();
  };
  function start() {
    state = 'on';
    store.drop(MUTE);
    draw();
    if (!ctx) {
      ctx = new Audio();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      gains = LOOPS.map(() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(master); return g; });
      Promise.all(LOOPS.map(load)).then(() => { level(0.05); if (state === 'on' && !silent) ramp(master.gain, 1, 5); }).catch(() => { state = 'off'; draw(); });
    } else ramp(master.gain, 1, 1.2);
    ctx.resume();
  }
  function stop() {
    state = 'off';
    store.set(MUTE, 'off');
    draw();
    if (ctx) ramp(master.gain, 0, 0.25);
  }
  const first = (e) => {
    if (e.target.closest && e.target.closest('.sound')) return;
    if (e.type === 'keydown' && ['Escape', 'Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return;
    ['click', 'keydown'].forEach((n) => document.removeEventListener(n, first, true));
    if (state === 'idle') start();
  };
  ['click', 'keydown'].forEach((n) => document.addEventListener(n, first, true));
  let due = 0;
  window.addEventListener('scroll', () => { if (ctx && !due) due = setTimeout(() => { due = 0; level(); }, 400); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (ctx) { if (document.hidden) ctx.suspend(); else ctx.resume(); } });

  // Power cut: the sound goes with the lamps, and comes back by itself.
  const cut = (hold) => {
    if (!ctx) return;
    clearTimeout(silent);
    ramp(master.gain, 0, 0.04);
    silent = setTimeout(() => { silent = 0; if (state === 'on') ramp(master.gain, 1, 7); }, hold);
  };
  const watch = (el, then) => new MutationObserver(then).observe(el, { attributes: true, attributeFilter: ['class'] });
  let out = root.classList.contains('out');
  watch(root, () => { if (!out && root.classList.contains('out')) { out = true; if (!root.classList.contains('still')) cut(6500); } });
  if (finale) {
    let was = '';
    watch(finale, () => {
      const now = ['panic', 'dark'].filter((c) => finale.classList.contains(c)).join(' ');
      if (now === was) return;
      if (now.includes('dark') && !was.includes('dark')) cut(3400);
      was = now;
      level(now === 'panic' ? 6 : 1.5);
    });
  }
  draw();
})();

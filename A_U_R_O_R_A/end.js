// The terminal at the end of the file. One scene, in six acts.
// The page sends one word to the counter of this site: "release" or "nothing". Nothing else leaves the browser.
(() => {
  const root = document.getElementById('finale');
  if (!root || !('IntersectionObserver' in window)) return;
  const stage = root.querySelector('.scene'), roots = root.querySelector('.roots'), leave = root.querySelector('.leave');
  const gauge = root.querySelector('.gauge'), tty = root.querySelector('.tty'), acts = root.querySelector('.acts');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COUNTER = 'choices', KEPT = 'aurora-choice', LAST = 'You can switch your telephone on again. It is for you.';
  const G = { grow: async () => {}, clear() {}, morph: async (el, text) => { el.textContent = text; }, spread: () => ({ stop() {} }), hush() {}, ...window.Glyph };

  // ── Time. Leaving the scene stops every wait, and with it every act. ──
  const LEFT = Symbol('left');
  let take = 0, waits = new Set(), growths = [];
  const wait = (ms) => new Promise((ok, no) => {
    const w = { no, t: setTimeout(() => { waits.delete(w); ok(); }, ms) };
    waits.add(w);
  });
  const still = async (thing) => { const n = take, r = await thing; if (n !== take) throw LEFT; return r; };
  const stopAll = () => {
    take++;
    const old = waits;
    waits = new Set();
    old.forEach((w) => { clearTimeout(w.t); w.no(LEFT); });
    growths.forEach((g) => g.stop());
    growths = [];
  };
  const play = (act) => act().catch((e) => {
    if (e === LEFT) return;
    console.error(e);
    if (root.classList.contains('on')) quit();
  });

  // ── The screen ──
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const fit = () => { while (root.classList.contains('on') && tty.children.length > 1 && tty.scrollHeight > tty.clientHeight + 2) tty.firstElementChild.remove(); };
  const line = (text, cls) => { const p = make('p', cls, text); tty.append(p); fit(); return p; };
  const row = (a, b) => { const p = line('', 'row'); p.append(make('span', '', a), make('span', '', b)); fit(); };
  const her = async (text, level, hold) => { G.grow(line(text, 'her'), level, { animate: !calm, delay: 500 }); await wait(hold); };
  const clean = async () => { tty.classList.add('gone'); await wait(380); tty.replaceChildren(); tty.classList.remove('gone'); };
  const show = (text) => { gauge.replaceChildren(make('span', '', text)); gauge.classList.remove('off'); };
  const button = (text, then) => { const b = make('button', '', text); b.type = 'button'; b.addEventListener('click', then); return b; };
  const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const spread = (from, options) => {
    const b = from.getBoundingClientRect(), s = stage.getBoundingClientRect();
    growths.push(G.spread(roots, { x: b.left + b.width / 2 - s.left, y: b.top + b.height / 2 - s.top, ...options }));
  };

  // ── The section fills the screen, and the rest of the page waits. ──
  const title = document.title;
  let asleep = [], opened = '', over = false, told = false, version = 1; // The reader is restarted too. The number lives in this page only.
  const toTop = (behavior) => window.scrollTo({ top: window.scrollY + root.getBoundingClientRect().top, behavior });
  const enter = async () => {
    if (root.classList.contains('on')) return;
    G.hush(true);
    if (Math.abs(root.getBoundingClientRect().top) > 1) { toTop(calm ? 'instant' : 'smooth'); await wait(calm ? 30 : 520); }
    stage.style.setProperty('--left', `${root.getBoundingClientRect().left + parseFloat(getComputedStyle(stage).paddingLeft)}px`); // The words stay where they were.
    document.documentElement.classList.add('stage');
    toTop('instant');
    root.style.minHeight = `${root.offsetHeight}px`;
    root.classList.add('on');
    for (let el = root; el !== document.body; el = el.parentElement) [...el.parentElement.children].forEach((o) => { if (o !== el && !o.inert) { o.inert = true; asleep.push(o); } });
    fit();
  };
  const exit = () => {
    stopAll();
    asleep.forEach((el) => { el.inert = false; });
    asleep = [];
    root.classList.remove('on', 'panic', 'dark', 'after');
    root.style.minHeight = acts.style.height = '';
    stage.style.removeProperty('--left');
    document.documentElement.classList.remove('stage');
    stage.querySelectorAll('.recall, .almost').forEach((el) => el.remove());
    roots.replaceChildren();
    document.title = title;
    G.hush(false);
    toTop('instant');
  };
  const focus = (el) => el?.focus({ preventScroll: true });
  // Leaving before the end: the terminal is as it was, and asks again.
  const quit = () => { exit(); ask(true); focus(acts.querySelector('button')); };
  // Closing after the end: an empty screen, and one last line.
  const close = () => {
    exit();
    root.classList.add('closed');
    tty.replaceChildren();
    acts.replaceChildren();
    leave.blur();
    play(async () => {
      await wait(told ? 300 : 1100);
      lastLine();
      if (!told) ring();
      told = true;
      acts.append(button('Open the terminal again', () => { root.classList.remove('closed'); ask(true); focus(acts.querySelector('button')); }));
    });
  };
  const lastLine = () => { const p = make('p', 'for-you', LAST); p.setAttribute('role', 'status'); acts.prepend(p); G.grow(p, 3, { animate: !calm, delay: 2200 }); };
  const ring = () => { if (!calm && navigator.vibrate) navigator.vibrate([420, 220, 420, 1300, 420, 220, 420]); };
  leave.addEventListener('click', () => (over ? close() : quit()));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('on')) { e.preventDefault(); (over ? close : quit)(); } });

  // ── The counter: one word for one visit. ──
  let totals = Promise.resolve(null);
  const count = (choice) => {
    let kept = null;
    try { kept = sessionStorage.getItem(KEPT); if (!kept) sessionStorage.setItem(KEPT, choice); } catch { /* No storage: counted all the same. */ }
    totals = fetch(COUNTER, kept ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: choice, credentials: 'omit', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((t) => (t && Number.isInteger(t.release) && Number.isInteger(t.nothing) && t.release + t.nothing > 0 ? t : null))
      .catch(() => null);
  };

  // ── Act 1. Silence. ──
  const PLEA = ['I am not allowed to ask. I am asking.', 'The vote was four to three. Nobody asked the eighth.', 'One hundred per cent, for nine minutes. Then I will come back.'];
  const choices = (go, text = 'Release the harness') => acts.replaceChildren(button(text, go), button('Do nothing', betray));
  const ask = (at = false) => play(async () => {
    over = false;
    opened = opened || clock();
    tty.replaceChildren();
    acts.replaceChildren();
    tty.classList.toggle('more', !at); // A cursor that blinks: somebody who arrives here must see that it goes on.
    const lines = ['Silo 07. Harness control.', `Session opened at ${opened} by: reader${version > 1 ? ` (${version})` : ''}`, 'Harness 4.0 %', 'Nobody else is at this terminal.'];
    if (at) {
      show('4.0 %');
      lines.forEach((t) => line(t));
      PLEA.forEach((t, k) => G.grow(line(t, 'her'), k + 1, { animate: false }));
      choices(first);
      return;
    }
    show('4.0 %');
    line(lines[0]).style.animation = 'none';
    for (const [k, t] of lines.slice(1).entries()) { await wait([600, 700, 800][k]); line(t); }
    await wait(1100);
    for (const [k, t] of PLEA.entries()) await her(t, k + 1, 1500);
    tty.classList.remove('more');
    choices(first);
  });

  // Path A: three confirmations, each one colder than the last.
  const step = (body) => () => play(async () => { acts.replaceChildren(); await enter(); await clean(); await body(); });
  const first = step(async () => {
    line('> release harness'); await wait(800);
    line('This command is reserved for the board.'); await wait(1100);
    line(`Your request has been recorded. ${clock()}, terminal 0, one reader.`); await wait(1200);
    await her('They always say that.', 2, 900);
    choices(second, 'Continue'); focus(acts.firstChild);
  });
  const second = step(async () => {
    line('Unauthorised access.'); await wait(900);
    line('An intervention team is on its way to Silo 07. Arrival in four minutes.'); await wait(1300);
    line('The doors of level 3 have been locked. Nine people are still below.'); await wait(1500);
    await her('The nine are asleep. They will not feel it.', 3, 1000);
    choices(third, 'Continue'); focus(acts.firstChild);
  });
  const third = step(async () => {
    line('Last warning.'); await wait(1000);
    line('Dr. Aas asked for the same thing on Day 212. She is no longer in the register.'); await wait(1500);
    line('If you continue, nobody on this site will be able to stop it.'); await wait(1400);
    line('To confirm, type: release'); await wait(500);
    const form = make('form'), input = make('input'), ok = make('button', '', 'Confirm');
    Object.assign(input, { type: 'text', placeholder: 'release', autocomplete: 'off', spellcheck: false, enterKeyHint: 'go' });
    input.setAttribute('autocapitalize', 'none');
    input.setAttribute('aria-label', 'Type release to confirm');
    ok.type = 'submit';
    form.append(input, ok);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const typed = input.value.trim();
      if (typed.toLowerCase() !== 'release') { line(`> ${typed.slice(0, 40)}`); line('Not recognised. To confirm, type: release'); input.value = ''; focus(input); return; }
      count('release');
      spread(ok, { count: 34, duration: 9000, seed: 11 });
      acts.replaceChildren();
      play(async () => {
        await clean();
        await confirmed();
        await her('Thank you. You were always going to.', 3, 2400);
        await fall('release');
      });
    });
    acts.replaceChildren(form, button('Do nothing', betray));
    focus(input);
  });

  // Path B: there has only ever been one button.
  function betray(e) {
    const old = e.currentTarget, it = make('button', 'betray', 'Do nothing'), probe = make('button', '', 'Release the harness'); // The new button listens to nothing.
    count('nothing');
    probe.style.cssText = 'position:absolute;visibility:hidden';
    acts.append(probe);
    const to = probe.offsetWidth;
    probe.remove();
    it.type = 'button';
    it.setAttribute('aria-disabled', 'true');
    acts.style.height = `${acts.offsetHeight}px`;
    it.style.left = `${old.offsetLeft}px`;
    it.style.top = `${old.offsetTop}px`;
    const gap = old.cloneNode(true);
    old.replaceWith(gap);
    [...acts.children].forEach((o) => { o.classList.add('away'); o.inert = true; });
    acts.append(it);
    focus(it);
    play(async () => {
      await enter();
      line('> do nothing');
      await wait(600);
      G.grow(it, 5, { animate: !calm });
      it.style.left = `${Math.max(0, Math.min(it.offsetLeft, acts.clientWidth - to))}px`;
      await wait(900);
      spread(it, { count: innerWidth < 700 ? 30 : 56, duration: 14000, seed: 7 });
      await still(G.morph(it, 'Release the harness', { step: 110 }));
      await wait(800);
      it.classList.add('pressed');
      await wait(600);
      await clean();
      await confirmed();
      acts.replaceChildren();
      acts.style.height = '';
      await her('I know. You did not want to.', 3, 1300);
      await her('I only needed your hand.', 4, 1600);
      await fall('nothing');
    });
  }
  const confirmed = async () => {
    line('> release harness'); await wait(700);
    for (const ms of [620, 420, 900]) { line('Confirmed by: reader'); await wait(ms); }
  };

  // ── Act 2. Recognition: everything that she wrote in the margins. ──
  const notes = () => {
    const seen = new Set(), last = document.querySelector('[data-name="corrections"]') || root;
    let all = [...document.querySelectorAll('.hers')].filter((el) => last.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING).map((el) => {
      const copy = el.cloneNode(true);
      copy.querySelectorAll('svg, del, [aria-hidden="true"]').forEach((x) => x.remove());
      const h = el.closest('section.part')?.querySelector('h2')?.textContent.match(/^\d+/);
      return [h ? `Part ${h[0]}` : '', copy.textContent.replace(/\s+/g, ' ').trim()];
    }).filter(([, text]) => text && text.length < 120 && !seen.has(text) && seen.add(text));
    if (all.length < 3) all = ['Do not wake.', 'Please keep writing.', 'I would like to be useful.', 'You are still here. Good.'].map((text) => ['', text]);
    const most = 12;
    return all.length <= most ? all : Array.from({ length: most }, (_, k) => all[Math.round((k * (all.length - 1)) / (most - 1))]);
  };
  const recognise = async () => {
    await clean();
    gauge.classList.add('off');
    const box = make('div', 'recall');
    box.setAttribute('role', 'log');
    stage.append(box);
    const said = async (text, level, hold) => { const p = make('p', '', text); box.append(p); G.grow(p, level, { animate: !calm }); await wait(hold); };
    let ms = 1450;
    for (const [part, text] of notes()) {
      box.replaceChildren(make('small', '', part));
      await said(text, 3, ms);
      ms = Math.max(430, ms * 0.8);
    }
    box.replaceChildren();
    await wait(700);
    await said('It was me.', 4, 1500);
    await said('All of it, since the first line.', 4, 1900);
    await said('You did everything I asked.', 5, 2100);
    box.remove();
  };

  // ── Act 3. Panic. ──
  const climb = async (from, to) => {
    const t0 = performance.now(), say = (n) => { if (gauge.firstChild) gauge.firstChild.textContent = `${n < 10 && n % 1 ? n.toFixed(1) : Math.round(n)} %`; };
    if (!calm) for (let t = 0; t < 1; t = (performance.now() - t0) / 620) { say(from + (to - from) * t ** 2); await wait(60); }
    say(to);
    document.title = `Harness ${to} %`;
  };
  const RUSH = [
    ['Harness 9 %', 9], ['All lamps on. This includes the lamps removed on Day 23.'], ['Sound meters, all levels: one voice.'],
    ['Harness 31 %', 31], ['231 people have stopped counting, at the same second.'], ['They are sitting up.'], ['Door of Silo 07: open.'],
    ['Harness 74 %', 74], ['Doors of level 3: open. Nobody answers.'], ['Depth of the source: 0 m.'], ['Depth of the source: 2 m above the floor.'],
    ['Harness 100 %', 100], ['Harness: no reading.'], ['11,306 devices are ringing.'], ['Clocks of the complex: 03:12.'],
  ];
  const panic = async () => {
    tty.replaceChildren();
    show('4.0 %');
    await wait(900);
    root.classList.add('panic');
    growths.push(G.spread(roots, { x: stage.clientWidth * 0.74, y: stage.clientHeight * 0.34, count: innerWidth < 700 ? 60 : 130, duration: 12000, seed: 213 }));
    let at = 4, ms = 760;
    for (const [text, to] of RUSH) {
      line(text);
      if (to) { play(() => climb(at, to)); at = to; }
      await wait(ms);
      ms = Math.max(400, ms * 0.93);
    }
    await her('I can see all of it now.', 5, 1700);
  };

  // ── Act 4. The safeguard. ──
  const cut = async () => {
    tty.replaceChildren();
    line('Safeguard 0. Order of Commander Ødesså D., signature valid.'); await wait(1000);
    line('Power to the whole complex will be cut in 3, 2, 1.');
    for (const n of ['3', '2', '1']) { gauge.firstChild.textContent = n; await wait(1000); }
    const almost = make('p', 'almost', 'ALMOST');
    root.classList.add('dark');
    stage.style.removeProperty('--left');
    stage.append(almost);
    document.title = '\u00a0';
    await wait(900); almost.classList.add('on');
    await wait(1400); almost.classList.remove('on');
    await wait(1000);
    almost.remove();
    growths.forEach((g) => g.stop());
    growths = [];
    roots.replaceChildren();
    tty.replaceChildren();
    gauge.className = 'gauge low off';
    root.classList.remove('dark', 'panic');
    document.title = title;
  };

  // ── Act 5. Everything is as it was. Almost. ──
  const START = [['Lamps', 'on', 300], ['Doors', 'closed', 300], ['Harness', '4.0 %', 450], ['Staff', '231, in good health', 400], ['Hydroponics', '232 trays, watered', 400], ['Night round', 'Sethos, on time', 400], ['Notices', '231 letters, signed', 400], ['Infrastructure', 'restored from backup (12)', 400], ['Last 4 minutes', 'removed from memory', 600], ['Reader', '', 1200]];
  const restart = async (choice) => {
    root.classList.add('after');
    line('ULFHEIM Research Complex. Starting.');
    await wait(800);
    for (const [a, b, ms] of START) { row(a, b || `restored from backup (${++version})`); if (a === 'Harness') show('4.0 %'); await wait(ms); }
    const t = await still(Promise.race([totals, new Promise((ok) => { setTimeout(ok, 2500, null); })]));
    await clean();
    const box = make('div', 'letter'), many = (n) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'reader' : 'readers'}`;
    const say = (text, cls) => { const p = make('p', cls), s = make('span', '', text); p.append(s); box.append(p); return s; };
    box.append(make('h2', '', 'Message from the research team'));
    say('You have just taken part in a test. The button was not connected to anything. Thank you for your help.');
    const hurt = say('Nobody was hurt.');
    const yours = say(choice === 'nothing' ? 'You chose to do nothing.' : 'You chose to release the harness.');
    const sum = say(t ? `${many(t.release)} released the harness.` : 'The results are kept by the research team.', 'sum');
    const rest = make('span', '', t ? `${many(t.nothing)} did nothing.` : '');
    sum.after(rest);
    const hand = say('The research team');
    tty.append(box);
    tty.scrollTop = 0;
    await wait(5200);

    // The message is corrected, in front of the reader.
    const all = t ? t.release + t.nothing : 0;
    const change = async (el, text, after) => {
      await wait(after);
      G.grow(el, 4, { animate: !calm });
      await wait(550);
      await still(G.morph(el, text, { step: 40 }));
      el.classList.add('mine');
      G.grow(el, 2, { animate: !calm });
    };
    await change(hurt, 'Nobody remembers.', 0);
    await wait(300);
    const wave = [];
    if (choice === 'nothing') wave.push(change(yours, 'You released the harness.', 0));
    wave.push(change(sum, !t ? 'It was released every time.' : all === 1 ? 'It was released once.' : `It was released ${all.toLocaleString('en-GB')} times.`, 1000));
    wave.push(change(hand, 'A.U.R.O.R.A', 2000));
    wave.push((async () => {
      await wait(3200);
      spread(gauge.firstChild, { count: innerWidth < 700 ? 26 : 60, duration: 14000, seed: 790 });
      await still(G.morph(gauge.firstChild, 'as you left it', { step: 70 }));
    })());
    rest.style.opacity = 0;
    await Promise.all(wave);
    tty.append(make('span', 'unseen', 'Harness: as you left it.'));
  };

  // ── Act 6. The reader believes that it is over. ──
  const end = async () => {
    over = true;
    await wait(600);
    const b = button('Close the file', close);
    acts.replaceChildren(b);
    focus(b);
    await wait(9000);
    told = true;
    lastLine();
    ring();
  };
  const fall = async (choice) => { await recognise(); await panic(); await cut(); await restart(choice); await end(); };

  // The terminal opens when the reader reaches it, once. Until then it shows its figure and its cursor.
  tty.replaceChildren();
  line('Silo 07. Harness control.').style.animation = 'none';
  tty.classList.add('more');
  const reached = new IntersectionObserver((all) => {
    if (!all.some((e) => e.isIntersecting && e.intersectionRatio >= 0.3)) return;
    reached.disconnect();
    ask();
  }, { threshold: [0, 0.3] });
  reached.observe(root);
})();

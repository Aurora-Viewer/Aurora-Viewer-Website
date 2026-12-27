// Everything in this file happens in the reader's browser: nothing is stored or sent. The only counter is in end.js; the reader's place and the sound are in stay.js.
(() => {
  const id = (n) => document.getElementById(n);
  const now = new Date();
  id('opened').textContent = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  id('revised').textContent = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  // Recording 790-M14: 3 h 40 of silence, and four sentences.
  const N = 380, w = 760;
  let seed = 7, d = '';
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const said = [[0.592, 0.014, 0.5], [0.628, 0.01, 0.8], [0.644, 0.008, 0.45], [0.705, 0.016, 1]];
  for (let i = 0; i < N; i++) {
    const x = i / N;
    const loud = said.reduce((s, [c, l, a]) => s + a * Math.exp(-(((x - c) / l) ** 2)), 0);
    const h = 0.7 + 30 * loud * (0.35 + 0.65 * rnd());
    d += `M${(x * w).toFixed(1)} ${(37 - h).toFixed(1)}V${(37 + h).toFixed(1)}`;
  }
  id('wave').innerHTML = `<svg viewBox="0 0 ${w} 74" preserveAspectRatio="none"><path d="${d}" stroke="#b7aeff" stroke-width="1.1"/></svg>`;

  const seen = (el, share, then) => {
    if (!el || !('IntersectionObserver' in window)) return;
    new IntersectionObserver((all) => all.forEach((e) => then(e.isIntersecting && e.intersectionRatio >= share)), { threshold: [0, share] }).observe(el);
  };

  // From the second camera on, somebody else has the file open.
  const readers = (n) => (yes) => {
    if (!yes || Number(id('readers').textContent) >= n) return;
    id('readers').textContent = n;
    document.body.classList.add('two');
  };
  const joined = readers(2);
  seen(document.querySelector('img[src$="cam2.webp"]'), 0.4, joined);
  document.querySelectorAll('.night .part ~ .part').forEach((part) => seen(part, 0.01, joined));
  // Everybody is asleep, and everybody is here.
  document.querySelectorAll('[data-name="count"] .end, [data-name="count"] ~ .part').forEach((el) => seen(el, 0.01, readers(231)));
  seen(document.querySelector('[data-name="corrections"]'), 0.01, readers(232));
  let last;
  seen(id('reader'), 1, (yes) => {
    clearTimeout(last);
    if (yes) last = setTimeout(() => { id('reader').textContent = 'In good health'; }, 7000);
  });

  // Every picture opens large, with its caption. Without this script, the link opens the file.
  const pics = [...document.querySelectorAll('figure a:has(> img)')];
  const big = document.createElement('dialog');
  const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  big.className = 'big-picture';
  big.setAttribute('aria-label', 'Picture');
  big.innerHTML = `<span class="n"></span><button type="button" class="close" aria-label="Close">${icon('M5 5l14 14M19 5L5 19')}</button><button type="button" class="prev" aria-label="Previous picture">${icon('M15 4l-8 8 8 8')}</button><img alt=""><button type="button" class="next" aria-label="Next picture">${icon('M9 4l8 8-8 8')}</button><p aria-live="polite"></p>`;
  document.body.append(big);
  let at = 0;
  const show = (n) => {
    at = (n + pics.length) % pics.length;
    const link = pics[at], small = link.querySelector('img'), img = big.querySelector('img');
    img.removeAttribute('src');
    img.src = link.href;
    img.alt = small.alt;
    img.style.filter = getComputedStyle(small).filter;
    img.style.height = small.naturalWidth < 400 ? '46vh' : '';
    big.querySelector('.n').textContent = `${at + 1} / ${pics.length}`;
    big.querySelector('p').innerHTML = link.closest('figure').querySelector('figcaption').innerHTML;
    [at + 1, at - 1].forEach((k) => { new Image().src = pics[(k + pics.length) % pics.length].href; });
  };
  pics.forEach((link, n) => link.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || !big.showModal) return;
    e.preventDefault();
    show(n);
    big.showModal();
  }));
  big.querySelector('.close').addEventListener('click', () => big.close());
  big.querySelector('.prev').addEventListener('click', () => show(at - 1));
  big.querySelector('.next').addEventListener('click', () => show(at + 1));
  big.addEventListener('click', (e) => { if (e.target === big) big.close(); });
  big.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
  let from = null;
  big.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  big.addEventListener('touchend', (e) => {
    const move = from === null ? 0 : e.changedTouches[0].clientX - from;
    if (Math.abs(move) > 50 && !(window.visualViewport && window.visualViewport.scale > 1.05)) show(at + (move < 0 ? 1 : -1));
  });

  // Another tab in front: the title asks.
  const title = document.title;
  document.addEventListener('visibilitychange', () => { document.title = document.hidden ? 'ARE YOU THERE' : title; });

  const root = document.documentElement;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');

  // The timeline: one entry for each part, in violet once it is above the reader.
  const parts = [...document.querySelectorAll('.part')].filter((el) => el.querySelector('.day') && el.querySelector('h2')).map((el) => {
    const day = el.querySelector('.day').textContent.replace('Day', '').trim();
    const n = Number(day.replace('\u2212', '-'));
    return { el, day, n, title: el.querySelector('h2').textContent.replace(/^\d+\.\s*/, ''), late: !(n < 211), links: [] };
  });
  const list = (name) => {
    const ol = document.createElement('ol');
    parts.forEach((part) => {
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = `#${part.el.id}`;
      a.innerHTML = '<span class="d"></span><span class="t"></span>';
      a.firstChild.textContent = part.day;
      part.links.push(a);
      li.append(a);
      ol.append(li);
    });
    ol.className = name;
    return ol;
  };
  // The last days keep their titles to themselves until somebody gets there.
  const title_ = (part) => part.links.forEach((a) => {
    a.lastChild.textContent = part.late ? '' : part.title;
    a.setAttribute('aria-label', (part.day === 'now' ? 'Now' : `Day ${part.day}`) + (part.late ? '' : `, ${part.title}`));
  });
  const line = document.createElement('nav');
  line.className = 'timeline';
  line.setAttribute('aria-label', 'Chronology');
  line.append(list('days'));
  line.firstChild.style.setProperty('--n', parts.length);
  line.firstChild.insertAdjacentHTML('afterbegin', '<i></i><i class="fill"></i><i class="here"></i>');
  document.querySelector('.status').after(line);

  // On a narrow screen, the same list opens from the bar at the top.
  const chapters = document.createElement('dialog');
  chapters.className = 'chapters';
  chapters.setAttribute('aria-label', 'Chronology');
  chapters.innerHTML = `<header><h2>Chronology</h2><button type="button" aria-label="Close">${icon('M5 5l14 14M19 5L5 19')}</button></header>`;
  chapters.append(list('days'));
  document.body.append(chapters);
  chapters.querySelector('button').addEventListener('click', () => chapters.close());
  chapters.addEventListener('click', (e) => { if (e.target === chapters || e.target.closest('a')) chapters.close(); });
  parts.forEach(title_);

  const bar = document.querySelector('.status');
  bar.removeAttribute('aria-hidden');
  [...bar.children].forEach((el) => el.setAttribute('aria-hidden', 'true'));
  bar.lastElementChild.insertAdjacentHTML('beforebegin', `<button type="button" id="where"><span>Chronology</span>${icon('M4 8l8 8 8-8')}</button><span id="source" aria-hidden="true" hidden>Source: <b>3,400 m</b></span>`);
  id('where').addEventListener('click', () => {
    chapters.showModal();
    const now = chapters.querySelector('[aria-current]');
    if (now) now.scrollIntoView({ block: 'center' });
  });

  // The alert on arrival. It is scenery: nothing is logged, and nobody is told.
  const alarm = document.createElement('p');
  alarm.className = 'alarm';
  alarm.setAttribute('role', 'status');
  bar.append(alarm);
  let shown = 0; // Two alerts can meet, when somebody arrives in the middle of the file: only the last one clears the bar.
  const alert_ = (text, wait, stay, then) => setTimeout(() => {
    const mine = ++shown;
    alarm.textContent = text;
    alarm.classList.add('on');
    setTimeout(() => {
      if (then) then();
      if (mine !== shown) return;
      alarm.classList.remove('on');
      setTimeout(() => { if (mine === shown) alarm.textContent = ''; }, 700);
    }, stay);
  }, wait);
  alert_('Unauthorised access detected. This incident has been logged. Security teams have been notified.', 1500, 9600, () => {
    const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const trace = id('opened').parentElement;
    trace.className = 'trace';
    trace.innerHTML = `<span class="wide">Incident logged ${time}</span><span class="narrow">Logged ${time}</span>`;
  });

  // The source rises as one reads (Part 17, then the days). It does not go down again.
  const known = [[8, 3400], [75, 3120], [105, 2665], [134, 1980], [158, 1290], [180, 640], [204, 95], [212, 11], [213, 3]];
  const between = (table, x) => {
    if (x <= table[0][0]) return table[0][1];
    for (let k = 1; k < table.length; k++) {
      const [x0, y0] = table[k - 1], [x1, y1] = table[k];
      if (x <= x1) return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return table[table.length - 1][1];
  };
  const table = document.querySelector('.data.depth'), source = document.querySelector('[data-name="source"]'), first = table ? parts.findIndex((part) => part.el === source || part.el.contains(table)) : -1;
  const dark = document.querySelector('#night .body > p:nth-of-type(2)') || id('night');
  const top = (el) => el.getBoundingClientRect().top + window.scrollY;
  let tops = [], end = 0, rise = [], darkAt = Infinity, depth = 3400, reached = -2;
  const measure = () => {
    tops = parts.map((part) => top(part.el));
    end = parts.length ? tops[tops.length - 1] + parts[parts.length - 1].el.offsetHeight : 0;
    if (dark) darkAt = top(dark);
    if (!table) return;
    rise = [[tops[first] + 100, 3400], [top(table) + table.offsetHeight, 1980]];
    parts.forEach((part, k) => { if (k > first && part.n <= 213) rise.push([tops[k], between(known, part.n)]); });
    const last = parts.find((part) => part.n === 213), signal = last && last.el.querySelector('.signal');
    if (signal) rise.push([top(signal), 0]);
  };
  const follow = () => {
    const y = window.scrollY + window.innerHeight * 0.42;
    let k = -1;
    while (k + 1 < tops.length && tops[k + 1] <= y) k += 1;
    const inside = k < 0 ? 0 : Math.min(1, (y - tops[k]) / ((tops[k + 1] || end) - tops[k]));
    line.firstChild.style.setProperty('--p', Math.min(1, Math.max(0, (k < 0 ? 0 : k + inside) / (parts.length - 1))).toFixed(4));
    if (k !== reached) {
      reached = k;
      parts.forEach((part, n) => {
        if (part.late && n <= k) { part.late = false; title_(part); }
        part.links.forEach((a) => {
          a.classList.toggle('read', n <= k);
          if (n === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });
      });
      id('where').firstChild.textContent = k < 0 ? 'Chronology' : parts[k].day === 'now' ? 'Now' : `Day ${parts[k].day}`;
      const a = k >= 0 && parts[k].links[0];
      if (a && line.scrollHeight > line.clientHeight + 2) line.scrollTop = a.offsetTop - line.clientHeight / 2;
    }
    if (rise.length && y >= rise[0][0]) {
      depth = Math.min(depth, Math.round(between(rise, y)));
      id('source').hidden = false;
      id('source').lastChild.textContent = parts[k] && Number.isNaN(parts[k].n) ? 'here' : `${depth.toLocaleString('en-GB')} m`;
    }
    // 03:09. All the lamps go out, and the page with them.
    if (!root.classList.contains('out') && y > darkAt) {
      if (calm || y > darkAt + window.innerHeight) root.classList.add('still');
      root.classList.add('out');
      alert_('Security teams: no answer.', 11000, 6000);
    }
  };
  let asked = false;
  const soon = () => { if (!asked) { asked = true; requestAnimationFrame(() => { asked = false; follow(); }); } };
  measure();
  follow();
  window.addEventListener('scroll', soon, { passive: true });
  window.addEventListener('resize', () => { measure(); soon(); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); soon(); }).observe(document.querySelector('main'));

  // The survey. One of the marks is not ours: it comes a little closer each time another one is opened.
  const stray = document.querySelector('.stray');
  const walk = [[278, 380], [300, 300], [318, 232], [345, 170], [392, 132], [452, 118]];
  document.querySelectorAll('.marks details:not(.stray)').forEach((mark) => mark.addEventListener('toggle', () => {
    if (!mark.open || !stray || !walk.length) return;
    const [x, y] = walk.shift();
    stray.style.setProperty('--x', `${x / 12}%`);
    stray.style.setProperty('--y', `${y / 7.43}%`);
  }));

  // The desk of the night shift. Camera 4 is never quite the same picture twice.
  const desk = document.querySelector('.desk');
  if (desk) {
    const said = id('corridor'), sound = id('desk-sound'), time = id('desk-time'), level = id('desk-level');
    const knocks = [2, 2.7, 3.4];
    let visits = 0, heard = false, timer;
    const draw = (loud) => { sound.setAttribute('d', Array.from({ length: 81 }, (_, n) => `${n ? 'L' : 'M'}${n * 2} ${(12 - loud(n / 80) * 11 * (n % 2 ? 1 : -1)).toFixed(1)}`).join('')); };
    const peak = (x, at, width) => Math.exp(-(((x - at) / width) ** 2));
    const corridor = () => {
      if (heard) { said.textContent = 'It is still waiting.'; return; }
      const from = performance.now();
      said.textContent = 'Lamps off. Sound only.';
      timer = setInterval(() => {
        const t = (performance.now() - from) / 1000;
        time.textContent = `03:12:${String(9 + Math.floor(t)).padStart(2, '0')}`;
        draw((x) => knocks.reduce((sum, k) => sum + (t > k ? peak(x, 1 - (t - k) / 8, 0.02) : 0), 0));
        level.textContent = knocks.some((k) => t > k && t < k + 0.25) ? '52 dB' : '0 dB';
        if (t > 4.6) said.textContent = 'Three knocks, on the door of the control room.';
        if (t > 11) { said.textContent = 'It is waiting.'; heard = true; draw(() => 0); clearInterval(timer); }
      }, calm ? 500 : 60);
    };
    desk.addEventListener('change', (e) => {
      clearInterval(timer);
      const cam = e.target.value;
      draw(() => 0);
      time.textContent = { 1: '03:09:00', 4: '03:12:07' }[cam] || '03:12:09';
      level.textContent = cam === '1' ? 'none' : '0 dB';
      if (cam === '4') {
        visits += 1;
        desk.style.setProperty('--near', [1, 1.12, 1.3, 1.55, 1.9, 2.4][Math.min(visits, 6) - 1]);
        // 41 dB: a whisper, at one metre.
        if (visits > 3) { level.textContent = '41 dB'; draw((x) => 0.34 * (peak(x, 0.62, 0.05) + peak(x, 0.78, 0.03) + peak(x, 0.88, 0.02))); }
      }
      if (cam === '5') corridor();
    });
  }

  // The black bars do not open. Insisting is noticed.
  document.querySelectorAll('b.r').forEach((ink) => {
    let times = 0, back;
    const was = ink.textContent, near = ink.nextSibling ? ink.nextSibling.textContent : '';
    ink.addEventListener('click', () => {
      times += 1;
      if (times < 3) return;
      ink.style.minWidth = `${ink.offsetWidth}px`;
      ink.textContent = times > 6 ? 'ENOUGH' : /^\s*Aas/.test(near) ? 'SUNNA' : times === 3 ? 'NO' : 'ASK ME';
      clearTimeout(back);
      back = setTimeout(() => { ink.textContent = was; }, 1500);
    });
  });
})();

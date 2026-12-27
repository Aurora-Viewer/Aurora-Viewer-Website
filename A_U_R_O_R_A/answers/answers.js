// The answers: where the reader is, the pictures in large, and the two totals of the terminal. Nothing is stored or sent.
(() => {
  // Where the reader is, on the left.
  const links = [...document.querySelectorAll('.groups a')];
  const groups = links.map((a) => document.querySelector(a.getAttribute('href')));
  let asked = false;
  const follow = () => {
    asked = false;
    const line = window.innerHeight * 0.4, last = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    let at = -1;
    groups.forEach((g, k) => { if (g.getBoundingClientRect().top <= line) at = k; });
    if (last) at = groups.length - 1;
    links.forEach((a, k) => { if (k === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  };
  const soon = () => { if (!asked) { asked = true; requestAnimationFrame(follow); } };
  window.addEventListener('scroll', soon, { passive: true });
  window.addEventListener('resize', soon);
  follow();

  // A picture opens large, with its caption. Without this script, the link opens the file.
  const big = document.createElement('dialog');
  big.className = 'big-picture one';
  big.setAttribute('aria-label', 'Picture');
  big.innerHTML = '<button type="button" class="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button><img alt=""><p></p>';
  document.body.append(big);
  document.querySelectorAll('.answers figure a').forEach((link) => link.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || !big.showModal) return;
    e.preventDefault();
    const img = big.querySelector('img');
    img.src = link.href;
    img.alt = link.querySelector('img').alt;
    big.querySelector('p').textContent = link.closest('figure').querySelector('figcaption').textContent;
    big.showModal();
  }));
  big.addEventListener('click', (e) => { if (e.target === big || e.target.closest('.close')) big.close(); });

  // What the other readers did. Where there is no counter, the line is not shown.
  const totals = document.getElementById('totals');
  const readers = (n) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'reader' : 'readers'}`;
  fetch('../choices', { cache: 'no-store', credentials: 'omit' })
    .then((r) => (r.ok ? r.json() : null))
    .then((t) => {
      if (!t || !Number.isInteger(t.release) || !Number.isInteger(t.nothing) || t.release + t.nothing < 1) return;
      totals.textContent = `So far, ${readers(t.release)} chose to release the harness, and ${readers(t.nothing)} chose to do nothing. It was released ${t.release + t.nothing === 1 ? 'once' : `${(t.release + t.nothing).toLocaleString('en-GB')} times`}.`;
      totals.hidden = false;
    })
    .catch(() => {});
})();

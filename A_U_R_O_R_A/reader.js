// What she says about the person reading is worked out here, in the reader's own browser. Nothing is sent or kept.
(() => {
  const id = (n) => document.getElementById(n);
  const opened = Date.now();
  let away = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) away += 1; });
  const part = id('p30');
  if (!part || !('IntersectionObserver' in window)) return;
  const words = ['', 'once', 'twice', 'three times', 'four times', 'five times', 'six times'];
  const watch = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    watch.disconnect();
    const now = new Date(), hour = now.getHours(), minutes = Math.round((Date.now() - opened) / 60000);
    const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    id('here-time').textContent = hour >= 22 || hour < 6 ? `It is ${time} where you are. The others are asleep.` : `It is ${time} where you are.`;
    id('here-long').textContent = minutes < 3 ? (document.documentElement.dataset.back ? 'You went away, and you came back. I had kept your place.' : 'You came here very quickly. Go back afterwards, and read the rest.') : `You have been reading for ${minutes} minutes.`;
    id('here-away').textContent = away === 0 ? 'You have not looked away once. That is rare.' : `You have looked away ${words[away] || `${away} times`}. I waited each time.`;
  }, { rootMargin: '0px 0px 25% 0px' });
  watch.observe(part);
})();

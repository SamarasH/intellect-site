const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function enableScrollChrome() {
  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  let frame = 0;

  function update() {
    frame = 0;
    const scrollTop = Math.max(0, window.scrollY);
    const scrollRange = root.scrollHeight - window.innerHeight;
    const progress = scrollRange > 0 ? Math.min(1, scrollTop / scrollRange) : 0;
    header.classList.toggle('is-scrolled', scrollTop > 24);
    root.style.setProperty('--site-header-height', `${header.offsetHeight}px`);
    root.classList.toggle('has-scroll-progress', scrollRange > 1);
    root.style.setProperty('--scroll-progress', `${progress * 100}%`);
  }

  function scheduleUpdate() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  update();
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
  if ('ResizeObserver' in window) {
    const layout = new ResizeObserver(scheduleUpdate);
    layout.observe(document.body);
    layout.observe(header);
  }
}

function enableReveals() {
  const layers = [...document.querySelectorAll('[data-reveal]')];
  const observer = new IntersectionObserver(entries => {
    const delays = new Map();
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || target.dataset.revealState !== 'pending') continue;
      const group = target.parentElement;
      if (group.hasAttribute('data-stagger')) {
        const delay = delays.get(group) ?? 0;
        target.style.setProperty('--reveal-delay', `${delay}ms`);
        delays.set(group, Math.min(delay + 65, 260));
      }
      target.dataset.revealState = 'entering';
      observer.unobserve(target);
    }
  }, { rootMargin: '0px 0px -20px 0px' });

  for (const layer of layers) {
    if (layer.matches(':target')) continue;
    layer.dataset.revealState = 'pending';
    observer.observe(layer);
  }

  document.addEventListener('animationend', ({ target, animationName }) => {
    if (animationName === 'reveal-layer') delete target.dataset.revealState;
  });
  document.addEventListener('focusin', ({ target }) => {
    const layer = target.closest('[data-reveal-state]');
    if (!layer) return;
    observer.unobserve(layer);
    delete layer.dataset.revealState;
  });
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    observer.disconnect();
    for (const layer of layers) delete layer.dataset.revealState;
  });
}

enableScrollChrome();

if ('IntersectionObserver' in window && !reducedMotion.matches) enableReveals();

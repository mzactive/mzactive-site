(() => {
  const actions = [...document.querySelectorAll('[data-isak-clear]')];
  if (!actions.length) return;
  const mobile = matchMedia('(max-width: 700px)');
  let frame = 0;
  function update() {
    frame = 0;
    const h = document.documentElement.clientHeight;
    const needsSpace = mobile.matches && actions.some(action => {
      const box = action.getBoundingClientRect();
      // Reserve the lower part of the phone viewport while the user reaches
      // the CTA or signs up; keep Isak available elsewhere on the page.
      return box.width > 0 && box.bottom > h - 245 && box.top < h - 10;
    });
    document.body.toggleAttribute('data-isak-action-clearance', needsSpace);
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', schedule, {passive: true});
  addEventListener('pageshow', schedule);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(schedule);
    actions.forEach(action => observer.observe(action));
  }
  schedule();
})();

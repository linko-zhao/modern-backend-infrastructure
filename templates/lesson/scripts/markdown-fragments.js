(() => {
  function fragment(hash) {
    try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; }
  }

  function revealFragment() {
    const target = fragment(location.hash);
    if (!target) return;
    let revealed = false;
    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement && !parent.open) {
        parent.open = true;
        revealed = true;
      }
    }
    if (revealed) target.scrollIntoView({block:'start'});
    const handout = target.closest('[data-handout]');
    if (handout && target.tagName === 'H2') {
      const summary = handout.querySelector(':scope > summary');
      summary.focus({preventScroll:true});
      summary.scrollIntoView({block:'center'});
    }
  }
  // Reopening the same handout does not fire hashchange. Avoid a second
  // native jump to the heading after focusing its disclosure control.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const target = fragment(link.hash);
    if (target?.matches('[data-handout] h2') && target === fragment(location.hash)) {
      event.preventDefault();
      revealFragment();
    }
  });

  // Restore only a focused heading displaced by a reload (e.g. a fold
  // above it closed). Back/forward scroll restoration belongs to the UA.
  if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
    addEventListener('pageshow', () => requestAnimationFrame(() => {
      const target = fragment(location.hash);
      if (!target?.matches('[data-mbi-toc-heading]') || document.activeElement !== target) return;
      const rect = target.getBoundingClientRect();
      if (rect.top < parseFloat(getComputedStyle(target).scrollMarginBlockStart) - 2 || rect.bottom > innerHeight) {
        target.scrollIntoView({block:'start'});
      }
    }), {once:true});
  }
  addEventListener('hashchange', revealFragment);
  revealFragment();
})();

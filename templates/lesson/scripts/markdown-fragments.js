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

  // A disclosure above the heading can change height between visits. Remember
  // the aligned scroll position per entry, leaving manual reading positions alone.
  function restoreHeading() {
    const previous = document.activeElement;
    requestAnimationFrame(() => {
      const target = fragment(location.hash);
      if (!target?.matches('[data-mbi-toc-heading], [data-review-answer] h2')) return;
      const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
      const margin = parseFloat(getComputedStyle(target).scrollMarginBlockStart);
      const expected = Math.min(max, Math.max(0, scrollY + target.getBoundingClientRect().top - margin));
      const saved = history.state?.mbiAnchor;
      if (Math.abs(scrollY - expected) > 2) {
        if (saved?.id !== target.id || Math.abs(scrollY - Math.min(saved.y, max)) > 2) return;
        target.scrollIntoView({block:'start', behavior:'instant'});
      }
      // History can restore the viewport but leave Tab in the previous section.
      // Keep visible focus and any focus the reader moved since navigation.
      if (saved?.id === target.id && previous === document.activeElement && previous !== target) {
        const {top, bottom} = previous.getBoundingClientRect();
        if (bottom <= 0 || top >= innerHeight) {
          if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
          target.focus({preventScroll:true});
        }
      }
      if (saved?.id !== target.id || saved.y !== scrollY) {
        history.replaceState({...history.state, mbiAnchor:{id:target.id, y:scrollY}}, '');
      }
    });
  }
  addEventListener('pageshow', restoreHeading);
  addEventListener('hashchange', revealFragment);
  addEventListener('hashchange', restoreHeading);
  revealFragment();
})();

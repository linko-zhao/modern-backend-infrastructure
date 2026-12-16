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

  const header = document.querySelector('.lds-page-header');
  const readingTop = () => Math.max(0, header.getBoundingClientRect().bottom);

  function focusBounds(element) {
    const {top, bottom} = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    return {top:top - ring, bottom:bottom + ring};
  }

  // Native Tab scrolling can put a control behind the sticky header. Expose
  // its whole outline without intercepting the key or moving fragment targets.
  const main = document.querySelector('main');
  main.addEventListener('focusin', ({target}) => {
    if (target.tabIndex < 0 || !target.matches(':focus-visible')) return;
    const {top, bottom} = focusBounds(target);
    const edge = readingTop();
    if (top < edge) scrollBy({top:Math.floor(top - edge), behavior:'instant'});
    else if (bottom > innerHeight && bottom - top <= innerHeight - edge) {
      scrollBy({top:Math.ceil(bottom - innerHeight), behavior:'instant'});
    }
  });

  function fullyVisible(element, edge) {
    const {top, bottom} = focusBounds(element);
    return top >= edge && bottom <= innerHeight && bottom > top;
  }

  // History restores the viewport but can leave Tab and activation in another
  // section. Never reclaim a focus the reader moved or can still see.
  function resumeReading(previous, heading) {
    if (previous !== document.activeElement || previous === document.body) return;
    const edge = readingTop();
    if (fullyVisible(previous, header.contains(previous) ? 0 : edge)) return;

    // Resume before the visible links and controls, not at the start of a
    // long section that may have scrolled past. The diagram itself can span
    // the viewport, so include it even when its caption is already above us.
    let start = heading;
    if (!start || !fullyVisible(start, edge)) {
      const blocks = main.querySelectorAll('h1,h2,h3,h4,p,li,figure,summary,table,pre > code,.lds-workbench-field,.lds-workbench-controls');
      start = [...blocks].find(block => {
        const {top, bottom} = block.getBoundingClientRect();
        return top < innerHeight && bottom > edge && bottom > top &&
          (top >= edge || bottom >= innerHeight || block.matches('figure')) && block.checkVisibility();
      });
      if (start?.matches('summary')) start = start.parentElement;
    }
    if (!start) return previous.blur();
    if (start === previous) return;
    if (!start.hasAttribute('tabindex')) start.tabIndex = -1;
    start.focus({preventScroll:true});
    if (document.activeElement === previous) previous.blur();
  }

  // A disclosure above the heading can change height between visits. Remember
  // the aligned scroll position per entry, leaving manual reading positions alone.
  function restoreHeading() {
    const previous = document.activeElement;
    requestAnimationFrame(() => {
      const target = fragment(location.hash);
      // History may also return to a subheading or to an unanchored page.
      // These entries need focus recovery but no scroll correction.
      if (!target?.matches('[data-mbi-toc-heading], [data-review-answer] h2')) {
        if (previous === target) return;
        return resumeReading(previous, target?.matches('main :is(h1,h2,h3,h4)') ? target : null);
      }
      const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
      const margin = parseFloat(getComputedStyle(target).scrollMarginBlockStart);
      const expected = Math.min(max, Math.max(0, scrollY + target.getBoundingClientRect().top - margin));
      const saved = history.state?.mbiAnchor;
      if (Math.abs(scrollY - expected) > 2) {
        if (saved?.id !== target.id || Math.abs(scrollY - Math.min(saved.y, max)) > 2) {
          return resumeReading(previous, target);
        }
        target.scrollIntoView({block:'start', behavior:'instant'});
      }
      resumeReading(previous, target);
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

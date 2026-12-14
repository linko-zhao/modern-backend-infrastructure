(() => {
  function revealFragment() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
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
  addEventListener('hashchange', revealFragment);
  revealFragment();
})();

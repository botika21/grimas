/** Mega menu (desktop) and mobile navigation: aria-expanded, Escape, outside click. */
function bindToggle(btn: HTMLElement | null, panel: HTMLElement | null, onOpen?: () => void) {
  if (!btn || !panel) return;
  const set = (open: boolean) => {
    btn.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    btn.querySelector('svg')?.classList.toggle('rotate-180', open);
    if (open) onOpen?.();
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    set(panel.hidden !== false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      set(false);
      btn.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!panel.hidden && !panel.contains(e.target as Node) && !btn.contains(e.target as Node)) set(false);
  });
  // Close the mega menu when keyboard focus leaves it.
  panel.addEventListener('focusout', (e) => {
    const to = e.relatedTarget as Node | null;
    if (to && !panel.contains(to) && !btn.contains(to) && window.matchMedia('(min-width: 1024px)').matches) set(false);
  });
}

export function initNav() {
  bindToggle(document.querySelector('[data-mega-toggle]'), document.getElementById('mega-menu'), () =>
    document.querySelector<HTMLElement>('#mega-menu a')?.focus({ preventScroll: true }),
  );
  bindToggle(document.querySelector('[data-mobile-toggle]'), document.getElementById('mobile-nav'));
}

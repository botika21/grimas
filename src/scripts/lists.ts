import { read, write, KEYS, toast } from './store';

export interface QuoteItem { id: string; qty: number }

// ---------------------------------------------------------------- quote list (ajánlatlista)
export const getQuote = () => read<QuoteItem[]>(KEYS.quote, []).filter((x) => x && typeof x.id === 'string');
export function setQuote(items: QuoteItem[]) {
  write(KEYS.quote, items);
  syncQuote();
  document.dispatchEvent(new CustomEvent('quote:change'));
}
export function addQuote(id: string, qty = 1) {
  const items = getQuote();
  const hit = items.find((x) => x.id === id);
  if (hit) hit.qty = Math.min(999, hit.qty + qty);
  else items.push({ id, qty });
  setQuote(items);
}
export function syncQuote() {
  const items = getQuote();
  const ids = new Set(items.map((x) => x.id));
  document.querySelectorAll<HTMLElement>('[data-quote-count]').forEach((el) => (el.textContent = String(items.length)));
  document.querySelectorAll<HTMLButtonElement>('[data-quote-add]').forEach((b) => {
    const on = ids.has(b.dataset.quoteAdd!);
    b.setAttribute('aria-pressed', String(on));
    const label = b.querySelector('[data-label]');
    if (label) label.textContent = on ? b.dataset.labelOn! : b.dataset.labelOff!;
  });
}

// ---------------------------------------------------------------- compare (max 3)
export const getCompare = () => read<string[]>(KEYS.compare, []).filter((x) => typeof x === 'string').slice(0, 3);
export function setCompare(ids: string[]) {
  write(KEYS.compare, ids.slice(0, 3));
  syncCompare();
  document.dispatchEvent(new CustomEvent('compare:change'));
}
export function syncCompare() {
  const ids = getCompare();
  const bar = document.getElementById('compare-bar');
  const onComparePage = !!document.querySelector('[data-compare-page]');
  if (bar) {
    bar.hidden = ids.length === 0 || onComparePage;
    bar.querySelectorAll('[data-compare-count]').forEach((el) => (el.textContent = String(ids.length)));
  }
  document.querySelectorAll<HTMLButtonElement>('[data-compare-add]').forEach((b) => {
    const on = ids.includes(b.dataset.compareAdd!);
    b.setAttribute('aria-pressed', String(on));
    const label = b.querySelector('[data-label]');
    if (label) label.textContent = on ? b.dataset.labelOn! : b.dataset.labelOff!;
  });
}

export function initLists() {
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const q = target.closest<HTMLButtonElement>('[data-quote-add]');
    if (q) {
      e.preventDefault();
      const id = q.dataset.quoteAdd!;
      const inList = getQuote().some((x) => x.id === id);
      if (inList && q.dataset.toggle !== 'false') setQuote(getQuote().filter((x) => x.id !== id));
      else {
        if (!inList) addQuote(id);
        if (q.dataset.toast) toast(q.dataset.toast);
      }
      if (q.dataset.go) window.location.href = q.dataset.go;
      return;
    }
    const c = target.closest<HTMLButtonElement>('[data-compare-add]');
    if (c) {
      e.preventDefault();
      const id = c.dataset.compareAdd!;
      const ids = getCompare();
      if (ids.includes(id)) setCompare(ids.filter((x) => x !== id));
      else if (ids.length >= 3) toast(c.dataset.max || 'Max 3');
      else setCompare([...ids, id]);
      return;
    }
    if (target.closest('[data-compare-clear]')) setCompare([]);
  });
  window.addEventListener('storage', (e) => {
    if (e.key === KEYS.quote) syncQuote();
    if (e.key === KEYS.compare) syncCompare();
  });
  syncQuote();
  syncCompare();
}

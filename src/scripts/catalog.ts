import { loadProducts, esc, L, type ProductLite } from './store';
import { cardHtml } from './cards';
import { searchProducts } from './search';
import { syncCompare, syncQuote } from './lists';

/**
 * Catalog filters. State lives in the URL (?method=ut,rt&brand=fischer&industry=automotive&q=…)
 * so filtered views are linkable. Facets: OR inside a facet, AND between facets.
 */
const FACETS = ['method', 'brand', 'industry'] as const;
type Facet = (typeof FACETS)[number];
type State = Record<Facet, string[]> & { q: string };

const match = (p: ProductLite, f: Facet, vals: string[]) => {
  if (!vals.length) return true;
  if (f === 'method') return vals.some((v) => p.cp.includes(v));
  if (f === 'brand') return vals.includes(p.b);
  return vals.some((v) => p.ind.includes(v));
};

export function initCatalog() {
  const root = document.querySelector<HTMLElement>('[data-catalog]');
  if (!root) return;
  const l = L();
  const scope = root.dataset.scope || '';
  const pageSize = Number(root.dataset.pageSize || 24);
  const form = root.querySelector<HTMLFormElement>('[data-filters]')!;
  const grid = root.querySelector<HTMLElement>('[data-grid]')!;
  const more = root.querySelector<HTMLButtonElement>('[data-show-more]');
  const countEl = root.querySelector<HTMLElement>('[data-result-count]');
  const empty = root.querySelector<HTMLElement>('[data-empty]');
  const chips = root.querySelector<HTMLElement>('[data-active-filters]');
  const qInput = form.querySelector<HTMLInputElement>('input[name=q]');
  let shown = pageSize;
  let all: ProductLite[] = [];
  let ready = false;

  const readState = (): State => {
    const sp = new URLSearchParams(location.search);
    const list = (k: string) => (sp.get(k) || '').split(',').map((s) => s.trim()).filter(Boolean);
    return { method: list('method'), brand: list('brand'), industry: list('industry'), q: sp.get('q') || '' };
  };
  const formState = (): State => {
    const fd = new FormData(form);
    return {
      method: fd.getAll('method') as string[],
      brand: fd.getAll('brand') as string[],
      industry: fd.getAll('industry') as string[],
      q: String(fd.get('q') || '').trim(),
    };
  };
  const writeUrl = (s: State) => {
    const url = new URL(location.href);
    for (const f of FACETS) s[f].length ? url.searchParams.set(f, s[f].join(',')) : url.searchParams.delete(f);
    s.q ? url.searchParams.set('q', s.q) : url.searchParams.delete('q');
    history.replaceState(null, '', url.pathname + (url.search ? url.search.replace(/%2C/g, ',') : '') + url.hash);
  };
  const applyToForm = (s: State) => {
    form.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach((cb) => {
      cb.checked = (s[cb.name as Facet] ?? []).includes(cb.value);
      // Make sure checked values hidden behind "show all" are visible
      if (cb.checked) cb.closest('[data-extra]')?.removeAttribute('hidden');
    });
    if (qInput) qInput.value = s.q;
  };
  const isActive = (s: State) => !!s.q || FACETS.some((f) => s[f].length);

  async function render(resetPage = true) {
    if (!ready) {
      all = (await loadProducts()).filter((p) => !scope || p.cp.includes(scope));
      ready = true;
    }
    if (resetPage) shown = pageSize;
    const s = formState();
    writeUrl(s);
    let base = all;
    if (s.q.length >= 2) {
      const ids = new Set(all.map((p) => p.id));
      base = (await searchProducts(s.q)).filter((p) => ids.has(p.id));
    }
    const result = base.filter((p) => FACETS.every((f) => match(p, f, s[f])));

    // Facet counts (count for value v = products matching all OTHER facets + v)
    for (const f of FACETS) {
      const others = base.filter((p) => FACETS.every((g) => g === f || match(p, g, s[g])));
      form.querySelectorAll<HTMLInputElement>(`input[name=${f}]`).forEach((cb) => {
        const n = others.filter((p) => match(p, f, [cb.value])).length;
        const label = cb.closest('label');
        const c = label?.querySelector('[data-count]');
        if (c) c.textContent = String(n);
        label?.classList.toggle('opacity-45', n === 0 && !cb.checked);
      });
    }

    grid.innerHTML = result.slice(0, shown).map(cardHtml).join('');
    if (countEl) countEl.textContent = `${result.length} ${l.filters.results}`;
    if (empty) empty.hidden = result.length > 0;
    if (more) {
      const rest = result.length - shown;
      more.hidden = rest <= 0;
      more.textContent = `${l.filters.showMore} (${rest})`;
    }
    if (chips) {
      const parts: string[] = [];
      for (const f of FACETS)
        for (const v of s[f]) {
          const name = form.querySelector<HTMLInputElement>(`input[name=${f}][value="${CSS.escape(v)}"]`)?.dataset.name || v;
          parts.push(`<button type="button" class="chip is-active !text-xs" data-remove="${f}:${esc(v)}">${esc(name)} <span aria-hidden="true">×</span><span class="sr-only">– ${esc(l.quote.remove)}</span></button>`);
        }
      if (s.q) parts.push(`<button type="button" class="chip is-active !text-xs" data-remove="q:">„${esc(s.q)}” <span aria-hidden="true">×</span></button>`);
      chips.innerHTML = parts.join('');
      chips.hidden = !parts.length;
    }
    syncQuote();
    syncCompare();
  }

  const initial = readState();
  applyToForm(initial);
  if (isActive(initial)) render();

  let timer = 0;
  form.addEventListener('change', (e) => {
    if ((e.target as HTMLElement).matches('input[type=checkbox]')) render();
  });
  qInput?.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => render(), 220);
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); render(); });
  form.querySelector('[data-filter-clear]')?.addEventListener('click', () => {
    applyToForm({ method: [], brand: [], industry: [], q: '' });
    render();
  });
  chips?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-remove]');
    if (!b) return;
    const [f, v] = b.dataset.remove!.split(/:(.*)/s);
    if (f === 'q' && qInput) qInput.value = '';
    else form.querySelectorAll<HTMLInputElement>(`input[name=${f}]`).forEach((cb) => { if (cb.value === v) cb.checked = false; });
    render();
  });
  more?.addEventListener('click', () => {
    shown += pageSize;
    render(false);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-facet-more]').forEach((btn) =>
    btn.addEventListener('click', () => {
      btn.closest('fieldset')?.querySelectorAll('[data-extra]').forEach((x) => x.removeAttribute('hidden'));
      btn.remove();
    }),
  );
  const toggle = root.querySelector<HTMLButtonElement>('[data-filter-toggle]');
  const panel = root.querySelector<HTMLElement>('[data-filter-panel]');
  toggle?.addEventListener('click', () => {
    const open = panel!.classList.toggle('max-lg:hidden') === false;
    toggle.setAttribute('aria-expanded', String(open));
  });
}

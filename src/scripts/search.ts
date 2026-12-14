import type Fuse from 'fuse.js';
import { loadProducts, esc, L, type ProductLite } from './store';
import { cardHtml } from './cards';

let fusePromise: Promise<Fuse<ProductLite>> | null = null;

/** Fuse.js is loaded lazily on first use (keeps the initial bundle small). */
export function getFuse(): Promise<Fuse<ProductLite>> {
  fusePromise ??= Promise.all([import('fuse.js'), loadProducts()]).then(
    ([{ default: FuseCtor }, list]) =>
      new FuseCtor(list, {
        keys: [
          { name: 'n', weight: 3 },
          { name: 'bn', weight: 2 },
          { name: 'cn', weight: 1.5 },
          { name: 'k', weight: 1 },
          { name: 's', weight: 0.5 },
        ],
        threshold: 0.34,
        ignoreLocation: true,
        ignoreDiacritics: true,
        minMatchCharLength: 2,
      }),
  );
  return fusePromise;
}

export async function searchProducts(q: string, limit = 500): Promise<ProductLite[]> {
  const fuse = await getFuse();
  return fuse.search(q.trim(), { limit }).map((r) => r.item);
}

function initHeaderSearch() {
  const form = document.querySelector<HTMLFormElement>('[data-search-form]');
  const input = form?.querySelector<HTMLInputElement>('[data-search-input]');
  const box = form?.querySelector<HTMLElement>('[data-search-results]');
  if (!form || !input || !box) return;
  input.setAttribute('role', 'combobox');
  let active = -1;
  let timer = 0;
  const close = () => {
    box.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  };
  const options = () => Array.from(box.querySelectorAll<HTMLAnchorElement>('[role=option]'));
  const highlight = (i: number) => {
    const opts = options();
    if (!opts.length) return;
    active = (i + opts.length) % opts.length;
    opts.forEach((o, j) => {
      o.setAttribute('aria-selected', String(j === active));
      o.classList.toggle('bg-zinc-100', j === active);
    });
    input.setAttribute('aria-activedescendant', opts[active].id);
    opts[active].scrollIntoView({ block: 'nearest' });
  };
  const render = async () => {
    const q = input.value.trim();
    if (q.length < 2) return close();
    const l = L();
    const hits = await searchProducts(q, 7);
    if (input.value.trim() !== q) return;
    const all = `${form.action}?q=${encodeURIComponent(q)}`;
    box.innerHTML = hits.length
      ? `<ul role="listbox" id="hdr-search-list" aria-label="${esc(l.search.label)}" class="max-h-[70vh] overflow-y-auto py-1">${hits
          .map(
            (p, i) => `<li><a role="option" id="hs-${i}" aria-selected="false" href="${esc(p.u)}" class="flex items-center gap-3 px-3 py-2 hover:bg-zinc-100">
              <span class="flex size-12 shrink-0 items-center justify-center rounded bg-white ring-1 ring-zinc-200">${p.i ? `<img src="${esc(p.i)}" alt="" width="48" height="48" class="max-h-11 max-w-11 object-contain" loading="lazy">` : ''}</span>
              <span class="min-w-0"><span class="block truncate text-sm font-medium text-ink-900">${esc(p.n)}</span><span class="block truncate text-xs text-zinc-600">${esc([p.bn, p.cn].filter(Boolean).join(' · '))}</span></span></a></li>`,
          )
          .join('')}</ul><a href="${esc(all)}" class="block border-t border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm font-semibold hover:bg-zinc-100">${esc(l.search.seeAll)} →</a>`
      : `<p class="px-4 py-3 text-sm text-zinc-600">${esc(l.search.noResults)}</p>`;
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    active = -1;
  };
  input.addEventListener('focus', () => void getFuse(), { once: true });
  input.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(render, 120);
  });
  input.addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); options()[active]?.click(); }
    else if (e.key === 'Escape') close();
  });
  document.addEventListener('click', (e) => { if (!form.contains(e.target as Node)) close(); });
}

/** Full search results page (/ro/cautare/?q=…). */
function initSearchPage() {
  const root = document.querySelector<HTMLElement>('[data-search-page]');
  if (!root) return;
  const input = root.querySelector<HTMLInputElement>('input[name=q]')!;
  const list = root.querySelector<HTMLElement>('[data-search-list]')!;
  const status = root.querySelector<HTMLElement>('[data-search-status]')!;
  const l = L();
  const run = async () => {
    const q = input.value.trim();
    const url = new URL(location.href);
    if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
    history.replaceState(null, '', url);
    if (q.length < 2) { list.innerHTML = ''; status.textContent = l.search.hint; return; }
    status.textContent = l.search.loading;
    const hits = await searchProducts(q, 120);
    list.innerHTML = hits.map(cardHtml).join('');
    status.textContent = hits.length ? `${hits.length} ${l.search.count} – „${q}”` : l.search.noResults;
  };
  input.value = new URLSearchParams(location.search).get('q') ?? '';
  let timer = 0;
  input.addEventListener('input', () => { window.clearTimeout(timer); timer = window.setTimeout(run, 200); });
  root.querySelector('form')?.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  run();
}

export function initSearch() {
  initHeaderSearch();
  initSearchPage();
}

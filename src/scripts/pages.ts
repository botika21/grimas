import { loadProducts, esc, L, read, write, KEYS, type ProductLite } from './store';
import { getQuote, setQuote, getCompare, setCompare, syncQuote } from './lists';
import { svg } from '../lib/icons';

// ---------------------------------------------------------------- hero slider
function initSlider() {
  document.querySelectorAll<HTMLElement>('[data-slider]').forEach((root) => {
    const slides = Array.from(root.querySelectorAll<HTMLElement>('[data-slide]'));
    const dots = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-dot]'));
    const playBtn = root.querySelector<HTMLButtonElement>('[data-play]');
    if (slides.length < 2) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0;
    let playing = !reduced;
    let timer = 0;
    const go = (n: number) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, j) => {
        const on = j === i;
        s.hidden = !on;
        s.toggleAttribute('inert', !on);
      });
      dots.forEach((d, j) => d.setAttribute('aria-current', String(j === i)));
    };
    const schedule = () => {
      window.clearInterval(timer);
      if (playing) timer = window.setInterval(() => go(i + 1), 7000);
    };
    const setPlaying = (p: boolean) => {
      playing = p;
      if (playBtn) {
        playBtn.setAttribute('aria-pressed', String(!p));
        playBtn.setAttribute('aria-label', p ? playBtn.dataset.pause! : playBtn.dataset.play!);
        playBtn.innerHTML = svg(p ? 'pause' : 'play', 'size-4');
      }
      schedule();
    };
    root.querySelector('[data-prev]')?.addEventListener('click', () => { go(i - 1); schedule(); });
    root.querySelector('[data-next]')?.addEventListener('click', () => { go(i + 1); schedule(); });
    dots.forEach((d, j) => d.addEventListener('click', () => { go(j); schedule(); }));
    playBtn?.addEventListener('click', () => setPlaying(!playing));
    // Pause while the user interacts (WCAG 2.2.2)
    root.addEventListener('mouseenter', () => window.clearInterval(timer));
    root.addEventListener('mouseleave', schedule);
    root.addEventListener('focusin', () => window.clearInterval(timer));
    root.addEventListener('focusout', schedule);
    setPlaying(playing);
  });
}

// ---------------------------------------------------------------- product gallery (scroll-snap)
function initGallery() {
  document.querySelectorAll<HTMLElement>('[data-gallery]').forEach((root) => {
    const track = root.querySelector<HTMLElement>('[data-gallery-track]')!;
    const thumbs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-thumb]'));
    const count = thumbs.length;
    const current = () => Math.round(track.scrollLeft / track.clientWidth);
    const show = (n: number) => track.scrollTo({ left: ((n + count) % count) * track.clientWidth, behavior: 'smooth' });
    thumbs.forEach((t, j) => t.addEventListener('click', () => show(j)));
    root.querySelector('[data-gallery-prev]')?.addEventListener('click', () => show(current() - 1));
    root.querySelector('[data-gallery-next]')?.addEventListener('click', () => show(current() + 1));
    let raf = 0;
    track.addEventListener('scroll', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const c = current();
        thumbs.forEach((t, j) => t.setAttribute('aria-current', String(j === c)));
      });
    });
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(current() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(current() - 1); }
    });
  });
}

// ---------------------------------------------------------------- quote list page
async function initQuotePage() {
  const root = document.querySelector<HTMLElement>('[data-quote-page]');
  if (!root) return;
  const l = L();
  const list = root.querySelector<HTMLElement>('[data-quote-list]')!;
  const empty = root.querySelector<HTMLElement>('[data-quote-empty]')!;
  const index = new Map((await loadProducts()).map((p) => [p.id, p]));
  const render = () => {
    const items = getQuote().filter((x) => index.has(x.id));
    empty.hidden = items.length > 0;
    list.hidden = items.length === 0;
    list.innerHTML = items
      .map(({ id, qty }) => {
        const p = index.get(id)!;
        return `<li class="flex items-center gap-4 py-4" data-quote-row="${esc(id)}" data-name="${esc(p.n)}" data-url="${esc(new URL(p.u, location.href).href)}">
          <span class="flex size-16 shrink-0 items-center justify-center rounded-lg bg-white ring-1 ring-zinc-200">${p.i ? `<img src="${esc(p.i)}" alt="" width="64" height="64" class="max-h-14 max-w-14 object-contain">` : ''}</span>
          <span class="min-w-0 flex-1"><a href="${esc(p.u)}" class="font-semibold text-ink-900 hover:underline">${esc(p.n)}</a><span class="block text-xs text-zinc-600">${esc([p.bn, p.cn].filter(Boolean).join(' · '))}</span></span>
          <label class="flex items-center gap-2 text-sm"><span class="sr-only sm:not-sr-only">${esc(l.quote.qty)}</span>
            <input type="number" min="1" max="999" value="${qty}" class="field !w-20 !py-1.5" data-qty="${esc(id)}" aria-label="${esc(l.quote.qty)} – ${esc(p.n)}"></label>
          <button type="button" class="btn-ghost !p-2 text-zinc-600 hover:text-red-700" data-remove="${esc(id)}" aria-label="${esc(l.quote.remove)} – ${esc(p.n)}">${svg('trash', 'size-4.5')}</button>
        </li>`;
      })
      .join('');
  };
  list.addEventListener('change', (e) => {
    const inp = (e.target as HTMLElement).closest<HTMLInputElement>('[data-qty]');
    if (!inp) return;
    const q = Math.max(1, Math.min(999, Number(inp.value) || 1));
    inp.value = String(q);
    setQuote(getQuote().map((x) => (x.id === inp.dataset.qty ? { ...x, qty: q } : x)));
  });
  list.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-remove]');
    if (!b) return;
    setQuote(getQuote().filter((x) => x.id !== b.dataset.remove));
    render();
    (list.querySelector('button[data-remove]') as HTMLElement | null ?? empty).focus?.();
  });
  render();
}

// ---------------------------------------------------------------- compare page
async function initComparePage() {
  const root = document.querySelector<HTMLElement>('[data-compare-page]');
  if (!root) return;
  const l = L();
  const box = root.querySelector<HTMLElement>('[data-compare-table]')!;
  const empty = root.querySelector<HTMLElement>('[data-compare-empty]')!;
  const industryNames: Record<string, string> = JSON.parse(root.dataset.industries || '{}');
  const index = new Map((await loadProducts()).map((p) => [p.id, p]));

  // Allow sharing: ?ids=a,b,c overrides stored selection
  const fromUrl = new URLSearchParams(location.search).get('ids');
  if (fromUrl) setCompare(fromUrl.split(',').filter((id) => index.has(id)));

  const render = () => {
    const ps = getCompare().map((id) => index.get(id)).filter(Boolean) as ProductLite[];
    empty.hidden = ps.length > 0;
    box.hidden = ps.length === 0;
    if (!ps.length) return void (box.innerHTML = '');
    const labels: string[] = [];
    ps.forEach((p) => p.sp.forEach(([k]) => { if (!labels.includes(k)) labels.push(k); }));
    const cell = (s: string) => `<td class="border-t border-zinc-200 p-3 align-top text-sm">${s || `<span class="text-zinc-500">${esc(l.compare.noValue)}</span>`}</td>`;
    const row = (label: string, f: (p: ProductLite) => string) =>
      `<tr><th scope="row" class="sticky left-0 w-40 border-t border-zinc-200 bg-zinc-50 p-3 text-left align-top text-sm font-semibold">${esc(label)}</th>${ps.map((p) => cell(f(p))).join('')}</tr>`;
    const share = `${location.pathname}?ids=${ps.map((p) => p.id).join(',')}`;
    box.innerHTML = `<div class="relative overflow-x-auto rounded-xl border border-zinc-200"><table class="w-full min-w-[640px] table-fixed border-collapse">
      <caption class="sr-only">${esc(l.compare.title)}</caption>
      <thead><tr><td class="w-40 bg-zinc-50 p-3"></td>${ps
        .map(
          (p) => `<th scope="col" class="p-3 text-left align-top">
          <div class="flex aspect-[4/3] items-center justify-center rounded-lg bg-white ring-1 ring-zinc-200">${p.i ? `<img src="${esc(p.i)}" alt="" width="200" height="150" class="max-h-[85%] max-w-[85%] object-contain">` : ''}</div>
          <a href="${esc(p.u)}" class="mt-3 block text-[15px] leading-snug font-semibold text-ink-900 hover:underline">${esc(p.n)}</a>
          <button type="button" class="mt-2 inline-flex items-center gap-1 text-xs font-normal text-zinc-600 hover:text-red-700" data-cmp-remove="${esc(p.id)}">${svg('close', 'size-3.5')} ${esc(l.compare.remove)}</button></th>`,
        )
        .join('')}</tr></thead>
      <tbody>
        ${row(l.compare.brand, (p) => esc(p.bn))}
        ${row(l.compare.category, (p) => esc(p.cn))}
        ${row(l.product.description, (p) => esc(p.s))}
        ${labels.length ? labels.map((k) => row(k, (p) => esc(p.sp.find(([x]) => x === k)?.[1] ?? ''))).join('') : row(l.compare.specs, () => `<span class="badge-todo">TODO</span> <span class="text-xs text-zinc-600">${esc(l.product.specsTodo)}</span>`)}
        ${row(l.compare.industries, (p) => esc(p.ind.map((i) => industryNames[i] ?? i).join(', ')))}
        ${row(l.compare.datasheet, (p) => (p.ds ? `<a class="link" href="${esc(p.ds)}" target="_blank" rel="noopener">PDF</a>` : `<span class="badge-todo">TODO</span>`))}
        ${row('', (p) => `<button type="button" class="btn-primary !px-3 !py-2 text-xs" data-quote-add="${esc(p.id)}" data-toggle="false" data-toast="${esc(l.quote.toast)}" data-label-on="${esc(l.quote.added)}" data-label-off="${esc(l.quote.add)}">${svg('clipboard', 'size-4')}<span data-label>${esc(l.quote.add)}</span></button>`)}
      </tbody></table></div>
      <p class="mt-3 text-sm text-zinc-600">${svg('info', 'inline size-4 align-[-3px]')} <a class="link" href="${esc(share)}">${esc(l.compare.share)}</a></p>`;
    syncQuote();
  };
  box.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cmp-remove]');
    if (b) { setCompare(getCompare().filter((x) => x !== b.dataset.cmpRemove)); render(); }
  });
  render();
}

// ---------------------------------------------------------------- thank-you page
function initThanks() {
  const root = document.querySelector<HTMLElement>('[data-thanks]');
  if (!root) return;
  const l = L();
  const sub = read<any>(KEYS.submission, null, 'session');
  const box = root.querySelector<HTMLElement>('[data-thanks-summary]');
  if (!box) return;
  if (!sub) { root.querySelector('[data-thanks-none]')?.removeAttribute('hidden'); return; }
  if (sub.demo) root.querySelector('[data-thanks-demo]')?.removeAttribute('hidden');
  const rows = Object.entries(sub.data as Record<string, string | string[]>)
    .filter(([k, v]) => k !== 'gdpr' && v !== '')
    .map(([k, v]) => `<div class="grid gap-1 py-2 sm:grid-cols-3"><dt class="text-sm font-semibold text-ink-900">${esc(sub.labels?.[k] || k)}</dt><dd class="text-sm text-zinc-700 sm:col-span-2 whitespace-pre-line">${esc(Array.isArray(v) ? v.join(', ') : v)}</dd></div>`)
    .join('');
  const items = Array.isArray(sub.items) && sub.items.length
    ? `<h3 class="mt-6 text-base font-bold">${esc(l.quote.items)}</h3><ul class="mt-2 divide-y divide-zinc-200 rounded-lg border border-zinc-200">${sub.items
        .map((it: any) => `<li class="flex justify-between gap-4 px-4 py-2 text-sm"><a class="link" href="${esc(it.url)}">${esc(it.name)}</a><span>× ${Number(it.qty)}</span></li>`)
        .join('')}</ul>`
    : '';
  box.innerHTML = `<p class="text-sm text-zinc-600">${esc(l.thanks.type)}: <strong class="text-ink-900">${esc(l.thanks.types[sub.type] ?? sub.type)}</strong> · ${esc(new Date(sub.ts).toLocaleString(document.documentElement.lang))}</p>
    <dl class="mt-4 divide-y divide-zinc-200">${rows}</dl>${items}`;
  box.hidden = false;
}

// ---------------------------------------------------------------- prefill forms from URL (?subject=demo&product=id&course=…)
async function initPrefill() {
  const forms = document.querySelectorAll<HTMLFormElement>('form[data-prefill]');
  if (!forms.length) return;
  const sp = new URLSearchParams(location.search);
  if (![...sp.keys()].length) return;
  const fields: HTMLInputElement[] = [];
  forms.forEach((form) => {
    sp.forEach((v, k) => {
      const el = form.elements.namedItem(k) as HTMLInputElement | HTMLSelectElement | null;
      if (!el || !('value' in el)) return;
      if (el instanceof HTMLSelectElement) { if ([...el.options].some((o) => o.value === v)) el.value = v; }
      else el.value = v;
      if (k === 'product' && el instanceof HTMLInputElement) fields.push(el);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  // Replace the product id with its readable name once the index is loaded
  const productId = sp.get('product');
  if (!productId || !fields.length) return;
  const product = (await loadProducts()).find((p) => p.id === productId);
  fields.forEach((f) => { if (f.value === productId) f.value = product ? product.n : ''; });
}

// ---------------------------------------------------------------- course registration: session list follows course
function initCourseForm() {
  document.querySelectorAll<HTMLFormElement>('form[data-form="course"]').forEach((form) => {
    const course = form.elements.namedItem('course') as HTMLSelectElement | null;
    const session = form.elements.namedItem('session') as HTMLSelectElement | null;
    if (!course || !session) return;
    const sync = () => {
      [...session.options].forEach((o) => {
        const ok = !o.dataset.course || o.dataset.course === course.value;
        o.hidden = !ok;
        o.disabled = !ok;
      });
      if (session.selectedOptions[0]?.disabled) session.value = '';
    };
    course.addEventListener('change', sync);
    session.addEventListener('change', () => {
      const c = session.selectedOptions[0]?.dataset.course;
      if (c && course.value !== c) { course.value = c; sync(); }
    });
    sync();
  });
  // "Register" buttons in the calendar jump to the form with the session preselected
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLAnchorElement>('[data-register-session]');
    if (!b) return;
    const form = document.querySelector<HTMLFormElement>('form[data-form="course"]');
    const session = form?.elements.namedItem('session') as HTMLSelectElement | null;
    if (session) { session.value = b.dataset.registerSession!; session.dispatchEvent(new Event('change')); }
  });
}

// ---------------------------------------------------------------- e-mail gated downloads (UI only)
function initGate() {
  const GATE = 'gc:gate';
  const reveal = () => document.querySelectorAll<HTMLElement>('[data-gated]').forEach((el) => {
    el.querySelector('[data-gated-link]')?.removeAttribute('hidden');
    el.querySelector('form[data-form="download"]')?.setAttribute('hidden', '');
  });
  if (read(GATE, false, 'session')) reveal();
  document.querySelectorAll<HTMLFormElement>('[data-gated] form[data-form="download"]').forEach((f) =>
    f.addEventListener('form:done', () => { write(GATE, true, 'session'); reveal(); }),
  );
}

export function initPages() {
  initSlider();
  initGallery();
  initQuotePage();
  initComparePage();
  initThanks();
  initPrefill();
  initCourseForm();
  initGate();
}

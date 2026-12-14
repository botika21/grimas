import { esc, L, type ProductLite } from './store';
import { getQuote, getCompare } from './lists';
import { svg } from '../lib/icons';

/** Client-side twin of src/components/ProductCard.astro – keep the markup in sync. */
export function cardHtml(p: ProductLite): string {
  const l = L();
  const inQuote = getQuote().some((x) => x.id === p.id);
  const inCompare = getCompare().includes(p.id);
  const meta = [p.bn, p.cn].filter(Boolean).map(esc).join(' · ');
  return `<article class="card group relative flex flex-col overflow-hidden transition hover:shadow-lg">
  <div class="relative aspect-[4/3] bg-white p-4">${p.i ? `<img src="${esc(p.i)}" alt="" loading="lazy" decoding="async" width="400" height="300" class="h-full w-full object-contain transition group-hover:scale-[1.03]">` : ''}</div>
  <div class="flex flex-1 flex-col gap-1.5 border-t border-zinc-100 p-4">
    <p class="text-xs text-zinc-600">${meta}</p>
    <h3 class="text-[15px] leading-snug font-semibold"><a href="${esc(p.u)}" class="after:absolute after:inset-0 hover:underline">${esc(p.n)}</a></h3>
    <p class="line-clamp-2 text-sm text-zinc-600">${esc(p.s)}</p>
    <div class="relative z-10 mt-auto flex flex-wrap gap-2 pt-3">
      <button type="button" class="btn-outline !px-3 !py-1.5 text-xs aria-pressed:border-ink-900 aria-pressed:bg-brand-50" data-quote-add="${esc(p.id)}" aria-pressed="${inQuote}" data-label-on="${esc(l.quote.added)}" data-label-off="${esc(l.quote.add)}" data-toast="${esc(l.quote.toast)}">${svg('clipboard', 'size-4')}<span data-label>${esc(inQuote ? l.quote.added : l.quote.add)}</span></button>
      <button type="button" class="btn-ghost !px-3 !py-1.5 text-xs aria-pressed:bg-zinc-100" data-compare-add="${esc(p.id)}" aria-pressed="${inCompare}" data-label-on="${esc(l.compare.added)}" data-label-off="${esc(l.compare.add)}" data-max="${esc(l.compare.max)}">${svg('compare', 'size-4')}<span data-label>${esc(inCompare ? l.compare.added : l.compare.add)}</span></button>
    </div>
  </div>
</article>`;
}

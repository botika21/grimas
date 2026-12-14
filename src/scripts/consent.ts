import { read, write, KEYS } from './store';

/**
 * Cookie consent: necessary (always), statistics, external media.
 * Choice is stored in localStorage (gc:consent) and exposed as window.gcConsent.
 * Hook analytics into the "consent:change" event once a tool is chosen (TODO at go-live).
 */
export interface Consent { necessary: true; statistics: boolean; media: boolean; ts: number; v: 1 }

declare global {
  interface Window { gcConsent?: Consent | null }
}

const get = () => {
  const c = read<Consent | null>(KEYS.consent, null);
  return c && c.v === 1 ? c : null;
};

function apply(c: Consent) {
  write(KEYS.consent, c);
  window.gcConsent = c;
  const banner = document.getElementById('cookie-banner');
  if (banner) banner.hidden = true;
  document.dispatchEvent(new CustomEvent('consent:change', { detail: c }));
  if (c.media) document.querySelectorAll<HTMLElement>('[data-map]').forEach(loadMap);
}

const make = (statistics: boolean, media: boolean): Consent => ({ necessary: true, statistics, media, ts: Date.now(), v: 1 });

export function loadMap(box: HTMLElement) {
  if (box.dataset.loaded) return;
  const src = box.dataset.mapSrc;
  if (!src) return;
  const iframe = document.createElement('iframe');
  iframe.src = src;
  iframe.title = box.dataset.mapTitle || 'Map';
  iframe.loading = 'lazy';
  iframe.referrerPolicy = 'no-referrer-when-downgrade';
  iframe.className = 'absolute inset-0 h-full w-full border-0';
  box.querySelector('[data-map-placeholder]')?.remove();
  box.appendChild(iframe);
  box.dataset.loaded = '1';
}

export function initConsent() {
  const banner = document.getElementById('cookie-banner');
  const dialog = document.getElementById('cookie-dialog') as HTMLDialogElement | null;
  const current = get();
  window.gcConsent = current;
  if (!current && banner) banner.hidden = false;

  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-cookie-accept]')) apply(make(true, true));
    else if (t.closest('[data-cookie-reject]')) {
      apply(make(false, false));
      dialog?.close();
    } else if (t.closest('[data-cookie-open]')) {
      const c = get();
      const form = dialog?.querySelector('form');
      if (form) {
        (form.elements.namedItem('statistics') as HTMLInputElement).checked = !!c?.statistics;
        (form.elements.namedItem('media') as HTMLInputElement).checked = !!c?.media;
      }
      dialog?.showModal();
    } else if (t.closest('[data-cookie-save]')) {
      const form = dialog?.querySelector('form');
      if (!form) return;
      apply(make((form.elements.namedItem('statistics') as HTMLInputElement).checked, (form.elements.namedItem('media') as HTMLInputElement).checked));
    }
  });

  // Click-to-load map (only loads Google content after an explicit click or media consent).
  document.querySelectorAll<HTMLElement>('[data-map]').forEach((box) => {
    if (current?.media) return loadMap(box);
    box.querySelector('[data-map-load]')?.addEventListener('click', () => {
      const remember = box.querySelector<HTMLInputElement>('[data-map-remember]');
      if (remember?.checked) apply(make(get()?.statistics ?? false, true));
      loadMap(box);
    });
  });
}

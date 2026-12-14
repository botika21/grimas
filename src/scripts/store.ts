/**
 * Storage helpers. Every access is wrapped in try/catch: storage can be disabled
 * (private mode, strict cookie settings, quota exceeded) and must never break the page.
 */
type Area = 'local' | 'session';
const area = (a: Area): Storage | null => {
  try {
    return a === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
};

export function read<T>(key: string, fallback: T, a: Area = 'local'): T {
  try {
    const raw = area(a)?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function write(key: string, value: unknown, a: Area = 'local'): boolean {
  try {
    area(a)?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function remove(key: string, a: Area = 'local') {
  try {
    area(a)?.removeItem(key);
  } catch {
    /* ignore */
  }
}

export const KEYS = {
  quote: 'gc:quote',
  compare: 'gc:compare',
  consent: 'gc:consent',
  submission: 'gc:submission',
} as const;

export const lang = () => (document.documentElement.dataset.lang || 'ro') as 'ro' | 'hu' | 'en';

/** Subfolder the site is served from ('' at the domain root, '/dev' for BASE_PATH=/dev). */
export const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** Compact product record served by /api/{lang}/products.json (see src/pages/api/[lang]/products.json.ts). */
export interface ProductLite {
  id: string; n: string; u: string; i: string;
  b: string; bn: string; c: string; cn: string; cp: string[];
  s: string; sp: [string, string][]; ind: string[]; ds: string; k: string; f: boolean;
}

let i18nCache: any;
/** UI strings embedded by Base.astro (<script id="gc-i18n" type="application/json">). */
export const L = (): any => (i18nCache ??= JSON.parse(document.getElementById('gc-i18n')?.textContent || '{}'));

let productsPromise: Promise<ProductLite[]> | null = null;
/** Lazily loads the compact product index for the current language (search, compare, quote list). */
export function loadProducts(): Promise<ProductLite[]> {
  productsPromise ??= fetch(`${BASE}/api/${lang()}/products.json`)
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []);
  return productsPromise;
}

export function toast(msg: string) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('opacity-0', 'translate-y-[-8px]');
  window.clearTimeout((el as any)._t);
  (el as any)._t = window.setTimeout(() => el.classList.add('opacity-0', 'translate-y-[-8px]'), 2600);
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

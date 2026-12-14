export const LANGS = ['ro', 'hu', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'ro';
export const LOCALE: Record<Lang, string> = { ro: 'ro-RO', hu: 'hu-HU', en: 'en-GB' };
export const OG_LOCALE: Record<Lang, string> = { ro: 'ro_RO', hu: 'hu_HU', en: 'en_GB' };

export type I18n<T = string> = Record<Lang, T>;

/** Localized URL segments ("beszédes URL-ek"). */
export const SEG = {
  products: { ro: 'produse', hu: 'termekek', en: 'products' },
  services: { ro: 'servicii', hu: 'szolgaltatasok', en: 'services' },
  calibration: { ro: 'calibrare', hu: 'kalibralas', en: 'calibration' },
  custom: { ro: 'solutii-personalizate', hu: 'egyedi-megoldasok', en: 'custom-solutions' },
  training: { ro: 'cursuri', hu: 'kepzesek', en: 'training' },
  blog: { ro: 'baza-de-cunostinte', hu: 'tudastar', en: 'knowledge-base' },
  references: { ro: 'referinte', hu: 'referenciak', en: 'case-studies' },
  downloads: { ro: 'descarcari', hu: 'letoltesek', en: 'downloads' },
  about: { ro: 'despre-noi', hu: 'rolunk', en: 'about-us' },
  contact: { ro: 'contact', hu: 'kapcsolat', en: 'contact' },
  quote: { ro: 'cerere-oferta', hu: 'ajanlatkeres', en: 'request-a-quote' },
  thanks: { ro: 'multumim', hu: 'koszonjuk', en: 'thank-you' },
  compare: { ro: 'comparare', hu: 'osszehasonlitas', en: 'compare' },
  search: { ro: 'cautare', hu: 'kereses', en: 'search' },
  privacy: { ro: 'politica-de-confidentialitate', hu: 'adatvedelmi-tajekoztato', en: 'privacy-policy' },
  terms: { ro: 'termeni-si-conditii', hu: 'aszf', en: 'terms-and-conditions' },
  cookies: { ro: 'politica-cookie', hu: 'suti-szabalyzat', en: 'cookie-policy' },
} as const satisfies Record<string, I18n>;

export type PageKey = keyof typeof SEG;

/** Subfolder the site is served from, without trailing slash: '' at the domain root, '/dev' for BASE_PATH=/dev. */
export const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');
/** Prefix a root-relative path ("/ro/…", "/favicon.ico") with the base folder. External URLs pass through. */
export const withBase = (p: string) => (p.startsWith('/') && !p.startsWith('//') ? BASE + p : p);

export const home = (lang: Lang) => withBase(`/${lang}/`);
export const page = (lang: Lang, key: PageKey) => withBase(`/${lang}/${SEG[key][lang]}/`);
export const subpage = (lang: Lang, key: PageKey, sub: PageKey) => withBase(`/${lang}/${SEG[key][lang]}/${SEG[sub][lang]}/`);
export const catUrl = (lang: Lang, cat: { slug: I18n }) => withBase(`/${lang}/${SEG.products[lang]}/${cat.slug[lang]}/`);
export const blogUrl = (lang: Lang, slug: string) => withBase(`/${lang}/${SEG.blog[lang]}/${slug}/`);

export function isLang(x: string | undefined): x is Lang {
  return !!x && (LANGS as readonly string[]).includes(x);
}

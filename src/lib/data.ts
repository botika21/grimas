import { marked } from 'marked';
import categoriesJson from '../../data/categories.json';
import brandsJson from '../../data/brands.json';
import industriesJson from '../../data/industries.json';
import downloadsJson from '../../data/downloads.json';
import siteJson from '../../data/site.json';
import servicesJson from '../../data/services.json';
import coursesJson from '../../data/courses.json';
import caseStudiesJson from '../../data/case-studies.json';
import { SEG, withBase, type I18n, type Lang } from './routes';

export type Text = I18n<string>;
export interface Spec { label: Text; value: Text | string }
export interface Product {
  id: string; name: Text; slug: Text; category: string; brand: string | null; industries: string[]; images: string[];
  short: Text; description: Text; features: I18n<string[]> | null; applications: I18n<string[]> | null; specs: Spec[];
  datasheets: { title: string; url: string }[]; related: string[]; featured: boolean; source: string; order: number;
}
export interface Category { id: string; parent: string | null; name: Text; slug: Text; intro: Text; image: string | null; source: string | null; productCount: number }
export interface Brand { id: string; name: string; country: Text | null; logo: string | null; productCount: number }
export interface Industry { id: string; name: Text; slug: Text; source: string }

export const categories = categoriesJson as Category[];
export const brands = brandsJson as Brand[];
export const industries = industriesJson as Industry[];
export const downloads = downloadsJson as any[];
export const site = siteJson as any;
export const services = servicesJson as any;
export const courses = coursesJson as any;
export const caseStudies = (caseStudiesJson as any).items as any[];

export const GROUPS = ['ndt', 'dt', 'metrology', 'pipe-bending'] as const;

// ---------------------------------------------------------------- products
// One JSON file per product in /data/products (editable in the Decap CMS admin, see public/admin/config.yml).
// Records coming from the CMS may be incomplete, so everything is normalised here.
const LANG_KEYS = ['ro', 'hu', 'en'] as const;
export const isTodo = (s: unknown): boolean => typeof s === 'string' && /^\s*TODO/.test(s);
const slugify = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const text = (v: any, fallback = 'TODO'): Text => {
  const o: any = typeof v === 'string' ? { ro: v } : { ...(v ?? {}) };
  for (const l of LANG_KEYS) o[l] = typeof o[l] === 'string' && o[l].trim() ? o[l].trim() : fallback;
  return o;
};
/** Descriptions imported from the old site are HTML; new ones written in the CMS are Markdown. */
const html = (s: string) => (isTodo(s) || /^\s*</.test(s) ? s : (marked.parse(s, { async: false }) as string));
const lists = (v: any): I18n<string[]> | null => {
  if (!v) return null;
  const o: any = {};
  for (const l of LANG_KEYS) { const a = (v[l] ?? []).map((x: any) => String(x).trim()).filter(Boolean); if (a.length) o[l] = a; }
  return Object.keys(o).length ? o : null;
};
function normaliseProduct(raw: any, file: string): Product {
  const id = raw.id || file.replace(/^.*\/|\.json$/g, '');
  if (!categoriesJson.some((c: any) => c.id === raw.category)) throw new Error(`data/products/${id}.json: unknown category "${raw.category}"`);
  const name = text(raw.name);
  if (isTodo(name.ro)) throw new Error(`data/products/${id}.json: Romanian name (name.ro) is required`);
  const slug: any = {};
  for (const l of LANG_KEYS) slug[l] = raw.slug?.[l] || raw.slug?.ro || slugify(isTodo(name[l]) ? name.ro : name[l]) || id;
  const short = text(raw.short);
  if (isTodo(short.ro)) short.ro = name.ro;
  const description = text(raw.description);
  for (const l of LANG_KEYS) description[l] = html(description[l]);
  return {
    id, name, slug, description,
    category: raw.category,
    brand: raw.brand || null,
    industries: raw.industries ?? [],
    images: (raw.images ?? []).filter(Boolean),
    short,
    features: lists(raw.features),
    applications: lists(raw.applications),
    specs: (raw.specs ?? []).filter((x: any) => x?.label?.ro && x?.value).map((x: any) => ({ label: text(x.label, ''), value: typeof x.value === 'string' ? x.value : text(x.value, '') })),
    datasheets: (raw.datasheets ?? []).filter((d: any) => d?.url).map((d: any) => ({ title: d.title || '', url: withBase(d.url) })),
    related: raw.related ?? [],
    featured: !!raw.featured,
    source: raw.source ?? '',
    order: Number.isFinite(raw.order) ? raw.order : 100000,
  };
}
const productFiles = import.meta.glob<any>('../../data/products/*.json', { eager: true, import: 'default' });
export const products: Product[] = Object.entries(productFiles)
  .map(([file, raw]) => normaliseProduct(raw, file))
  .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

// Product counts are derived from the data (categories count their whole subtree), so new products show up everywhere.
for (const b of brands) b.productCount = products.filter((p) => p.brand === b.id).length;

const catMap = new Map(categories.map((c) => [c.id, c]));
const prodMap = new Map(products.map((p) => [p.id, p]));
const brandMap = new Map(brands.map((b) => [b.id, b]));
const indMap = new Map(industries.map((i) => [i.id, i]));

export const getCategory = (id: string) => catMap.get(id)!;
export const getProduct = (id: string) => prodMap.get(id);
export const getBrand = (id: string | null | undefined) => (id ? brandMap.get(id) : undefined);
export const getIndustry = (id: string) => indMap.get(id);

export const childrenOf = (id: string | null) => categories.filter((c) => c.parent === id && c.productCount > 0 || (c.parent === id && c.intro.ro));
export const groups = () => GROUPS.map((g) => getCategory(g));

/** Path from group (level 1) to the category itself. */
export function ancestry(id: string): Category[] {
  const out: Category[] = [];
  let c = catMap.get(id);
  while (c) { out.unshift(c); c = c.parent ? catMap.get(c.parent) : undefined; }
  return out;
}
export function subtreeIds(id: string): Set<string> {
  const out = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of categories) if (c.parent && out.has(c.parent) && !out.has(c.id)) { out.add(c.id); grew = true; }
  }
  return out;
}
for (const c of categories) { const ids = subtreeIds(c.id); c.productCount = products.filter((p) => ids.has(p.category)).length; }
export const productsIn = (catId: string) => { const s = subtreeIds(catId); return products.filter((p) => s.has(p.category)); };
/** Level-2 category ("method") of a product, e.g. ut, rt, hardness. */
export const methodOf = (p: Product) => ancestry(p.category)[1]?.id ?? ancestry(p.category)[0].id;
export const groupOf = (p: Product) => ancestry(p.category)[0].id;

// ---------------------------------------------------------------- URLs
export const productUrl = (lang: Lang, p: Product) => withBase(`/${lang}/${SEG.products[lang]}/${getCategory(p.category).slug[lang]}/${p.slug[lang]}/`);
export const categoryUrl = (lang: Lang, c: Category) => withBase(`/${lang}/${SEG.products[lang]}/${c.slug[lang]}/`);

// ---------------------------------------------------------------- text helpers
/** Localised value with Romanian fallback when the translation is missing/TODO. */
export function tx(v: Text | string | null | undefined, lang: Lang): string {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  const s = v[lang];
  if (s && !isTodo(s)) return s;
  return v.ro && !isTodo(v.ro) ? v.ro : (s || v.ro || '');
}
/** True when the requested language has no real translation. */
export const missing = (v: Text | null | undefined, lang: Lang) => !v || !v[lang] || isTodo(v[lang]);
export const productName = (p: Product, lang: Lang) => tx(p.name, lang);
export const brandName = (p: Product) => getBrand(p.brand)?.name ?? '';

export function productSummary(p: Product, lang: Lang): string {
  if (!missing(p.short, lang)) return p.short[lang];
  // Template fallback (no invented facts): category + brand.
  const cat = tx(getCategory(p.category).name, lang);
  const b = brandName(p);
  if (lang === 'hu') return `${cat}${b ? ` – ${b}` : ''}. Részletes leírás és ajánlat kérésre.`;
  if (lang === 'en') return `${cat}${b ? ` – ${b}` : ''}. Detailed information and quotation on request.`;
  return p.short.ro;
}

export const fmtDate = (iso: string, lang: Lang) =>
  new Date(iso + 'T12:00:00').toLocaleDateString(lang === 'ro' ? 'ro-RO' : lang === 'hu' ? 'hu-HU' : 'en-GB', { year: 'numeric', month: 'long', day: 'numeric' });

export const featuredProducts = () => products.filter((p) => p.featured);

/** Display order everywhere (SSR + client index): featured first, then the `order` field. */
export function sortProducts(list: Product[]): Product[] {
  const idx = new Map(products.map((p, i) => [p.id, i]));
  return [...list].sort((a, b) => Number(b.featured) - Number(a.featured) || idx.get(a.id)! - idx.get(b.id)!);
}
export const categoryPath = (p: Product) => ancestry(p.category).map((c) => c.id);

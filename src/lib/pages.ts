import { getCollection, type CollectionEntry } from 'astro:content';
import { LANGS, SEG, BASE, withBase, home, page, subpage, blogUrl, type Lang, type PageKey } from './routes';
import { categories, products, caseStudies, categoryUrl, productUrl } from './data';

/** Every generated page (used by src/pages/[...path].astro and the sitemap). */
export type View =
  | 'home' | 'catalog' | 'category' | 'product' | 'services' | 'calibration' | 'custom' | 'training'
  | 'blog' | 'post' | 'references' | 'case' | 'downloads' | 'about' | 'contact' | 'quote' | 'thanks'
  | 'compare' | 'search' | 'privacy' | 'terms' | 'cookies';

export interface Route {
  /** URL path without base folder and leading/trailing slash, e.g. "ro/produse/durimetre" */
  path: string;
  url: string;
  lang: Lang;
  view: View;
  id?: string;
  alternates: Partial<Record<Lang, string>>;
  /** Exclude from sitemap (utility pages) */
  utility?: boolean;
}

const UTILITY: View[] = ['quote', 'thanks', 'compare', 'search'];

export type Post = CollectionEntry<'blog'>;
let postsCache: Post[] | null = null;
export async function posts(): Promise<Post[]> {
  postsCache ??= (await getCollection('blog')).sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
  return postsCache;
}
export const postUrl = (p: Post) => blogUrl(p.data.lang, p.data.urlSlug);
export const caseUrl = (lang: Lang, cs: any) => withBase(`/${lang}/${SEG.references[lang]}/${cs.slug[lang]}/`);

let routesCache: Route[] | null = null;
export async function allRoutes(): Promise<Route[]> {
  if (routesCache) return routesCache;
  const out: Route[] = [];
  const add = (view: View, urlFor: (l: Lang) => string | undefined, id?: string) => {
    const alternates: Partial<Record<Lang, string>> = {};
    for (const l of LANGS) {
      const u = urlFor(l);
      if (u) alternates[l] = u;
    }
    for (const l of LANGS) {
      const url = alternates[l];
      if (!url) continue;
      // url carries the base folder (/dev/ro/…); the route param must not
      out.push({ path: url.slice(BASE.length).replace(/^\/|\/$/g, ''), url, lang: l, view, id, alternates, utility: UTILITY.includes(view) });
    }
  };

  add('home', home);
  const simple: [View, PageKey][] = [
    ['catalog', 'products'], ['services', 'services'], ['training', 'training'], ['blog', 'blog'], ['references', 'references'],
    ['downloads', 'downloads'], ['about', 'about'], ['contact', 'contact'], ['quote', 'quote'], ['thanks', 'thanks'],
    ['compare', 'compare'], ['search', 'search'], ['privacy', 'privacy'], ['terms', 'terms'], ['cookies', 'cookies'],
  ];
  for (const [view, key] of simple) add(view, (l) => page(l, key));
  add('calibration', (l) => subpage(l, 'services', 'calibration'));
  add('custom', (l) => subpage(l, 'services', 'custom'));

  for (const c of categories) add('category', (l) => categoryUrl(l, c), c.id);
  for (const p of products) add('product', (l) => productUrl(l, p), p.id);
  for (const cs of caseStudies) add('case', (l) => caseUrl(l, cs), cs.id);

  const byKey = new Map<string, Post[]>();
  for (const p of await posts()) byKey.set(p.data.translationKey, [...(byKey.get(p.data.translationKey) ?? []), p]);
  for (const [key, group] of byKey) add('post', (l) => { const p = group.find((x) => x.data.lang === l); return p ? postUrl(p) : undefined; }, key);

  const seen = new Set<string>();
  for (const r of out) {
    if (seen.has(r.path)) throw new Error(`Duplicate route: ${r.path}`);
    seen.add(r.path);
  }
  routesCache = out;
  return out;
}

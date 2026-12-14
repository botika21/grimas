import type { APIRoute, GetStaticPaths } from 'astro';
import { LANGS, type Lang } from '../../../lib/routes';
import { products, sortProducts, productName, productSummary, productUrl, getBrand, getCategory, categoryPath, ancestry, tx, isTodo } from '../../../lib/data';
import { thumb } from '../../../lib/images';

/** Compact product index per language for client-side search, filters, compare and quote list. */
export const getStaticPaths = (() => LANGS.map((lang) => ({ params: { lang } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
  const lang = params.lang as Lang;
  const out = await Promise.all(
    sortProducts(products).map(async (p) => {
      const cat = getCategory(p.category);
      const brand = getBrand(p.brand);
      const k = [p.name.ro, p.name.hu, p.name.en, ...ancestry(p.category).map((c) => `${c.name.ro} ${c.name[lang]}`)]
        .filter((x, i, a) => x && !isTodo(x) && a.indexOf(x) === i)
        .join(' | ');
      return {
        id: p.id,
        n: productName(p, lang),
        u: productUrl(lang, p),
        i: await thumb(p.images[0]),
        b: p.brand ?? '',
        bn: brand?.name ?? '',
        c: cat.id,
        cn: tx(cat.name, lang),
        cp: categoryPath(p),
        s: productSummary(p, lang),
        sp: p.specs.map((s) => [tx(s.label, lang), typeof s.value === 'string' ? s.value : tx(s.value, lang)]),
        ind: p.industries,
        ds: p.datasheets[0]?.url ?? '',
        k,
        f: p.featured,
      };
    }),
  );
  return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};

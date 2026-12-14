import type { APIRoute } from 'astro';
import { allRoutes } from '../lib/pages';
import { LANGS } from '../lib/routes';

/** sitemap.xml with xhtml:link hreflang alternates (localized slugs differ per language). */
export const GET: APIRoute = async ({ site }) => {
  const base = site ?? new URL('https://example.com');
  const abs = (p: string) => new URL(p, base).toString();
  const urls = (await allRoutes())
    .filter((r) => !r.utility)
    .map((r) => {
      const alts = LANGS.filter((l) => r.alternates[l]).map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${abs(r.alternates[l]!)}"/>`);
      if (r.alternates.ro) alts.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${abs(r.alternates.ro)}"/>`);
      return `  <url>\n    <loc>${abs(r.url)}</loc>\n${alts.join('\n')}\n  </url>`;
    });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};

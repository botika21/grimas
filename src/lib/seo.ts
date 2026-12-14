import { site, tx, getBrand, getCategory, productSummary, type Product } from './data';
import { LOCALE, withBase, type Lang } from './routes';

export const abs = (base: URL | string, path: string) => new URL(path, base).toString();

const c = site.company;
const address = {
  '@type': 'PostalAddress',
  streetAddress: c.office.street,
  postalCode: c.office.postalCode,
  addressLocality: c.office.city,
  addressRegion: c.office.county,
  addressCountry: c.office.country,
};

export function organization(base: URL | string, logoUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': abs(base, withBase('/#organization')),
    name: c.legalName,
    alternateName: c.name,
    url: abs(base, withBase('/')),
    logo: logoUrl,
    email: c.email,
    telephone: c.phone,
    foundingDate: String(c.founded),
    vatID: c.vatId,
    address,
    sameAs: [c.social.facebook, c.social.linkedin, c.website],
    memberOf: { '@type': 'Organization', name: 'ARoENd', url: 'https://aroend.ro/en/home/' },
    parentOrganization: site.partners.map((p: any) => ({ '@type': 'Organization', name: p.name, url: p.url })),
  };
}

export function localBusiness(base: URL | string, lang: Lang, imageUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': abs(base, withBase('/#localbusiness')),
    name: c.legalName,
    image: imageUrl,
    url: abs(base, withBase(`/${lang}/`)),
    telephone: c.phone,
    email: c.email,
    address,
    areaServed: 'RO',
    parentOrganization: { '@id': abs(base, withBase('/#organization')) },
    // TODO: add openingHoursSpecification and geo once confirmed by GrimasControl.
  };
}

export function breadcrumbList(base: URL | string, items: { name: string; href: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(base, it.href) })),
  };
}

export function productLd(base: URL | string, lang: Lang, p: Product, url: string, images: string[]) {
  const brand = getBrand(p.brand);
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: tx(p.name, lang),
    description: productSummary(p, lang),
    url: abs(base, url),
    image: images,
    category: tx(getCategory(p.category).name, lang),
    sku: p.id,
    // No prices on a B2B quote-based site – offers intentionally omitted.
  };
  if (brand) ld.brand = { '@type': 'Brand', name: brand.name };
  if (p.specs.length) ld.additionalProperty = p.specs.map((s) => ({ '@type': 'PropertyValue', name: tx(s.label, lang), value: typeof s.value === 'string' ? s.value : tx(s.value, lang) }));
  return ld;
}

export function articleLd(base: URL | string, lang: Lang, a: { title: string; description: string; date: Date; url: string; image?: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.title,
    description: a.description,
    datePublished: a.date.toISOString(),
    inLanguage: LOCALE[lang],
    mainEntityOfPage: abs(base, a.url),
    image: a.image ? [a.image] : undefined,
    author: { '@id': abs(base, withBase('/#organization')) },
    publisher: { '@id': abs(base, withBase('/#organization')) },
  };
}

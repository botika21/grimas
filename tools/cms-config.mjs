// Generates public/admin/config.yml for the Decap CMS admin (/admin/).
// The category / brand / industry dropdowns are filled from /data, so re-run this after changing
// data/categories.json, data/brands.json or data/industries.json:
//   node tools/cms-config.mjs
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const categories = read('categories.json');
const brands = read('brands.json');
const industries = read('industries.json');

// ------------------------------------------------------------------ options from data
const byId = new Map(categories.map((c) => [c.id, c]));
const path = (c) => { const out = []; for (let x = c; x; x = x.parent ? byId.get(x.parent) : null) out.unshift(x.name.hu); return out.join(' › '); };
const hasChildren = new Set(categories.map((c) => c.parent).filter(Boolean));
const catOption = (c) => ({ label: path(c), value: c.id });
const sortLabel = (a, b) => a.label.localeCompare(b.label, 'hu');
const leafCategories = categories.filter((c) => !hasChildren.has(c.id)).map(catOption).sort(sortLabel);
const allCategories = categories.map(catOption).sort(sortLabel);
const brandOptions = brands.map((b) => ({ label: b.name, value: b.id })).sort(sortLabel);
const industryOptions = industries.map((i) => ({ label: i.name.hu, value: i.id })).sort(sortLabel);
const levelOptions = [{ label: 'Kezdő', value: 'beginner' }, { label: 'Haladó', value: 'intermediate' }, { label: 'Szakértő', value: 'advanced' }];

// ------------------------------------------------------------------ field helpers
const LANGS = [['ro', 'Román'], ['hu', 'Magyar'], ['en', 'Angol']];
const TR_HINT = 'Üresen hagyva (vagy „TODO” értékkel) a román szöveg jelenik meg.';
/** { ro, hu, en } object; Romanian required unless optional. */
const i18n = (name, label, widget = 'string', { optional = false, hint, extra = {} } = {}) => ({
  name, label, widget: 'object', collapsed: false, ...(hint ? { hint } : {}), ...(optional ? { required: false } : {}),
  fields: LANGS.map(([l, ln]) => ({
    name: l, label: ln, widget, ...extra,
    ...(l === 'ro' ? (optional ? { required: false } : {}) : { required: false, hint: TR_HINT }),
  })),
});
const i18nList = (name, label, hint) => ({
  name, label, widget: 'object', collapsed: true, required: false, hint,
  fields: LANGS.map(([l, ln]) => ({ name: l, label: ln, widget: 'list', required: false, field: { name: 'item', label: 'Sor', widget: 'string' } })),
});
const date = (name, label, required = true) => ({
  name, label, widget: 'datetime', format: 'YYYY-MM-DD', date_format: 'YYYY-MM-DD', time_format: false, picker_utc: true, ...(required ? {} : { required: false }),
});
const productRelation = (name, label, multiple, hint) => ({
  name, label, widget: 'relation', collection: 'products', value_field: 'id', search_fields: ['name.ro', 'name.hu', 'id'],
  display_fields: ['name.ro'], multiple, required: false, options_length: 40, ...(multiple ? { default: [] } : {}), ...(hint ? { hint } : {}),
});
const ID_PATTERN = ['^[a-z0-9-]+$', 'Csak kisbetű (ékezet nélkül), szám és kötőjel'];

// ------------------------------------------------------------------ collections
const blog = (lang, label) => ({
  name: `blog_${lang}`,
  label,
  label_singular: 'Cikk',
  folder: `src/content/blog/${lang}`,
  create: true,
  slug: '{{fields.urlSlug}}',
  extension: 'md',
  format: 'frontmatter',
  summary: '{{title}} – {{date}}',
  sortable_fields: ['date', 'title'],
  fields: [
    { name: 'title', label: 'Cím', widget: 'string' },
    { name: 'description', label: 'Bevezető / meta leírás', widget: 'text', hint: 'Kb. 120–160 karakter. A listában és a Google-találatban jelenik meg.' },
    date('date', 'Dátum'),
    { name: 'lang', label: 'Nyelv', widget: 'hidden', default: lang },
    { name: 'translationKey', label: 'Fordításkulcs', widget: 'string', pattern: ID_PATTERN, hint: 'Ugyanaz a cikk RO/HU/EN változatában ugyanaz legyen (pl. hardness-tester). Ez köti össze a nyelvi változatokat.' },
    { name: 'urlSlug', label: 'URL-részlet', widget: 'string', pattern: ID_PATTERN, hint: 'A cikk címe az URL-ben, pl. hogyan-valasszunk-kemenysegmerot. Ez lesz a fájlnév is.' },
    { name: 'category', label: 'Témakör', widget: 'select', options: [{ label: 'Keménységmérés', value: 'hardness' }, { label: 'Roncsolásmentes vizsgálat (NDT)', value: 'ndt' }, { label: 'Rétegvastagság-mérés', value: 'coating' }] },
    { name: 'cover', label: 'Borítókép', widget: 'image', required: false },
    { name: 'readingMinutes', label: 'Olvasási idő (perc)', widget: 'number', value_type: 'int', default: 5 },
    { name: 'reviewRequired', label: '„Szakmai ellenőrzés alatt” jelzés mutatása', widget: 'boolean', default: true },
    productRelation('relatedProducts', 'Kapcsolódó termékek', true),
    { name: 'relatedCategories', label: 'Kapcsolódó termékkategóriák', widget: 'select', multiple: true, required: false, default: [], options: allCategories },
    { name: 'body', label: 'Szöveg', widget: 'markdown' },
  ],
});

const products = {
  name: 'products',
  label: 'Termékek',
  label_singular: 'Termék',
  folder: 'data/products',
  extension: 'json',
  format: 'json',
  create: true,
  delete: true,
  identifier_field: 'id',
  slug: '{{fields.id}}',
  summary: '{{name.ro}}',
  sortable_fields: ['order', 'id'],
  view_filters: [{ label: 'Kiemelt termékek', field: 'featured', pattern: true }],
  view_groups: [{ label: 'Kategória', field: 'category' }, { label: 'Márka', field: 'brand' }],
  media_folder: '/src/assets/products',
  public_folder: 'products',
  editor: { preview: false },
  fields: [
    { name: 'id', label: 'Azonosító', widget: 'string', pattern: ID_PATTERN, hint: 'Belső azonosító és fájlnév (pl. feritscope-dmp30). Létrehozás után ne módosítsd.' },
    i18n('name', 'Terméknév'),
    { name: 'category', label: 'Kategória', widget: 'select', options: leafCategories },
    { name: 'brand', label: 'Márka', widget: 'select', required: false, options: brandOptions, hint: 'Ha a márka nincs a listában: data/brands.json, majd node tools/cms-config.mjs' },
    { name: 'industries', label: 'Iparágak (szűrő)', widget: 'select', multiple: true, required: false, default: [], options: industryOptions },
    { name: 'images', label: 'Képek', widget: 'list', required: false, hint: 'Az első kép a fő kép. JPG vagy PNG, legalább 1000 px széles.', field: { name: 'image', label: 'Kép', widget: 'image' } },
    i18n('short', 'Rövid leírás', 'text', { hint: '1–2 mondat: a terméklistában és a Google-találatban jelenik meg.' }),
    i18n('description', 'Részletes leírás', 'markdown', {
      optional: true,
      hint: 'A régi oldalról átvett leírások HTML-ben vannak, ezeket „Markdown” (nyers) módban szerkeszd. Új terméknél nyugodtan használd a szövegszerkesztő módot.',
      extra: { modes: ['raw', 'rich_text'] },
    }),
    i18nList('features', 'Jellemzők (felsorolás)', 'Rövid pontok, soronként egy jellemző.'),
    i18nList('applications', 'Alkalmazási területek (felsorolás)'),
    {
      name: 'specs', label: 'Műszaki adatok', widget: 'list', required: false, summary: '{{fields.label.ro}}: {{fields.value.ro}}',
      hint: 'Csak a gyártói adatlapon szereplő értékeket add meg.',
      fields: [i18n('label', 'Megnevezés'), i18n('value', 'Érték')],
    },
    {
      name: 'datasheets', label: 'Adatlapok (PDF)', widget: 'list', required: false, summary: '{{fields.title}}',
      fields: [
        { name: 'title', label: 'Megnevezés', widget: 'string', required: false },
        { name: 'url', label: 'PDF fájl vagy link', widget: 'file', media_folder: '/public/files/datasheets', public_folder: '/files/datasheets' },
      ],
    },
    productRelation('related', 'Hasonló termékek', true, 'Ha üres, a termékoldal ugyanabból a kategóriából ajánl.'),
    { name: 'featured', label: 'Kiemelt termék', widget: 'boolean', default: false, hint: 'A kiemelt termékek a listák elején jelennek meg.' },
    { name: 'order', label: 'Sorrend', widget: 'number', value_type: 'int', default: 9000, hint: 'Kisebb szám = előrébb a listákban (a meglévő termékek: 10–2620).' },
    { name: 'slug', label: 'URL-részletek', widget: 'object', collapsed: true, required: false,
      hint: 'Üresen hagyva a terméknévből készül. Meglévő terméknél ne módosítsd: a régi linkek és átirányítások erre mutatnak.',
      fields: LANGS.map(([l, ln]) => ({ name: l, label: ln, widget: 'string', required: false, pattern: ['^[a-z0-9-]*$', ID_PATTERN[1]] })) },
    { name: 'source', label: 'Forrás (régi oldal)', widget: 'hidden', required: false },
  ],
};

const training = {
  name: 'training',
  label: 'Képzések',
  editor: { preview: false },
  files: [{
    name: 'courses',
    label: 'Képzések és időpontok',
    file: 'data/courses.json',
    fields: [
      { name: '_note', widget: 'hidden', required: false },
      i18n('intro', 'Bevezető szöveg', 'text'),
      {
        name: 'courses', label: 'Képzések', label_singular: 'képzés', widget: 'list', summary: '{{fields.name.ro}}',
        fields: [
          { name: 'id', label: 'Azonosító', widget: 'string', pattern: ID_PATTERN, hint: 'pl. ultrasonic-basics. Mentés után ezzel lehet időpontot hozzárendelni.' },
          i18n('name', 'Képzés neve'),
          i18n('description', 'Leírás', 'text', { optional: true }),
          { name: 'image', label: 'Kép', widget: 'image', required: false, media_folder: '/src/assets/courses', public_folder: 'courses' },
          { name: 'level', label: 'Szint', widget: 'select', options: levelOptions, required: false },
          { name: 'brand', label: 'Márka (berendezések)', widget: 'select', options: brandOptions, required: false },
          { name: 'category', label: 'Kapcsolódó termékkategória', widget: 'select', options: allCategories, required: false },
        ],
      },
      {
        name: 'sessions', label: 'Időpontok (naptár)', label_singular: 'időpont', widget: 'list', required: false, summary: '{{fields.date}} – {{fields.course}}',
        hint: 'A lejárt időpontok a következő buildnél automatikusan eltűnnek az oldalról.',
        fields: [
          { name: 'course', label: 'Képzés', widget: 'relation', collection: 'training', file: 'courses', value_field: 'courses.*.id', search_fields: ['courses.*.name.ro'], display_fields: ['courses.*.name.ro'],
            hint: 'Új képzés csak a „Képzések” lista mentése után jelenik meg itt.' },
          date('date', 'Kezdés'),
          date('endDate', 'Befejezés (többnapos képzésnél)', false),
          i18n('location', 'Helyszín'),
          i18n('duration', 'Időtartam', 'string', { hint: 'pl. 2 zile / 2 nap / 2 days' }),
          { name: 'level', label: 'Szint', widget: 'select', options: levelOptions, required: false },
          { name: 'seats', label: 'Szabad helyek', widget: 'string', required: false },
          { name: 'placeholder', label: 'Tájékoztató (még nem megerősített) időpont', widget: 'boolean', default: false, hint: 'Bekapcsolva „TODO” jelzés jelenik meg, és az időpont nem kerül a Google-nek szóló strukturált adatokba.' },
          { name: 'id', label: 'Azonosító', widget: 'string', required: false, pattern: ['^[a-z0-9-]*$', ID_PATTERN[1]], hint: 'Elhagyható – üresen a képzésből és a dátumból készül.' },
        ],
      },
      {
        name: 'kits', label: 'Oktatási készletek doboz', widget: 'object', collapsed: true, required: false,
        fields: [
          productRelation('product', 'Termék', false),
          { name: 'image', label: 'Kép', widget: 'image', required: false, media_folder: '/src/assets/courses', public_folder: 'courses' },
          i18n('text', 'Szöveg', 'text'),
        ],
      },
    ],
  }],
};

const config = {
  backend: { name: 'git-gateway', branch: 'main' },
  local_backend: true,
  locale: 'hu',
  media_folder: 'src/assets/uploads',
  public_folder: 'uploads',
  slug: { encoding: 'ascii', clean_accents: true, sanitize_replacement: '-' },
  collections: [
    blog('ro', 'Blog – román (RO)'),
    blog('hu', 'Blog – magyar (HU)'),
    blog('en', 'Blog – angol (EN)'),
    products,
    training,
  ],
};

// ------------------------------------------------------------------ minimal YAML writer
const plain = /^[A-Za-z_][A-Za-z0-9_./-]*$/;
const reserved = /^(true|false|null|yes|no|on|off|y|n|~)$/i;
const scalar = (v) => (typeof v === 'string' ? (plain.test(v) && !reserved.test(v) ? v : JSON.stringify(v)) : JSON.stringify(v));
const isScalar = (v) => v === null || typeof v !== 'object';
const flow = (v) => (Array.isArray(v) ? `[${v.map(flow).join(', ')}]` : isScalar(v) ? scalar(v) : `{ ${Object.entries(v).map(([k, x]) => `${k}: ${flow(x)}`).join(', ')} }`);
const small = (v) => isScalar(v) || (Array.isArray(v) ? v.every(isScalar) : Object.values(v).every((x) => isScalar(x) || (Array.isArray(x) && x.every(isScalar))) && flow(v).length <= 110);
function block(v, ind) {
  const pad = ' '.repeat(ind);
  if (Array.isArray(v)) {
    return v.map((x) => (small(x) ? `${pad}- ${flow(x)}` : `${pad}- ${block(x, ind + 2).trimStart()}`)).join('\n');
  }
  return Object.entries(v).map(([k, x]) => (small(x) ? `${pad}${k}: ${flow(x)}` : `${pad}${k}:\n${block(x, ind + 2)}`)).join('\n');
}

const header = `# Decap CMS – GENERATED by tools/cms-config.mjs. Do not edit by hand: change the script and run
#   node tools/cms-config.mjs
# Local editing (no login): run \`npm run dev\` and \`npx decap-server\`, then open http://localhost:4321/admin/
# Production: enable Netlify Identity + Git Gateway, or switch the backend to GitHub:
#   backend: { name: github, repo: <org>/<repo>, branch: main }
`;
fs.writeFileSync(new URL('../public/admin/config.yml', import.meta.url), `${header}\n${block(config, 0)}\n`);
fs.mkdirSync(new URL('../public/files/datasheets/', import.meta.url), { recursive: true });
console.log(`public/admin/config.yml: ${leafCategories.length} product categories, ${brandOptions.length} brands, ${industryOptions.length} industries`);

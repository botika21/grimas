# GrimasControl – demó weboldal

Statikus, háromnyelvű (RO / HU / EN) demó a GrimasControl SRL (Sepsiszentgyörgy / Sfântu Gheorghe) számára:
ipari vizsgálóberendezések katalógusa, ajánlatkérés, szerviz/kalibrálás, képzések, tudástár.

* **Astro 7** (statikus kimenet) + **Tailwind CSS 4**, kliensoldali kereső **Fuse.js**-sel
* Tartalom JSON-ból (`/data`) és Markdownból (`src/content/blog`); **admin felület** (Decap CMS, `/admin/`) a blogcikkekhez, termékekhez és képzésekhez
* A demó **noindex** (meta + `robots.txt`), a fejlécben **DEMO** jelölés
* Minden hiányzó adat **`TODO`** jelöléssel szerepel – a weboldalon sárga szaggatott keretes „TODO” címke jelzi

---

## 1. Telepítés és futtatás

Követelmény: **Node.js 22.12+** (tesztelve: Node 24), npm.

```bash
npm install
npm run dev        # fejlesztői szerver: http://localhost:4321  (a gyökér a böngésző nyelve alapján /ro/, /hu/ vagy /en/ oldalra irányít)
npm run build      # statikus build a dist/ mappába (~1100 oldal, az első build a képoptimalizálás miatt pár perc)
npm run preview    # a dist/ kiszolgálása helyben
npm run check      # TypeScript / Astro ellenőrzés
```

Környezeti változók (`.env.example` → `.env`, **build időben** olvasódnak):

| Változó | Jelentés | Alapérték |
|---|---|---|
| `SITE_URL` | végleges domain (canonical, hreflang, sitemap, OG) | `https://demo.grimascontrol.ro` (TODO) |
| `PUBLIC_FORM_ENDPOINT` | minden űrlap ide küld (pl. Formspree) – üresen demó mód | üres |
| `PUBLIC_NOINDEX` | `false` = a noindex meta eltávolítása élesítéskor | `true` |
| `BASE_PATH` | almappa, ha az oldal nem a domain gyökerén fut (pl. `/dev`) – lásd 7. pont | üres (gyökér) |

## 2. Könyvtárszerkezet

```
data/                     tartalom (JSON) – products/<id>.json (termékenként egy fájl), categories, brands,
                          industries, downloads, site (cégadatok, statisztika, csapat…), services, courses, case-studies
src/content/blog/{ro,hu,en}/   tudástár cikkek (Markdown)
src/assets/               képek (Astro optimalizálja: WebP, reszponzív méretek)
src/lib/                  routes.ts (nyelvi URL-szegmensek), i18n.ts (UI-szövegek), data.ts (adatelérés),
                          pages.ts (az összes generált oldal listája), seo.ts (Schema.org)
src/pages/[...path].astro egyetlen catch-all route generálja az összes nyelvi oldalt (src/views/*)
src/pages/api/[lang]/products.json.ts   tömör termékindex a keresőhöz, szűrőkhöz, összehasonlításhoz
src/pages/sitemap.xml.ts  sitemap hreflang-alternatívákkal
src/scripts/              kliensoldali JS (menü, sütik, űrlapok, kereső, szűrők, ajánlatlista, összehasonlítás)
public/admin/             admin felület (Decap CMS) – config.yml-t a tools/cms-config.mjs generálja
tools/importer/           egyszeri tartalom-importáló a régi oldalról (nem része a buildnek)
tools/redirects.mjs       public/_redirects generálása (régi .html URL-ek → új URL-ek)
```

## 3. Nyelvek és URL-ek

* Külön URL-ek: `/ro/…` (alapértelmezett, `x-default`), `/hu/…`, `/en/…`; minden oldalon `hreflang` linkek, a nyelvváltó a megfelelő fordított oldalra visz.
* Beszédes, lokalizált URL-ek, pl. `/ro/produse/durimetre-portabile/…`, `/hu/termekek/hordozhato-kemenysegmerok/…`, `/en/products/portable-hardness-testers/…`.
* Az URL-szegmensek a `src/lib/routes.ts` `SEG` táblájában, a felületi szövegek az `src/lib/i18n.ts`-ben vannak.
* Hiányzó fordításnál (`"TODO"`) a román szöveg jelenik meg (`tx()` függvény), terméknél semleges sablon (kategória + márka) – nem találunk ki adatot.

## 4. Tartalom szerkesztése

### Termékek – `data/products/<id>.json`
Termékenként egy JSON-fájl (az admin felület ezeket szerkeszti). Csak az `id`, `name.ro` és `category` kötelező – a többi mező hiánya esetén a `src/lib/data.ts` pótolja (URL-részlet a névből, fordítás helyett román szöveg).
```jsonc
{
  "id": "…",                       // állandó azonosító (ajánlatlista, összehasonlítás, kapcsolódó termékek)
  "name":  { "ro": "…", "hu": "…", "en": "…" },
  "slug":  { "ro": "…", "hu": "…", "en": "…" },   // URL-részlet nyelvenként
  "category": "hardness-portable",  // categories.json id (levélkategória)
  "brand": "ernst" | null,          // brands.json id
  "industries": ["automotive", …],  // industries.json id-k (szűrő)
  "images": ["products/x-1.jpg", …],// src/assets-hez relatív útvonal
  "short": {…}, "description": {…}, // rövid leírás / leírás nyelvenként: HTML (régi oldalról) vagy Markdown; "TODO" vagy üres = hiányzik
  "features": {…} | null, "applications": {…} | null,
  "specs": [{ "label": {…}, "value": {…} }],         // műszaki adatok táblázat + összehasonlítás
  "datasheets": [{ "title": "…", "url": "…pdf" }],
  "related": ["id", …], "featured": true|false, "source": "eredeti oldal URL",
  "order": 10                        // sorrend a listákban (kisebb = előrébb; kiemeltek mindig elöl)
}
```
* **Új kép:** másold a fájlt `src/assets/products/` alá, és add hozzá az `images` tömbhöz.
* **Fordítás pótlása:** a `"TODO"` értéket cseréld a szövegre – a „TODO” jelölés automatikusan eltűnik.
* **Kiemelt termékek / hero:** `featured: true`; a főoldali slider termékei a `data/site.json` → `hero` listában.

### Egyéb adatfájlok
| Fájl | Tartalom |
|---|---|
| `data/categories.json` | kategóriafa (`parent`), nevek, bevezetők, URL-részletek |
| `data/brands.json`, `data/industries.json` | márkák (szűrő, logó: `logo` mező – TODO), 24 alkalmazási terület |
| `data/site.json` | cégadatok, telefon, WhatsApp, nyitvatartás, statisztikák, történet, csapat, tanúsítványok, partnerek |
| `data/services.json` | szerviz, kalibrálás, mérések, egyedi megoldások |
| `data/courses.json` | képzések és időpontok (`sessions`; `placeholder: true` = TODO) |
| `data/downloads.json` | katalógusok, PDF-ek (`gated: true` = e-mail-kapus letöltés) |
| `data/case-studies.json` | esettanulmányok (probléma – megoldás – eredmény) |

### Tudástár (blog)
Markdown fájlok: `src/content/blog/{ro,hu,en}/*.md`. A különböző nyelvű változatokat a közös `translationKey` köti össze (hreflang + nyelvváltó). Frontmatter mezők: `title, description, date, lang, translationKey, urlSlug, category (hardness|ndt|coating), cover, readingMinutes, reviewRequired, relatedProducts, relatedCategories`. `reviewRequired: true` esetén a cikk „szakmai ellenőrzésre vár” jelzést mutat.

### Admin felület (Decap CMS) – `/admin/`
Böngészős, magyar nyelvű szerkesztőfelület. Gyűjtemények: **Blog (RO / HU / EN)**, **Termékek**, **Képzések** (képzések + naptár).
A mentés közvetlenül a projekt fájljait írja (`src/content/blog/…`, `data/products/…`, `data/courses.json`); a feltöltött képek az `src/assets/` alá kerülnek, a PDF-adatlapok a `public/files/datasheets/` alá.

**Indítás helyben** (két terminál, bejelentkezés nélkül):
```bash
npm run dev            # 1. terminál
npx decap-server       # 2. terminál – helyi „proxy”, ez írja a fájlokat
```
Majd: `http://localhost:4321/admin/` → *Login*. A mentett tartalom azonnal látszik a `http://localhost:4321/` oldalon.

**Új blogcikk:** *Blog – magyar (HU)* → *+ Cikk*. A cím, bevezető, dátum, témakör és szöveg mellett:
* **URL-részlet** – a cikk címe az URL-ben (pl. `hogyan-valasszunk-kemenysegmerot`);
* **Fordításkulcs** – ugyanaz a RO / HU / EN változatban (pl. `hardness-tester`); ez köti össze a nyelvi változatokat (nyelvváltó, hreflang). Egy nyelven is publikálható;
* a „Szakmai ellenőrzés alatt” kapcsolót a jóváhagyott cikkeknél kapcsold ki.

**Új termék:** *Termékek* → *+ Termék*. Kötelező: **Azonosító** (kisbetű-kötőjel, később ne változtasd), **román név**, **kategória**, **román rövid leírás**. Minden más opcionális:
* üresen hagyott magyar/angol mezőnél a román szöveg vagy semleges sablon jelenik meg;
* **Képek**: az első a fő kép; **Adatlapok**: PDF feltöltése vagy külső link;
* **Részletes leírás**: Markdown. A régi oldalról átvett leírások HTML-ben vannak – ezeket „Markdown” (nyers) módban szerkeszd;
* a termék automatikusan megjelenik a kategóriában, szűrőkben, keresőben, sitemapben.

**Új képzés / időpont:** *Képzések* → *Képzések és időpontok*:
* **Képzések** lista → *Új képzés* (azonosító, név, leírás, kép, szint, márka, kapcsolódó kategória) → **Publikálás**;
* **Időpontok (naptár)** → *Új időpont*: képzés (a legördülő a már mentett képzéseket mutatja), kezdés/befejezés, helyszín, időtartam, szint, szabad helyek. A „Tájékoztató időpont” kapcsoló „TODO” jelzést tesz mellé;
* a lejárt időpontok a következő buildnél automatikusan eltűnnek; ha nincs időpont, a naptár ezt jelzi, a jelentkezés továbbra is működik.

**Élesben** (bejelentkezéssel): a szerkesztések Git-commitként kerülnek a tárolóba, és a tárhely újraépíti az oldalt.
* Netlify: *Identity* + *Git Gateway* bekapcsolása (a `config.yml` alapból erre van állítva), vagy
* GitHub backend: a `tools/cms-config.mjs`-ben `backend: { name: 'github', repo: '<szervezet>/<repo>', branch: 'main' }`.

**Konfiguráció:** a `public/admin/config.yml`-t a `tools/cms-config.mjs` generálja – a kategória-, márka- és iparág-listákat az adatfájlokból veszi. Ha a `categories.json`, `brands.json` vagy `industries.json` változik, futtasd: `node tools/cms-config.mjs`.

## 5. Űrlapok és végpont beállítása

Űrlapok: ajánlatkérés (`quote`), kapcsolat/kérdés/bemutató (`question`), kalibrálási időpont (`calibration`), képzésre jelentkezés (`course`), hírlevél (`newsletter`), e-mail-kapus letöltés (`download`).

* **Demó mód** (`PUBLIC_FORM_ENDPOINT` üres): semmi nem hagyja el a böngészőt; a köszönőoldal mutatja a beküldött adatok összefoglalóját.
* **Éles mód:** minden űrlap JSON `POST`-ot küld a végpontra. Formspree esetén:
  1. Formspree fiók → új form → az URL (pl. `https://formspree.io/f/abcdwxyz`)
  2. `.env`: `PUBLIC_FORM_ENDPOINT=https://formspree.io/f/abcdwxyz`, majd `npm run build`
  3. A Formspree-ben érdemes engedélyezni a domaint és a reCAPTCHA-t.
* Küldött mezők: az űrlap mezői + `form_type`, `lang`, `page`, `_subject`; ajánlatkérésnél `items: [{id, name, url, qty}]`. Spam elleni honeypot: `_gotcha`.
* Saját backend is használható (bármely JSON-t fogadó végpont, 2xx válasz = siker).
* Hírlevél: a végleges szolgáltatónál (pl. Mailchimp/Brevo) **double opt-in** szükséges.

## 6. Funkciók röviden

* **Katalógus:** mega-menü vizsgálati módszer szerint; szűrők: módszer/kategória, márka, alkalmazási terület + szöveges keresés. A szűrők **URL-paraméterekben** vannak (linkelhetők), pl. `/hu/termekek/?brand=fischer&industry=electronics`. Paraméterek: `method`, `brand`, `industry` (vesszővel több érték), `q`.
* **Kereső:** fejléc-autocomplete + keresőoldal (`/ro/cautare/?q=…`), ékezet-független, nyelveken átívelő (Fuse.js, lusta betöltés).
* **Ajánlatlista:** `localStorage` (`gc:quote`, try/catch védelemmel), mennyiség, űrlap, köszönőoldal összefoglalóval.
* **Összehasonlítás:** 2–3 termék egymás mellett (`gc:compare`), megosztható link `?ids=a,b,c`.
* **Süti-panel:** szükséges / statisztika / külső média. Analitikát a `consent:change` eseményre (vagy `window.gcConsent`) kell kötni. A térkép (Google Maps) csak kattintásra vagy „külső média” hozzájárulás után töltődik.
* **SEO:** egyedi title/description, oldalanként egy H1, Schema.org (Organization, LocalBusiness, Product, BreadcrumbList, Article), `sitemap.xml` hreflang-gal, kenyérmorzsa.
* **Akadálymentesség:** billentyűzettel kezelhető menü/slider/galéria, látható fókusz, alt szövegek, kontraszt, `prefers-reduced-motion`.

## 7. Telepítés (deploy)

Bármely statikus tárhely: build parancs `npm run build`, kimeneti mappa `dist`.
* **Netlify / Cloudflare Pages:** a `public/_redirects` a gyökérről nyelv szerint irányít, és **376 db 301-es átirányítást** tartalmaz a régi `grimascontrol.ro/*.html` címekről az új román URL-ekre (újragenerálás slug-változás után: `node tools/redirects.mjs`).
* **Vercel:** Framework preset „Astro”.
* A `dist/index.html` JS + meta refresh átirányítással is működik bármely szerveren.

### Almappába, meglévő domain alá (pl. `https://memocalenda.com/dev/`)

```bash
npm run build:subfolder
# más címre:  node tools/build-subfolder.mjs https://pelda.hu /demo
```
Eredmény: **`grimascontrol-dev.zip`** a projekt gyökerében. Ezt a tárhelyen (pl. cPanel → Fájlkezelő) a `dev` mappába kell feltölteni és **ott kicsomagolni**, úgy, hogy az `index.html` közvetlenül a `dev` mappában legyen. A mappa neve pontosan egyezzen a buildben megadottal (kisbetű, `dev`).
* Minden link, kép és a termékindex (`/dev/api/…`) az almappára mutat; a canonical / Open Graph / sitemap címek a megadott domainnel készülnek.
* A zip tartalmaz egy `.htaccess`-t (Apache: `ErrorDocument 404 /dev/404.html`); a Netlify-specifikus `_redirects` kimarad.
* Az admin felület (`/dev/admin/`) itt nem működik (helyben igen, lásd 4. pont).
* A `dist/` mappa ilyenkor az almappás buildet tartalmazza; gyökérre szánt buildhez futtasd újra az `npm run build`-et.

## 8. Mért eredmények (Lighthouse 12, mobil, gzip-es statikus szerver)

| Oldal | Performance | Accessibility | Best practices | SEO (demó / noindex nélkül) |
|---|---|---|---|---|
| Főoldal `/ro/` | 95–97 | 100 | 100 | 69 / **100** |
| Katalógus `/ro/produse/` | 99 | 100 | 100 | 69 / **100** |
| Termékoldal (EN) | 96–98 | 100 | 100 | 69 / **100** |
| Kapcsolat, képzések, cikk | 96–100 | 100 | 100 | 69 / **100** |

A demóban az SEO-pontszámot kizárólag a szándékos `noindex` csökkenti („Page is blocked from indexing”); `PUBLIC_NOINDEX=false` builddel 100.

## 9. Élesítés előtti teendők (go-live checklist)

- [ ] `PUBLIC_NOINDEX=false`, `public/robots.txt` cseréje (a fájlban lévő mintára), `SITE_URL` beállítása
- [ ] `PUBLIC_FORM_ENDPOINT` beállítása, tesztküldés minden űrlaptípussal; hírlevél-szolgáltató (double opt-in)
- [ ] Jogi szövegek (adatvédelem, ÁSZF, süti-szabályzat) véglegesítése – a mostani csak keret
- [ ] Analitika bekötése a süti-hozzájáruláshoz (ha lesz)
- [ ] A PDF-ek átköltöztetése a régi szerverről (most a `grimascontrol.ro/fisiere/…` címekre mutatnak)
- [ ] Minden `TODO` kitöltése (lásd a projekt átadási listáját); a „DEMO” jelvény eltávolítása (`src/components/Header.astro`)
- [ ] A 301-es átirányítások (`public/_redirects`) élesítése a végleges tárhelyen (nem Netlify/Cloudflare esetén a szerver saját formátumára alakítva)

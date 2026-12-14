# -*- coding: utf-8 -*-
"""One-off importer: parsed.json (crawl of grimascontrol.ro) -> project data/*.json + image download list."""
import sys, os, re, json, html as H, unicodedata, collections, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from i18n_maps import *

PARSED, PROJECT = sys.argv[1], sys.argv[2]
p = json.load(open(PARSED, encoding="utf-8"))
BASE = "https://www.grimascontrol.ro"
DATA = os.path.join(PROJECT, "data")
os.makedirs(DATA, exist_ok=True)
LANGS = ("ro", "hu", "en")
TODO = "TODO"

# ---------------------------------------------------------------- helpers
CEDILLA = str.maketrans({"ş": "ș", "Ş": "Ș", "ţ": "ț", "Ţ": "Ț"})

def slugify(s):
    s = s.replace("®", "").replace("µ", "u").replace("μ", "u").replace("&", " and ").replace("+", " plus ")
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return re.sub(r"-+", "-", s)

def case_like(src, dst):
    if src.isupper() and len(src) > 1: return dst.upper()
    if src[:1].isupper(): return dst[:1].upper() + dst[1:]
    return dst

def fix_words(text, table):
    def rep(m):
        w = m.group(0); t = table.get(w.lower())
        return case_like(w, t) if t else w
    return re.sub(r"[A-Za-zăâîșțĂÂÎȘȚ]+", rep, text)

def fix_ro_name(h1):
    h1 = re.sub(r"\s+", " ", h1.translate(CEDILLA)).strip()
    if h1 in RO_NAME_OVERRIDES: return RO_NAME_OVERRIDES[h1].replace("Mașina ", "Mașină ")
    s = fix_words(h1, RO_WORDS)
    s = re.sub(r"\s+-\s+", " – ", s)
    s = re.sub(r"^Mașina ", "Mașină ", s)
    s = re.sub(r"\bJutec\b", "JUTEC", s); s = re.sub(r"\bSeria\b", "seria", s); s = re.sub(r"\bModel\b", "model", s)
    return s.strip()

DESC_WORDS = {
 "si": "și", "masurare": "măsurare", "masurarea": "măsurarea", "masurari": "măsurări", "masuratori": "măsurători",
 "masurat": "măsurat", "masurate": "măsurate", "masura": "măsura", "functie": "funcție", "functia": "funcția", "functii": "funcții",
 "functiile": "funcțiile", "aplicatii": "aplicații", "aplicatiile": "aplicațiile", "aplicatie": "aplicație", "inspectie": "inspecție",
 "inspectia": "inspecția", "inspectii": "inspecții", "solutii": "soluții", "solutie": "soluție", "rezolutie": "rezoluție",
 "rezolutia": "rezoluția", "masini": "mașini", "masina": "mașina", "tevi": "țevi", "teava": "țeavă", "otel": "oțel",
 "otelului": "oțelului", "oteluri": "oțeluri", "otelurilor": "oțelurilor", "fara": "fără", "intre": "între", "insa": "însă",
 "inainte": "înainte", "impreuna": "împreună", "dupa": "după", "catre": "către", "cand": "când", "atat": "atât", "pana": "până",
 "usor": "ușor", "usoara": "ușoară", "siguranta": "siguranța", "calitatii": "calității", "afisaj": "afișaj", "afisare": "afișare",
 "afisate": "afișate", "afiseaza": "afișează", "inregistrare": "înregistrare", "intretinere": "întreținere", "intretinerea": "întreținerea",
 "inalta": "înaltă", "inaltime": "înălțime", "adancime": "adâncime", "adancimea": "adâncimea", "suprafata": "suprafața",
 "suprafete": "suprafețe", "suprafetei": "suprafeței", "suprafetelor": "suprafețelor", "conditii": "condiții", "conditiile": "condițiile",
 "frecventa": "frecvența", "distanta": "distanța", "garantie": "garanție", "garantia": "garanția", "optiune": "opțiune",
 "optional": "opțional", "optionala": "opțională", "optiuni": "opțiuni", "pozitionare": "poziționare", "pozitie": "poziție",
 "iesire": "ieșire", "iesiri": "ieșiri", "decat": "decât", "intr": "într", "precisa": "precisă", "rapida": "rapidă",
 "taiere": "tăiere", "taierii": "tăierii", "masa": "masa", "caracteristici": "caracteristici", "pretioase": "prețioase",
 "acoperiritor": "acoperitor", "pintr": "printr", "versatiledin": "versatile din", "aliajelor": "aliajelor",
 "fluorescentei": "fluorescenței", "spectrala": "spectrală", "detectie": "detecție", "prealabila": "prealabilă",
 "transformand": "transformând", "permitand": "permițând", "utilizeaza": "utilizează", "masuratorilor": "măsurătorilor",
 "capacitatii": "capacității", "importanta": "importantă", "sudurilor": "sudurilor", "aerospatiala": "aerospațială",
 "reflectia": "reflecția", "capabila": "capabilă", "portiune": "porțiune", "inspectiilor": "inspecțiilor", "urmatoarelor": "următoarelor",
 "discontinuitatilor": "discontinuităților", "situate": "situate", "functionare": "funcționare", "functioneaza": "funcționează",
}

def clean_text(t):
    t = t.translate(CEDILLA).replace("\xa0", " ")
    return fix_words(t, DESC_WORDS)

from html.parser import HTMLParser
ALLOWED = {"p", "br", "ul", "ol", "li", "strong", "b", "em", "i", "table", "thead", "tbody", "tr", "td", "th", "h3", "h4", "sup", "sub"}
MAPTAG = {"h1": "h3", "h2": "h3", "h5": "h4", "h6": "h4", "div": "p", "b": "strong", "i": "em"}

class San(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True); self.out = []; self.stack = []; self.skip = 0
    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "iframe", "noscript", "object", "form"): self.skip += 1; return
        t = MAPTAG.get(tag, tag)
        if t == "p" and "p" in self.stack: return
        if t == "br": self.out.append("<br>"); return
        if t in ALLOWED:
            self.out.append(f"<{t}>"); self.stack.append(t)
    def handle_endtag(self, tag):
        if tag in ("script", "style", "iframe", "noscript", "object", "form"): self.skip = max(0, self.skip - 1); return
        t = MAPTAG.get(tag, tag)
        if t in ALLOWED and t in self.stack:
            while self.stack:
                x = self.stack.pop(); self.out.append(f"</{x}>")
                if x == t: break
    def handle_data(self, d):
        if not self.skip: self.out.append(H.escape(clean_text(d), quote=False))

def clean_html(s):
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    z = San(); z.feed(s); z.close()
    while z.stack: z.out.append(f"</{z.stack.pop()}>")
    out = "".join(z.out)
    out = re.sub(r"[ \t\r\n]+", " ", out)
    for _ in range(3):
        out = re.sub(r"<(p|li|strong|em|h3|h4)>\s*(<br>\s*)*</\1>", "", out)
        out = re.sub(r"(<br>\s*){2,}", "<br>", out)
        out = re.sub(r"<p>\s*<br>\s*", "<p>", out); out = re.sub(r"\s*<br>\s*</p>", "</p>", out)
    out = re.sub(r"\s*(</?(?:p|ul|ol|li|table|tr|h3|h4)>)\s*", r"\1", out)
    # wrap stray top-level text
    if out and not out.startswith("<"): out = "<p>" + out
    return out.strip()

def plain(s):
    return re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", " ", s))).strip()

def first_sentences(text, limit=210):
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= limit: return text
    cut = text[:limit]
    m = list(re.finditer(r"[.!?](\s|$)", cut))
    if m and m[-1].end() > 80: return cut[:m[-1].end()].strip()
    return cut.rsplit(" ", 1)[0].rstrip(",;:–-") + "…"

def abs_url(path): return BASE + urllib.parse.quote(path, safe="/%-._~®()+,")

# ---------------------------------------------------------------- categories
url2id = {u: v[0] for u, v in CATS.items()}
orig_parent = {}
for k, v in p["categories"].items():
    if v["crumbs"]: orig_parent[k] = v["crumbs"][-1][0]
for k, v in p["products"].items():
    cr = v["crumbs"]
    for i in range(1, len(cr)): orig_parent.setdefault(cr[i][0], cr[i - 1][0])

categories = []
cat_by_id = {}
for url, (cid, ro, hu, en, iro, ihu, ien) in CATS.items():
    parent = PARENT_OVERRIDE.get(cid)
    if not parent and cid not in GROUPS:
        pu = orig_parent.get(url)
        parent = url2id.get(pu)
        if cid in ("rt-accessories", "rt-generators"): parent = "rt"
    descr_ro = iro
    if not descr_ro and url in p["categories"]:
        d = plain(clean_html(p["categories"][url]["descr"]))
        child_names = " ".join(c[1] for c in p["categories"][url]["links"])
        if len(d) > 120 and not d.startswith("Nu exista") : descr_ro = first_sentences(d, 420)
    c = {"id": cid, "parent": parent, "name": {"ro": ro, "hu": hu, "en": en},
         "slug": {l: slugify(n) for l, n in zip(LANGS, (ro, hu, en))},
         "intro": {"ro": descr_ro or "", "hu": ihu or (TODO if descr_ro else ""), "en": ien or (TODO if descr_ro else "")},
         "image": None, "source": abs_url(url) if not url.startswith("/generatoare") and url != "/.html" else None}
    categories.append(c); cat_by_id[cid] = c
for c in categories:
    if c["parent"] and c["parent"] not in cat_by_id: print("!! missing parent", c["id"], c["parent"])
    if not c["parent"] and c["id"] not in GROUPS: print("!! orphan", c["id"])

# ---------------------------------------------------------------- industries
industries = [{"id": iid, "name": {"ro": ro, "hu": hu, "en": en}, "slug": {l: slugify(n) for l, n in zip(LANGS, (ro, hu, en))}, "source": abs_url(u)} for u, iid, ro, hu, en in INDUSTRIES]
prod_ind = collections.defaultdict(list)
for u, iid, *_ in INDUSTRIES:
    for pr in p["industries"].get(u, {}).get("products", []): prod_ind[pr].append(iid)

# ---------------------------------------------------------------- brands
prod_brand = {}
for k, v in p["brandfilters"].items():
    m = re.search(r"_\d+-brand-(.+)\.html", k)
    for bid, (bname, country, fslugs, kws) in BRANDS.items():
        if any(m.group(1).startswith(f) for f in fslugs):
            for pr in v["products"]: prod_brand.setdefault(pr, bid)

ABOUT_COUNTRY = {"sonatest", "dakota", "fischer", "fujifilm", "hirox", "ash", "kowotest", "wohler", "yxlon", "colenta", "kb", "ernst", "hegewald-peschke", "pfinder", "testo", "jutec"}

# ---------------------------------------------------------------- products
downloads, services, products, images_todo = [], [], [], []
unmatched = []
used_slugs = {l: set() for l in LANGS}

def tr_name(ro):
    if ro in NAME_OVERRIDES: return NAME_OVERRIDES[ro]
    for rx, hu, en in NAME_RULES:
        m = re.match(rx, ro, re.I)
        if m:
            mm = m.group("m").strip(" -–:")
            def mtr(lang):
                x = mm
                x = re.sub(r"\bSeria (\S+)", (r"\1 sorozat" if lang == "hu" else r"\1 Series"), x)
                x = re.sub(r"\bseria (\S+)", (r"\1 sorozat" if lang == "hu" else r"\1 Series"), x)
                x = re.sub(r"\b[Mm]odel (\S+)", (r"\1 modell" if lang == "hu" else r"Model \1"), x)
                x = re.sub(r"\b(și|si)\b", ("és" if lang == "hu" else "and"), x)
                x = re.sub(r"\bsau\b", ("vagy" if lang == "hu" else "or"), x)
                x = re.sub(r"\bla\b", "–", x)
                return x
            return hu.format(m=mtr("hu")), en.format(m=mtr("en"))
    unmatched.append(ro)
    return TODO + ": " + ro, TODO + ": " + ro

def uniq(lang, s):
    base, i = s, 2
    while s in used_slugs[lang]: s = f"{base}-{i}"; i += 1
    used_slugs[lang].add(s); return s

def leaf_cat(v):
    if not v["crumbs"]: return None
    u, n = v["crumbs"][-1]
    if u == "/.html": return "rt-generators" if n.startswith("Generatoare") else "rt-accessories"
    return url2id.get(u, "?" + u)

def img_name(prefix, i, src):
    ext = os.path.splitext(urllib.parse.urlparse(src).path)[1].lower() or ".jpg"
    if ext == ".jpeg": ext = ".jpg"
    return f"{prefix}-{i}{ext}"

pid_of = {}
for url, v in p["products"].items():
    base_id = slugify(os.path.splitext(url.strip("/"))[0]) or "item"
    # URLs like "...t-gage.html" and "...t-gage-.html" (T-Gage+) slugify identically -> keep ids unique
    if base_id in pid_of.values():
        base_id += "-plus" if url.rstrip("/").endswith("-.html") else "-2"
    pid_of[url] = base_id

for url, v in sorted(p["products"].items()):
    leaf = v["crumbs"][-1][0] if v["crumbs"] else ""
    ro = fix_ro_name(v["h1"] or v["title"])
    pid = pid_of[url]
    desc = clean_html(v["html"])
    pdfs = [{"title": plain(t).translate(CEDILLA), "url": abs_url(h)} for h, t in v["pdfs"]]
    imgs = []
    for i, src in enumerate(v["images"][:4], 1):
        fn = img_name(pid, i, src)
        images_todo.append((abs_url(urllib.parse.unquote(src)), f"src/assets/products/{fn}"))
        imgs.append(f"products/{fn}")
    if leaf == "/cataloage.html" or ro.lower().startswith("catalog"):
        downloads.append({"id": pid, "title": {"ro": ro, "hu": TODO, "en": TODO}, "image": imgs[0] if imgs else None,
                          "files": pdfs, "description": {"ro": first_sentences(plain(desc), 240), "hu": TODO, "en": TODO},
                          "brand": prod_brand.get(url), "source": abs_url(url)})
        continue
    if leaf == "/servicii-oferite.html":
        services.append({"id": pid, "name": ro, "html": desc, "images": imgs, "source": abs_url(url)})
        continue
    cid = leaf_cat(v)
    if not cid or cid.startswith("?") or cid not in cat_by_id:
        print("!! no category", url, cid); continue
    hu, en = tr_name(ro)
    brand = prod_brand.get(url)
    low = " " + ro.lower() + " "
    if not brand:
        for bid, (bname, country, fslugs, kws) in BRANDS.items():
            if any(k in low for k in kws): brand = bid; break
    if not brand: brand = BRAND_BY_CATEGORY.get(cid)
    F = FEATURED.get(url)
    short_ro = F["short"]["ro"] if F else first_sentences(plain(desc))
    specs = []
    if F:
        for lab, val in F["specs"]:
            specs.append({"label": dict(zip(LANGS, lab)), "value": dict(zip(LANGS, val)) if isinstance(val, tuple) else val})
    prod = {
        "id": pid,
        "name": {"ro": ro, "hu": hu, "en": en},
        "slug": {"ro": uniq("ro", slugify(ro)), "hu": uniq("hu", slugify(hu.replace(TODO + ": ", ""))), "en": uniq("en", slugify(en.replace(TODO + ": ", "")))},
        "category": cid,
        "brand": brand,
        "industries": prod_ind.get(url, []),
        "images": imgs,
        "short": {"ro": short_ro, "hu": F["short"]["hu"] if F else TODO, "en": F["short"]["en"] if F else TODO},
        "description": {"ro": desc, "hu": TODO, "en": TODO},
        "features": F["features"] if F else None,
        "applications": F["applications"] if F else None,
        "specs": specs,
        "datasheets": pdfs,
        "related": [],
        "featured": bool(F),
        "source": abs_url(url),
        "_similar": v["similar"],
    }
    products.append(prod)

valid = {x["id"] for x in products}
for prod in products:
    prod["related"] = [pid_of[s] for s in prod.pop("_similar") if s in pid_of and pid_of[s] in valid and pid_of[s] != prod["id"]][:4]

# category images: first product image in subtree; groups get the original homepage tiles
kids = collections.defaultdict(list)
for c in categories:
    if c["parent"]: kids[c["parent"]].append(c["id"])
def subtree(cid):
    out = [cid]
    for k in kids[cid]: out += subtree(k)
    return out
featured_first = sorted(products, key=lambda x: (not x["featured"], x["id"]))
for c in categories:
    st = set(subtree(c["id"]))
    for prod in featured_first:
        if prod["category"] in st and prod["images"]:
            c["image"] = prod["images"][0]; break
GROUP_IMG = {"ndt": "/poze/control-nedistructiv1765968934.jpg", "dt": "/poze/control-distructiv1765969265.jpg",
             "metrology": "/poze/tehnica-de-masura1766056189.jpg", "pipe-bending": "/poze/masini-de-indoit-tevi1765969326.jpg"}
for gid, src in GROUP_IMG.items():
    images_todo.append((BASE + src, f"src/assets/categories/{gid}.jpg"))
    cat_by_id[gid]["image"] = f"categories/{gid}.jpg"

# drop empty leaf categories without products and without intro
counts = collections.Counter(x["category"] for x in products)
def total(cid): return sum(counts[s] for s in subtree(cid))
for c in categories: c["productCount"] = total(c["id"])

# brands
used_brands = collections.Counter(x["brand"] for x in products if x["brand"])
brands = []
for bid, (bname, country, fslugs, kws) in BRANDS.items():
    brands.append({"id": bid, "name": bname, "country": dict(zip(LANGS, country)) if bid in ABOUT_COUNTRY else None,
                   "logo": None, "productCount": used_brands.get(bid, 0)})

# order: hero
hero = [pid_of[u] for u in HERO if u in pid_of]

json.dump(categories, open(os.path.join(DATA, "categories.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
# one file per product (data/products/<id>.json) – this is what the Decap CMS edits
PDIR = os.path.join(DATA, "products")
os.makedirs(PDIR, exist_ok=True)
for f in os.listdir(PDIR):
    if f.endswith(".json"): os.remove(os.path.join(PDIR, f))
for i, x in enumerate(products):
    rec = {"id": x["id"], "order": (i + 1) * 10, "featured": x["featured"], **x}
    rec["specs"] = [{"label": sp["label"], "value": sp["value"] if isinstance(sp["value"], dict) else {"ro": sp["value"]}} for sp in x["specs"]]
    json.dump(rec, open(os.path.join(PDIR, x["id"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
json.dump(industries, open(os.path.join(DATA, "industries.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump(brands, open(os.path.join(DATA, "brands.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"downloads": downloads, "services": services, "hero": hero, "images": images_todo, "unmatched": unmatched},
          open(os.path.join(os.path.dirname(PARSED), "build_extra.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("categories", len(categories), "products", len(products), "downloads", len(downloads), "services", len(services), "images", len(images_todo))
print("featured", sum(x["featured"] for x in products), "of", len(FEATURED), "| hero", hero)
print("branded", sum(1 for x in products if x["brand"]), "| with industries", sum(1 for x in products if x["industries"]))
print("UNMATCHED names:", len(unmatched)); [print("  ", u) for u in unmatched]
print("empty cats:", [c["id"] for c in categories if c["productCount"] == 0])

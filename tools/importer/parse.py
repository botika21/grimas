import sys, json, re, html as H, urllib.parse
D = sys.argv[1]
OUT = sys.argv[2]
idx = json.load(open(D + "/_index2.json", encoding="utf-8"))
BASE = "https://www.grimascontrol.ro"

def rel(u):
    u = urllib.parse.urljoin(BASE + "/", H.unescape(u))
    p = urllib.parse.urlparse(u)
    return urllib.parse.unquote(p.path)

def main_html(s):
    a = s.find('<div class="pageback">'); b = s.find('<div id="footer">')
    return s[a:b] if a >= 0 else s

def txt(s):
    s = re.sub(r"<[^>]+>", " ", s); s = H.unescape(s)
    return re.sub(r"\s+", " ", s).strip()

def crumbs(m):
    bc = re.search(r'<div id="whereamy" class="breadcrumb">(.*?)<h2', m, re.S)
    if not bc: return []
    return [(rel(h), txt(t)) for h, t in re.findall(r'<a href="([^"]+)">(.*?)</a>', bc.group(1)) if rel(h) != "/"]

def title_meta(s):
    t = re.search(r"<title>(.*?)</title>", s, re.S)
    d = re.search(r'<meta name="description" content="([^"]*)"', s)
    return (txt(t.group(1)) if t else ""), (H.unescape(d.group(1)) if d else "")

def prod_links(m):
    out = []
    for h, n in re.findall(r'<a href="([^"]+)" class="productname">(.*?)</a>', m, re.S):
        out.append((rel(h), txt(n)))
    return out

pages = {"products": {}, "categories": {}, "industries": {}, "brandfilters": {}, "other": {}}
for u, fn in idx.items():
    s = open(D + "/" + fn, encoding="utf-8").read()
    path = urllib.parse.unquote(urllib.parse.urlparse(u).path)
    m = main_html(s)
    title, mdesc = title_meta(s)
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", m, re.S)
    h1 = txt(h1.group(1)) if h1 else ""
    if 'id="specificatii"' in m or "imagine_produs2" in m:
        imgs = re.findall(r'<li data-src="([^"]+)"', m)
        if not imgs:
            imgs = [re.sub(r"^/thumb\.php\?s=\d+&(amp;)?f=", "/poze/", x) for x in re.findall(r'<img src="(/thumb\.php\?s=800[^"]+)"', m)]
            if not imgs:
                imgs = [re.sub(r"/poze/thumb/\d+-", "/poze/", x) for x in re.findall(r'class="imagine_produs2"><img src="([^"]+)"', m)]
        spec = re.search(r'<div role="tabpanel" class="tab-pane active" id="specificatii">(.*?)</div>\s*<div role="tabpanel" class="tab-pane" id="pdfs">', m, re.S)
        if not spec:
            spec = re.search(r'id="specificatii">(.*?)</div>\s*<div role="tabpanel"', m, re.S)
        pdfs = [(h, txt(t)) for h, t in re.findall(r'<a href="(/fisiere/[^"]+)" class="pdf">(.*?)</a>', m)]
        tabs = [txt(t) for t in re.findall(r'role="tab" data-toggle="tab">(.*?)</a>', m)]
        sim = m.split("Produse asemănătoare")[1] if "Produse asemănătoare" in m else ""
        pages["products"][path] = dict(url=path, title=title, mdesc=mdesc, h1=h1, crumbs=crumbs(m), images=imgs,
            html=spec.group(1).strip() if spec else "", pdfs=pdfs, tabs=tabs, similar=[p for p, _ in prod_links(sim)])
    elif path.startswith("/domeniu-"):
        pages["industries"][path] = dict(url=path, h1=h1, title=title, products=[p for p, _ in prod_links(m)])
    elif re.search(r"_\d+-brand-", path):
        bc = crumbs(m)
        pages["brandfilters"][path] = dict(url=path, h1=h1, title=title, products=[p for p, _ in prod_links(m)])
    elif 'id="right"' in m or 'cat_descr' in m:
        descr = re.search(r'<div class="cat_descr">(.*?)</div>\s*(?:</div>|<div style="display:none">)', m, re.S)
        subcats = []
        for blk in re.findall(r'<div class="(?:cat_block|subcat_block|catb)[^"]*">(.*?)</div>\s*</div>', m, re.S):
            pass
        brands = re.findall(r'data-link="([^"]+_\d+-brand-[^"]+)">([^<]+)</span>', m)
        inds = re.findall(r'data-link="([^"]+_\d+-domeniu-[^"]+)">([^<]+)</span>', m)
        links = [(rel(h), txt(t)) for h, t in re.findall(r'<a href="([^"]+)"[^>]*>(.*?)</a>', m, re.S)]
        imgs = re.findall(r'<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"', m)
        pages["categories"][path] = dict(url=path, title=title, mdesc=mdesc, h1=h1, crumbs=crumbs(m),
            descr=descr.group(1).strip() if descr else "", brands=[(rel(h), txt(t)) for h, t in brands],
            industries=[(rel(h), txt(t)) for h, t in inds], products=[p for p, _ in prod_links(m)],
            links=links, imgs=imgs)
    else:
        pages["other"][path] = dict(url=path, title=title, h1=h1, text=txt(m)[:3000])

json.dump(pages, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for k, v in pages.items():
    print(k, len(v))

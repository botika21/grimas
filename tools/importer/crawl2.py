import os, re, sys, time, json, hashlib, urllib.parse, urllib.request
from collections import deque

OUT = sys.argv[1]
BASE = "https://www.grimascontrol.ro"
SKIP = re.compile(r"(\.(jpg|jpeg|png|gif|pdf|css|js|ico|zip|svg|webp)$)|cauta-produse|thumb\.php|/inc/|/design/|_\d+-domeniu-", re.I)
BRANDF = re.compile(r"_\d+-brand-", re.I)

idx = json.load(open(os.path.join(OUT, "_index.json"), encoding="utf-8"))

def norm(href, cur):
    if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
        return None
    u = urllib.parse.urljoin(cur, href)
    p = urllib.parse.urlparse(u)
    if p.netloc not in ("www.grimascontrol.ro", "grimascontrol.ro"):
        return None
    if SKIP.search(p.path):
        return None
    q = ("?" + p.query) if p.query else ""
    return BASE + urllib.parse.quote(urllib.parse.unquote(p.path), safe="/%-._~®()+,") + q

def fetch(u):
    req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (demo-crawler)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")

seen = set([BASE + "/"])
q = deque([BASE + "/"])
done = {}
fetched = 0
while q and len(done) < 2500:
    u = q.popleft()
    name = idx.get(u)
    html = None
    if name and os.path.exists(os.path.join(OUT, name)):
        html = open(os.path.join(OUT, name), encoding="utf-8").read()
    else:
        try:
            html = fetch(u)
            fetched += 1
            time.sleep(0.2)
        except Exception as e:
            print("ERR", u, e, flush=True)
            continue
        name = hashlib.md5(u.encode()).hexdigest()[:12] + ".html"
        open(os.path.join(OUT, name), "w", encoding="utf-8").write(html)
    done[u] = name
    if BRANDF.search(u):
        continue  # brand filter pages: keep for mapping, don't expand
    for h in re.findall(r'(?:href|data-link)="([^"]*)"', html):
        n = norm(h, u)
        if n and n not in seen:
            seen.add(n)
            q.append(n)
    if fetched and fetched % 25 == 0:
        print(len(done), len(q), fetched, u, flush=True)

json.dump(done, open(os.path.join(OUT, "_index2.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("DONE", len(done), "fetched", fetched)

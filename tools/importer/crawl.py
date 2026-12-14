import os, re, sys, time, json, hashlib, urllib.parse, urllib.request
from collections import deque

OUT = sys.argv[1]
BASE = "https://www.grimascontrol.ro"
os.makedirs(OUT, exist_ok=True)
SKIP = re.compile(r"(\.(jpg|jpeg|png|gif|pdf|css|js|ico|zip|svg|webp)$)|cauta-produse|thumb\.php|/inc/|/design/", re.I)

def norm(href, cur):
    if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
        return None
    u = urllib.parse.urljoin(cur, href)
    p = urllib.parse.urlparse(u)
    if p.netloc not in ("www.grimascontrol.ro", "grimascontrol.ro"):
        return None
    path = p.path
    if SKIP.search(path):
        return None
    q = ("?" + p.query) if p.query else ""
    return BASE + urllib.parse.quote(urllib.parse.unquote(path), safe="/%-._~®()+,") + q

def fetch(u):
    req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (demo-crawler)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")

seen, idx = set(), {}
q = deque([BASE + "/"])
seen.add(BASE + "/")
while q and len(idx) < 600:
    u = q.popleft()
    try:
        html = fetch(u)
    except Exception as e:
        print("ERR", u, e, flush=True)
        continue
    name = hashlib.md5(u.encode()).hexdigest()[:12] + ".html"
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        f.write(html)
    idx[u] = name
    links = re.findall(r'(?:href|data-link)="([^"]*)"', html)
    for h in links:
        n = norm(h, u)
        if n and n not in seen:
            seen.add(n)
            q.append(n)
    print(len(idx), len(q), u, flush=True)
    time.sleep(0.25)

with open(os.path.join(OUT, "_index.json"), "w", encoding="utf-8") as f:
    json.dump(idx, f, ensure_ascii=False, indent=1)
print("DONE", len(idx))

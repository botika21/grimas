import json, os, sys, time, urllib.request
extra = json.load(open(sys.argv[1], encoding="utf-8"))
root = sys.argv[2]
items = extra["images"] + [
    ("https://www.grimascontrol.ro/design/img/logo2.png", "src/assets/brand/logo-grimas.png"),
    ("https://www.grimascontrol.ro/design/img/LogoISO9001+ISO14001(002).jpg", "src/assets/brand/iso-9001-14001.jpg"),
    ("https://www.grimascontrol.ro/poze/news-1701082394.jpg", "src/assets/site/contact.jpg"),
    ("https://www.grimascontrol.ro/favicon.ico", "public/favicon.ico"),
]
for s in extra["services"]:
    for i, im in enumerate(s["images"][:1]):
        pass
ok = fail = 0
for url, dest in items:
    path = os.path.join(root, dest)
    if os.path.exists(path) and os.path.getsize(path) > 0:
        ok += 1; continue
    os.makedirs(os.path.dirname(path), exist_ok=True)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (demo-importer)"})
        with urllib.request.urlopen(req, timeout=40) as r:
            data = r.read()
        if len(data) < 200 or data[:15].lower().startswith(b"<!doctype") or data[:5].lower() == b"<html":
            raise ValueError("not an image")
        open(path, "wb").write(data); ok += 1
    except Exception as e:
        fail += 1; print("FAIL", url, e, flush=True)
    time.sleep(0.08)
print("DONE ok", ok, "fail", fail)

import sys, json, re, html as H
from html.parser import HTMLParser

pages_dir = sys.argv[1]
idx = json.load(open(pages_dir + "/_index.json", encoding="utf-8"))

def main_html(s):
    a = s.find('<div class="pageback">')
    b = s.find('<div id="footer">')
    s = s[a:b] if a >= 0 else s
    s = re.sub(r"<script.*?</script>", "", s, flags=re.S)
    s = re.sub(r"<form.*?</form>", "[FORM]", s, flags=re.S)
    return s

def to_text(s):
    s = re.sub(r"<img[^>]*src=\"([^\"]+)\"[^>]*>", r" [IMG \1] ", s)
    s = re.sub(r"<a[^>]*href=\"([^\"]+)\"[^>]*>", r" [A \1] ", s)
    s = re.sub(r"<(br|/p|/li|/h\d|/div|/tr)[^>]*>", "\n", s)
    s = re.sub(r"<li[^>]*>", "- ", s)
    s = re.sub(r"<[^>]+>", " ", s)
    s = H.unescape(s)
    s = re.sub(r"[ \t\xa0]+", " ", s)
    s = re.sub(r"\n\s*\n+", "\n", s)
    return s.strip()

for path in sys.argv[2:]:
    u = "https://www.grimascontrol.ro" + path
    n = idx.get(u)
    print("=" * 10, path, n)
    if n:
        print(to_text(main_html(open(pages_dir + "/" + n, encoding="utf-8").read())))

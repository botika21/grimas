"""
Conservative Romanian diacritics fixer for text imported from grimascontrol.ro.

Only touches Romanian ("ro") fields and only text outside HTML tags. Three tiers:
 1. INTERNAL: words whose diacritics inside the word are certain (îndoire, mașinii, țevilor…).
    The final letter is kept as written, because "-a" vs "-ă" can be a legitimate
    definite/indefinite difference (analiza / analiză).
 2. FINAL: adjectives/participles that follow a noun, where "-a" is clearly a missing "-ă".
 3. CONTEXT: "in" -> "în" (skipped next to English words), "va rugam" -> "vă rugăm",
    "sa" + verb -> "să" + verb.
Ambiguous words (sau, ca, mari, sine, multi, analiza, sonda, camera…) are left alone –
those need a native-speaker review (listed as TODO in the hand-over notes).

Usage: python tools/importer/fix_ro.py <project-root> [--dry]
"""
import json, os, re, sys, collections

ROOT = next((a for a in sys.argv[1:] if not a.startswith("--")), ".")
DRY = "--dry" in sys.argv

INTERNAL = """
aplicatie aplicație|aplicatii aplicații|aplicatiilor aplicațiilor|pozitionarea poziționarea|pozitiile pozițiile|directie direcție
urmarire urmărire|protectia protecția|cerinte cerințe|varf vârf|numar număr|setari setări|sectiune secțiune|doua două
portii porții|necesitatile necesitățile|vibratii vibrații|obisnuit obișnuit|peretilor pereților|masuratorile măsurătorile
masuratori măsurători|masurare măsurare|masurarea măsurarea|masurat măsurat|masurata măsurat|masoara măsoară|afisa afișa
aveti aveți|contine conține|urmatoarele următoarele|imbunatati îmbunătăți|caldura căldur|bolturi bolțuri|realizeaza realizează
incredere încredere|stationar staționar|stationara staționar|configuratii configurații|usurinta ușurinț|receptie recepție
tevilor țevilor|tevii țevii|teava țeav|tevi țevi|legatura legătur|imperfectiunilor imperfecțiunilor|examinari examinări
operatii operații|operatiuni operațiuni|distantei distanței|stralucitoare strălucitoare|forte forțe|faciliteaza facilitează
obtinerea obținerea|incalzire încălzire|inchidere închidere|cantitatii cantității|pregatire pregătire|pregatite pregătite
inglobare înglobare|slefuire șlefuire|acuratete acuratețe|producator producător|miscare mișcare|optionale opționale
afisarea afișarea|afisajul afișajul|afisaj afișaj|curenti curenți|constructie construcție|constructii construcții
calculeaza calculează|inaltimea înălțimea|inaltime înălțime|latime lățime|rosu roșu|toleranta toleranț|incarcare încărcare
indoit îndoit|indoiri îndoiri|indoirii îndoirii|indoirea îndoirea|indoire îndoire|actionare acționare|actionarea acționarea
subtire subțire|subtiri subțiri|rotatie rotație|masinile mașinile|masinii mașinii|masina mașin|masini mașini|duritatii durității
testari testări|apasare apăsare|toata toat|spatii spații|spatiu spațiu|esantionului eșantionului|esantion eșantion
inchisa închis|detasabil detașabil|granulatie granulație|instalatie instalație|instalatii instalații|uscator uscător
spatar spătar|scazute scăzute|continut conținut|mentine menține|greutatii greutății|racire răcire|taiat tăiat|taierea tăierea
taiere tăiere|franare frânare|patrate pătrate|cate câte|urmeaza urmează|marimea mărimea|reparatii reparații|inalt înalt
sublere șublere|subler șubler|trusa trus|functionare funcționare|functie funcție|functii funcții|solutie soluție|solutii soluții
informatii informații|puteti puteți|vizualizati vizualizați|brosura broșur|rugam rugăm|asigurand asigurând|fiti fiți
caracteristica caracteristic|viata viaț|buna bun|cabina cabin|menghina menghin|platbanda platband|lampa lamp|lupa lup
""".split("|")

FINAL = """posibila distructiva universala transversala minima maxima digitala simpla produsa controlata obscura echipata
computerizata disponibila ridicata superioara manuala robusta integrata verticala orizontala totala speciala luminoasa
separata progresiva motorizata programabila afectata utilizata clasica reglabila confortabila programata variabila
abraziva dubla chimica rigida electrohidraulica conceputa corecta potrivita magnetica hidraulica automata deplasabila
concentrata ambalata portabila prezinta exista necesita stationara inchisa""".split()

EN_WORDS = set("the and of with for to is are by on from steel content measurement thickness coating system series an at as".split())
SA_VERBS = set("fie se nu poata poată lucreze utilizeze vizualizati vizualizați ofere permita permită fiti fiți aveti aveți puteti puteți obtineti obțineți mearga meargă".split())
VA_NEXT = set("rugam rugăm oferim ofera oferă recomandam recomandăm stam stăm invitam invităm asteptam așteptăm putem informam informăm multumim mulțumim".split())

pairs = {}
for item in re.split(r"[|\n]", "|".join(INTERNAL)):
    item = item.strip()
    if item:
        a, b = item.split()
        pairs[a] = b
final_set = set(FINAL)
counts = collections.Counter()

def case_like(src, dst):
    if src.isupper() and len(src) > 1: return dst.upper()
    if src[0].isupper(): return dst[0].upper() + dst[1:]
    return dst

def fix_word(w, prev, nxt):
    lw = w.lower()
    if lw in pairs:
        stem = pairs[lw]
        # INTERNAL: keep the original ending beyond the certain stem
        out = stem + lw[len(stem):] if len(stem) < len(lw) else stem
        if lw in final_set and out.endswith("a"): out = out[:-1] + "ă"
        counts["internal"] += 1
        return case_like(w, out)
    if lw in final_set and lw.endswith("a"):
        counts["final"] += 1
        return case_like(w, lw[:-1] + "ă")
    if lw == "in":
        ctx = {prev.lower(), nxt.lower()}
        if not ctx & EN_WORDS:
            counts["în"] += 1
            return case_like(w, "în")
    if lw == "sa" and nxt.lower() in SA_VERBS:
        counts["să"] += 1
        return case_like(w, "să")
    if lw == "va" and nxt.lower() in VA_NEXT:
        counts["vă"] += 1
        return case_like(w, "vă")
    return w

WORD = re.compile(r"[A-Za-zăâîșțĂÂÎȘȚ]+")

def fix_text(t):
    words = list(WORD.finditer(t))
    if not words: return t
    out, last = [], 0
    for i, m in enumerate(words):
        prev = words[i - 1].group(0) if i else ""
        nxt = words[i + 1].group(0) if i + 1 < len(words) else ""
        hyphenated = (m.start() > 0 and t[m.start() - 1] == "-") or (m.end() < len(t) and t[m.end()] == "-")
        word = m.group(0) if hyphenated and m.group(0).lower() == "in" else fix_word(m.group(0), prev, nxt)  # plug-in, built-in
        out.append(t[last:m.start()]); out.append(word); last = m.end()
    out.append(t[last:])
    return "".join(out)

def fix_html(s):
    if not isinstance(s, str) or s.startswith("TODO"): return s
    parts = re.split(r"(<[^>]+>)", s)
    return "".join(p if p.startswith("<") else fix_text(p) for p in parts)

def walk_ro(obj):
    """Apply to every {"ro": ...} value (strings or lists of strings)."""
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k == "ro" and isinstance(v, str): obj[k] = fix_html(v)
            elif k == "ro" and isinstance(v, list): obj[k] = [fix_html(x) if isinstance(x, str) else x for x in v]
            else: walk_ro(v)
    elif isinstance(obj, list):
        for v in obj: walk_ro(v)

PRODUCT_FILES = sorted(os.path.join("products", f) for f in os.listdir(os.path.join(ROOT, "data", "products")) if f.endswith(".json"))
for name in PRODUCT_FILES + ["categories.json", "courses.json", "services.json", "downloads.json"]:
    path = os.path.join(ROOT, "data", name)
    data = json.load(open(path, encoding="utf-8"))
    # slugs are URLs – never touch them
    saved = []
    def strip_slugs(o):
        if isinstance(o, dict):
            if "slug" in o: saved.append((o, json.loads(json.dumps(o["slug"]))))
            for v in o.values(): strip_slugs(v)
        elif isinstance(o, list):
            for v in o: strip_slugs(v)
    strip_slugs(data)
    walk_ro(data)
    for o, s in saved: o["slug"] = s
    if not DRY:
        json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=2 if name.startswith("products") else 1)
print(dict(counts))

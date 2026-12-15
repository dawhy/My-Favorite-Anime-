#!/usr/bin/env python3
"""Build the Watch feed for Nihongo dojo.

Finds openly licensed Japanese videos with Japanese subtitles on Wikimedia
Commons (public API), cuts each into short clips, splits every subtitle line
into words (fugashi + UniDic) and attaches English definitions (JMdict via
jamdict) and an English line for every subtitle (the video's own English
subtitles, else FuguMT machine translation). Writes JSON chunks to japanese/data/feed/, which the app streams as
an endless vertical feed. Each clip keeps the video's author and license.

Run:  python scripts/build_feed.py            (MAX_NEW=40 videos per run)
Test: python scripts/build_feed.py --local some.ja.srt "title"
"""
import json, os, random, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
FEED = HERE.parent / "japanese" / "data" / "feed"
MAX_NEW = int(os.environ.get("MAX_NEW", "40"))
MAX_CLIPS_TOTAL = int(os.environ.get("MAX_CLIPS_TOTAL", "4000"))
# English for lines that have no English subtitle: an open Japanese->English model (FuguMT, CC BY-SA 4.0).
MT_MODEL = os.environ.get("MT_MODEL", "staka/fugumt-ja-en")
MT_BUDGET = int(os.environ.get("MT_BUDGET", "3000"))      # most lines to translate per run
CLIP_MIN, CLIP_MAX = 18, 55          # seconds per clip
CLIPS_PER_VIDEO = 6
API = "https://commons.wikimedia.org/w/api.php"
RAW = "https://commons.wikimedia.org/w/index.php"
# Wikimedia asks bots to identify themselves with a way to contact the operator.
# Set FEED_CONTACT (a URL or email) as a repository variable to follow that policy.
UA = "NihongoDojoFeed/1.1 (educational subtitle feed builder" + (f"; {os.environ['FEED_CONTACT']}" if os.environ.get("FEED_CONTACT") else "") + ") python-urllib"

POS = {"名詞": "noun", "動詞": "verb", "形容詞": "i-adjective", "形状詞": "na-adjective", "副詞": "adverb",
       "助詞": "particle", "助動詞": "auxiliary (ending)", "代名詞": "pronoun", "連体詞": "pre-noun",
       "接続詞": "conjunction", "感動詞": "interjection", "接頭辞": "prefix", "接尾辞": "suffix"}
JM_POS = {"名詞": ["noun"], "動詞": ["verb"], "形容詞": ["adjective (keiyoushi)"], "形状詞": ["adjectival nouns", "na-adjective"],
          "副詞": ["adverb"], "助詞": ["particle"], "助動詞": ["auxiliary", "copula", "suffix"], "代名詞": ["pronoun"],
          "連体詞": ["pre-noun"], "接続詞": ["conjunction"], "感動詞": ["interjection"], "接頭辞": ["prefix"], "接尾辞": ["suffix"]}
# Grammar words get teacher-style glosses instead of dictionary ones.
GRAMMAR = {
    ("は", "助詞"): "topic marker: 'as for ~'", ("が", "助詞"): "subject marker (or 'but' between clauses)",
    ("を", "助詞"): "object marker", ("に", "助詞"): "to / at / in (target, time, place of existence)",
    ("へ", "助詞"): "toward", ("で", "助詞"): "at (place of action) / by means of", ("の", "助詞"): "'s / of; also makes a noun ('the one that')",
    ("も", "助詞"): "also / too / even", ("と", "助詞"): "and / with / (quotation marker)", ("か", "助詞"): "question marker / or",
    ("ね", "助詞"): "sentence ending: 'right?', seeking agreement", ("よ", "助詞"): "sentence ending: 'I'm telling you', emphasis",
    ("な", "助詞"): "sentence ending: reflection / don't (after verb)", ("から", "助詞"): "from / because", ("まで", "助詞"): "until / up to",
    ("より", "助詞"): "than / from", ("や", "助詞"): "and (among others)", ("けど", "助詞"): "but / although", ("けれど", "助詞"): "but / although",
    ("て", "助詞"): "te-form link: 'and', 'and then'", ("ば", "助詞"): "conditional: 'if'", ("し", "助詞"): "listing reasons: 'and also'",
    ("って", "助詞"): "casual quote / topic: 'that ~', 'speaking of'", ("ので", "助詞"): "because / since", ("のに", "助詞"): "even though",
    ("だけ", "助詞"): "only / just", ("しか", "助詞"): "only (with a negative)", ("など", "助詞"): "and so on / such as", ("ぐらい", "助詞"): "about / around",
    ("くらい", "助詞"): "about / around", ("たり", "助詞"): "doing things like ~", ("ながら", "助詞"): "while ~ing", ("でも", "助詞"): "even / but",
    ("ます", "助動詞"): "polite verb ending", ("です", "助動詞"): "is / am / are (polite)", ("だ", "助動詞"): "is / am / are (plain)",
    ("た", "助動詞"): "past tense ending", ("ない", "助動詞"): "negative ending: 'not'", ("たい", "助動詞"): "want to ~",
    ("れる", "助動詞"): "passive / potential / respectful ending", ("られる", "助動詞"): "passive / potential / respectful ending",
    ("せる", "助動詞"): "causative: 'make / let someone ~'", ("させる", "助動詞"): "causative: 'make / let someone ~'",
    ("う", "助動詞"): "volitional: 'let's ~' / 'I'll ~'", ("よう", "助動詞"): "volitional / 'seems like'", ("ん", "助動詞"): "negative 'not' (casual) or explanatory の",
    ("ぬ", "助動詞"): "negative 'not' (old/literary)", ("らしい", "助動詞"): "seems / apparently", ("そう", "助動詞"): "looks like / I heard that",
    ("てる", "助動詞"): "~ing / state (casual ている)", ("お", "接頭辞"): "polite / honorific prefix", ("ご", "接頭辞"): "polite / honorific prefix",
    ("ん", "助詞"): "explanatory (casual の): 'it's that ~'", ("さん", "接尾辞"): "Mr. / Ms. (polite name suffix)", ("ちゃん", "接尾辞"): "affectionate name suffix", ("ちゃう", "助動詞"): "end up ~ing / completely (casual てしまう)",
}

def hira(s):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in (s or ""))

_tagger = _jam = None
_cache = {}

def tagger():
    global _tagger
    if _tagger is None:
        import fugashi
        _tagger = fugashi.Tagger()
    return _tagger

def jam():
    global _jam
    if _jam is None:
        from jamdict import Jamdict
        _jam = Jamdict()
    return _jam

def define(lemma, reading, pos1, alt=None):
    """English gloss for a word, choosing the JMdict entry that best fits its form, reading and part of speech."""
    key = (lemma, reading, pos1)
    if key in _cache:
        return _cache[key]
    g = GRAMMAR.get((lemma, pos1))
    if g:
        _cache[key] = g
        return g
    gloss = ""
    try:
        res = jam().lookup(alt or lemma)
        if not res.entries and alt: res = jam().lookup(lemma)
        want = JM_POS.get(pos1, [])
        best, score = None, -1
        for e in res.entries:
            kanji = [k.text for k in e.kanji_forms]
            kana = [k.text for k in e.kana_forms]
            s = 0
            if lemma in kanji or lemma in kana: s += 2
            if reading and reading in kana: s += 3
            poss = " ".join(p for sn in e.senses for p in sn.pos).lower()
            if any(w in poss for w in want): s += 2
            if alt and alt in kanji: s += 3
            if any(getattr(k, "pri", None) for k in list(e.kanji_forms) + list(e.kana_forms)): s += 2
            if s > score:
                best, score = e, s
        if best is not None:
            parts = []
            for sn in best.senses[:2]:
                gl = [str(x) for x in sn.gloss][:3]
                if gl: parts.append(", ".join(gl))
            gloss = "; ".join(parts)
    except Exception:
        gloss = ""
    gloss = gloss[:140]
    _cache[key] = gloss
    return gloss

def tokenize(text, dic):
    """Split a subtitle line into [surface, key] pairs; key indexes the clip's dictionary (or None)."""
    out = []
    for w in tagger()(text):
        f = w.feature
        pos1 = f.pos1 or ""
        if pos1 in ("補助記号", "空白", "記号") or not w.surface.strip():
            out.append([w.surface, None]); continue
        lemma = f.orthBase or f.lemma or w.surface
        if lemma and "-" in lemma: lemma = lemma.split("-")[0]
        reading = hira(f.kanaBase or f.kana or "")
        surf_read = hira(f.kana or "")
        alt = (f.lemma or "").split("-")[0]
        alt = alt if alt and alt != lemma and re.search(r"[\u3400-\u9fff]", alt) else None
        gloss = define(lemma, reading, pos1, alt)
        key = f"{lemma}|{reading}|{pos1}"
        if key not in dic:
            dic[key] = [lemma, reading, gloss, POS.get(pos1, pos1)]
        out.append([w.surface, key, surf_read])
    return out

def clean(text):
    text = re.sub(r"\[[^\]]*\]|［[^］]*］|\([^)]*\)|（[^）]*）", "", text)   # [音楽], (笑) …
    text = re.sub(r">>|&gt;&gt;", "", text)
    return re.sub(r"\s+", " ", text).strip()

JA = re.compile(r"[぀-ヿ㐀-鿿]")

def parse_srt(text):
    cues = []
    for block in re.split(r"\r?\n\s*\r?\n", text.strip()):
        m = re.search(r"(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)", block)
        if not m: continue
        g = [int(x) for x in m.groups()]
        a = g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000; b = g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000
        body = block[m.end():].strip()
        txt = clean(re.sub(r"<[^>]+>", "", body).replace("\n", " "))
        if txt: cues.append([a, b, txt])
    cues.sort(key=lambda c: c[0])
    return cues

def make_clips(cues):
    clips, cur = [], []
    for c in cues:
        if cur and (c[0] - cur[-1][1] > 4 or c[1] - cur[0][0] > CLIP_MAX):
            if cur[-1][1] - cur[0][0] >= CLIP_MIN: clips.append(cur)
            cur = []
        cur.append(c)
        if cur[-1][1] - cur[0][0] >= CLIP_MIN + 15 and re.search(r"[。？！?!]$|ね$|よ$|です$|ます$|た$", c[2]):
            clips.append(cur); cur = []
    if cur and cur[-1][1] - cur[0][0] >= CLIP_MIN: clips.append(cur)
    clips = [c for c in clips if len(c) >= 3 and sum(len(JA.findall(x[2])) for x in c) >= 25]
    if len(clips) > CLIPS_PER_VIDEO:       # spread picks across the video, skipping the intro when possible
        step = len(clips) / CLIPS_PER_VIDEO
        clips = [clips[min(len(clips) - 1, int(1 + i * step))] for i in range(CLIPS_PER_VIDEO)]
    return clips

def build_video(vid, title, channel, cues, en=None, extra=None):
    en = en or []
    out = []
    for clip in make_clips(cues):
        dic, lines = {}, []
        for a, b, t in clip:
            mid = (a + b) / 2
            eng = " ".join(x[2] for x in en if x[0] <= mid < x[1] or (a <= x[0] < b))
            lines.append({"a": round(a, 2), "b": round(b, 2), "t": t, "k": tokenize(t, dic), **({"en": clean(eng)[:200]} if eng else {})})
        s, e = max(0, int(clip[0][0]) - 0.5), int(clip[-1][1] + 1.5)
        out.append({"id": f"{vid}_{int(s)}", "title": title[:120], "ch": channel[:80], "s": s, "e": e,
                    "lines": lines, "d": dic, **(extra or {})})
    return out

def get(url, params=None, as_json=True, tries=5):
    if params: url += "?" + urllib.parse.urlencode(params)
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "identity"})
            with urllib.request.urlopen(req, timeout=40) as r:
                body = r.read().decode("utf-8", "replace")
            time.sleep(1.0)                       # one request a second: polite to the Wikimedia API
            return json.loads(body) if as_json else body
        except urllib.error.HTTPError as ex:
            if ex.code == 404: raise
            wait = min(90, int(ex.headers.get("Retry-After") or 0) or 10 * (i + 1))
            print(f"  HTTP {ex.code}, waiting {wait}s", file=sys.stderr)
            if i == tries - 1: raise
            time.sleep(wait)
        except Exception:
            if i == tries - 1: raise
            time.sleep(5 * (i + 1))

def api(**params):
    return get(API, {"format": "json", "formatversion": "2", **params})

def subtitle_pages(state):
    """All TimedText pages for Japanese subtitles (titles end in .ja.srt)."""
    titles = []
    for q in ('intitle:"ja.srt"', r'intitle:/\.ja\.srt/'):   # fast path: search subtitle page titles
        try:
            off = 0
            while off is not None and off < 5000:
                r = api(action="query", list="search", srnamespace=102, srsearch=q, srlimit=500, sroffset=off)
                titles += [x["title"] for x in r.get("query", {}).get("search", [])]
                off = r.get("continue", {}).get("sroffset")
        except Exception as ex:
            print("  search failed:", q, ex, file=sys.stderr)
        print(f"  search {q}: {len(titles)} titles so far")
        if any(t.endswith(".ja.srt") for t in titles): break
    if not titles:  # slow path: walk the namespace a slice per run, remembering where we stopped
        cont = state.get("apcontinue"); n = 0
        while n < 300:
            p = dict(action="query", list="allpages", apnamespace=102, aplimit=500)
            if cont: p["apcontinue"] = cont
            try: r = api(**p)
            except Exception as ex:
                print("  scan paused:", ex, file=sys.stderr); break
            n += 1
            titles += [x["title"] for x in r.get("query", {}).get("allpages", []) if x["title"].endswith(".ja.srt")]
            cont = r.get("continue", {}).get("apcontinue")
            if not cont: break
        state["apcontinue"] = cont
    return [t for t in dict.fromkeys(titles) if t.endswith(".ja.srt")]

JA_CAT = re.compile(r"japanese[- ]language|in japanese|日本語", re.I)
KANA = re.compile(r"[\u3041-\u3096\u30a1-\u30fa]")

def pick_srcs(vi, ts=None):
    """Playable sources for a file: finished transcodes only (MP4 first for iPhone, then WebM), then the original."""
    ok = {k for k, v in (ts or {}).items() if v.get("time_success") and not v.get("time_error")} if ts else None
    ders = [d for d in (vi.get("derivatives") or [])
            if ok is None or any((d.get("src") or "").endswith("." + k) for k in ok)]
    def pick(kind, sizes):
        for h in sizes:
            for d in ders:
                if kind in (d.get("type") or "") and int(d.get("height") or 0) == h: return d
        return None
    srcs = []
    for kind in ("mp4", "webm"):
        d = pick(kind, (480, 360, 720, 240))
        if d: srcs.append({"src": d["src"], "type": "video/mp4" if kind == "mp4" else "video/webm"})
    if vi.get("url") and all(s["src"] != vi["url"] for s in srcs):   # the original always exists: last resort
        srcs.append({"src": vi["url"], "type": vi.get("mime") or "video/webm"})
    return srcs

def video_info(file_title):
    r = api(action="query", titles=file_title, prop="videoinfo|categories|transcodestatus",
            viprop="url|mediatype|mime|extmetadata|derivatives", clshow="!hidden", cllimit=50)
    pages = r.get("query", {}).get("pages", [])
    if not pages or "videoinfo" not in pages[0]: return None
    pg = pages[0]; vi = pg["videoinfo"][0]
    if vi.get("mediatype") != "VIDEO": return None
    meta = vi.get("extmetadata", {})
    txt = lambda k: re.sub(r"<[^>]+>", "", (meta.get(k) or {}).get("value", "")).strip()
    cats = [c["title"] for c in pg.get("categories", [])]
    return {"srcs": pick_srcs(vi, pg.get("transcodestatus")), "page": vi.get("descriptionurl") or "", "cats": cats,
            "artist": txt("Artist")[:80], "license": txt("LicenseShortName")[:40],
            "desc": txt("ImageDescription")[:200]}

def refresh_sources():
    """Re-check the video links of every clip already in the feed against what Wikimedia has really transcoded."""
    idx_p = FEED / "index.json"
    if not idx_p.exists(): return 0
    chunks = [(FEED / c["f"]) for c in json.loads(idx_p.read_text())["chunks"]]
    data = {f: json.loads(f.read_text(encoding="utf-8")) for f in chunks if f.exists()}
    titles = sorted({"File:" + urllib.parse.unquote(c["page"].split("/wiki/File:", 1)[1]).replace("_", " ")
                     for part in data.values() for c in part if "/wiki/File:" in c.get("page", "")})
    fresh = {}
    for i in range(0, len(titles), 25):
        try:
            r = api(action="query", titles="|".join(titles[i:i + 25]), prop="videoinfo|transcodestatus",
                    viprop="url|mime|derivatives")
        except Exception as ex:
            print("  source check failed:", ex, file=sys.stderr); continue
        for pg in r.get("query", {}).get("pages", []):
            if "videoinfo" in pg: fresh[pg["title"]] = pick_srcs(pg["videoinfo"][0], pg.get("transcodestatus"))
    changed = 0
    for f, part in data.items():
        dirty = False
        for c in part:
            if "/wiki/File:" not in c.get("page", ""): continue
            t = "File:" + urllib.parse.unquote(c["page"].split("/wiki/File:", 1)[1]).replace("_", " ")
            if t in fresh and fresh[t] and fresh[t] != c.get("srcs"):
                c["srcs"] = fresh[t]; dirty = True; changed += 1
        if dirty: f.write_text(json.dumps(part, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Checked {len(fresh)} videos; updated the links of {changed} clips.", flush=True)
    return changed

def looks_japanese(file_title, info):
    # Japanese subtitles alone don't prove it: many are translations of English or Chinese videos.
    # Kana in the title or description (Chinese and English never use it), or a Japanese-language category.
    if KANA.search(file_title) or KANA.search(info.get("desc", "")): return True
    return any(JA_CAT.search(c) for c in info.get("cats", []))

_mt = None
def translator():
    """Load the translation model once; on any failure the feed is built without machine English."""
    global _mt
    if _mt is None:
        try:
            import torch  # noqa: F401
            from transformers import MarianMTModel, MarianTokenizer
            tok = MarianTokenizer.from_pretrained(MT_MODEL)
            mod = MarianMTModel.from_pretrained(MT_MODEL).eval()
            _mt = (tok, mod)
            print(f"Translation model {MT_MODEL} loaded")
        except Exception as ex:
            print("  ! machine translation unavailable:", ex, file=sys.stderr)
            _mt = False
    return _mt

MT_MINUTES = float(os.environ.get("MT_MINUTES", "30"))   # stop translating after this long; the rest waits for the next run
_mt_start = None

def mt_time_left():
    return _mt_start is None or time.time() - _mt_start < MT_MINUTES * 60

def translate(texts):
    global _mt_start
    if _mt_start is None: _mt_start = time.time()
    m = translator()
    if not m or not texts: return [None] * len(texts)
    import torch
    tok, mod = m
    out = []
    for i in range(0, len(texts), 16):
        if not mt_time_left():
            out += [None] * (len(texts) - len(out)); break
        batch = texts[i:i + 16]
        try:
            enc = tok(batch, return_tensors="pt", padding=True, truncation=True, max_length=200)
            with torch.no_grad():
                gen = mod.generate(**enc, num_beams=1, max_new_tokens=120)
            out += [x.strip() for x in tok.batch_decode(gen, skip_special_tokens=True)]
        except Exception as ex:
            print("  ! translation batch failed:", ex, file=sys.stderr)
            out += [None] * len(batch)
        if i and i % 160 == 0: print(f"  translated {i} lines", flush=True)
    return out

def fill_english(clips, budget):
    """Give every line without English a machine translation (marked mt). Returns how many were filled."""
    todo = [l for c in clips for l in c["lines"] if not l.get("en")][:max(0, budget)]
    if not todo: return 0
    n = 0
    for l, e in zip(todo, translate([l["t"] for l in todo])):
        if e:
            l["en"] = clean(e)[:200]; l["mt"] = 1; n += 1
    return n

def backfill_english(budget):
    """Translate lines in clips already in the feed (clips made before translation existed)."""
    idx_p = FEED / "index.json"
    if not idx_p.exists() or budget <= 0: return 0
    total = 0
    for ch in json.loads(idx_p.read_text())["chunks"]:
        f = FEED / ch["f"]
        if not f.exists() or total >= budget: continue
        part = json.loads(f.read_text(encoding="utf-8"))
        n = fill_english(part, budget - total)
        if n:
            f.write_text(json.dumps(part, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            total += n
            print(f"  + English for {n} lines in {ch['f']}")
        if _mt is False or not mt_time_left(): break
    return total

def write_feed(clips):
    FEED.mkdir(parents=True, exist_ok=True)
    idx_p = FEED / "index.json"
    idx = json.loads(idx_p.read_text()) if idx_p.exists() else {"chunks": []}
    random.shuffle(clips)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    for i in range(0, len(clips), 40):
        name = f"feed-{stamp}-{i // 40:02d}.json"
        part = clips[i:i + 40]
        (FEED / name).write_text(json.dumps(part, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        idx["chunks"].append({"f": name, "n": len(part)})
    while sum(c["n"] for c in idx["chunks"]) > MAX_CLIPS_TOTAL and len(idx["chunks"]) > 1:
        old = idx["chunks"].pop(0); (FEED / old["f"]).unlink(missing_ok=True)
    idx["updated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    idx["count"] = sum(c["n"] for c in idx["chunks"])
    idx_p.write_text(json.dumps(idx, ensure_ascii=False, indent=0), encoding="utf-8")
    return idx["count"]

def main():
    if len(sys.argv) >= 2 and sys.argv[1] == "--english-only":
        print(f"Translated {backfill_english(MT_BUDGET)} lines."); return
    if len(sys.argv) >= 2 and sys.argv[1] == "--sources-only":
        refresh_sources(); return
    if len(sys.argv) >= 3 and sys.argv[1] == "--local":
        cues = parse_srt(Path(sys.argv[2]).read_text(encoding="utf-8"))
        clips = build_video("local", sys.argv[3] if len(sys.argv) > 3 else "Local test", "", cues)
        print(json.dumps(clips[:1], ensure_ascii=False, indent=1)[:2500]); print(len(clips), "clips"); return
    FEED.mkdir(parents=True, exist_ok=True)
    seen_p = FEED / "videos.json"
    seen = json.loads(seen_p.read_text()) if seen_p.exists() else {}
    state = seen.setdefault("_state", {})
    pages = [t for t in subtitle_pages(state) if t not in seen]
    random.shuffle(pages)
    print(f"{len(pages)} new Japanese subtitle pages on Wikimedia Commons")
    clips, added, fails = [], 0, 0
    for tt in pages:
        if added >= MAX_NEW: break
        if fails >= 8:
            print("Too many errors in a row; stopping. Remaining pages are retried next run."); break
        file_title = "File:" + tt.split(":", 1)[1][:-len(".ja.srt")]
        try:
            info = video_info(file_title)
            if not info or not looks_japanese(file_title, info):
                seen[tt] = "skip"; fails = 0; continue
            srt = get(RAW, {"title": tt, "action": "raw"}, as_json=False)
            cues = parse_srt(srt)
            en_t = tt[:-len(".ja.srt")] + ".en.srt"
            try: en = parse_srt(get(RAW, {"title": en_t, "action": "raw"}, as_json=False))
            except Exception: en = []
            name = re.sub(r"\.(webm|ogv|mp4|mpg|mpeg)$", "", file_title[5:], flags=re.I).replace("_", " ")
            credit = " · ".join(x for x in (info["artist"], info["license"], "Wikimedia Commons") if x)
            vid = re.sub(r"[^A-Za-z0-9]+", "", name)[:24] or str(abs(hash(name)) % 10**8)
            cs = build_video(vid + str(abs(hash(file_title)) % 10**6), name, credit, cues, en,
                             {"srcs": info["srcs"], "page": info["page"]})
            seen[tt] = len(cs); fails = 0
            if cs:
                clips += cs; added += 1
                print(f"  + {len(cs)} clips  {name[:60]}")
        except Exception as ex:
            fails += 1
            print("  ! error", tt, ex, file=sys.stderr)       # not marked as seen: retried next run
    seen_p.write_text(json.dumps(seen, ensure_ascii=False), encoding="utf-8")
    if clips:   # save the clips first, so a slow translation step can never lose them
        total = write_feed(clips)
        print(f"Added {len(clips)} clips from {added} videos. Feed now has {total} clips.", flush=True)
    else:
        print("No new clips this run.", flush=True)
    refresh_sources()
    print(f"Machine-translated English for {backfill_english(MT_BUDGET)} lines.")

if __name__ == "__main__":
    main()

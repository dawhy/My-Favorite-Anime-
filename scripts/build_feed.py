#!/usr/bin/env python3
"""Build the Watch feed for Nihongo dojo.

Finds Japanese videos with Japanese subtitles on YouTube (yt-dlp), cuts each
into short clips, splits every subtitle line into words (fugashi + UniDic) and
attaches English definitions (JMdict via jamdict). Writes JSON chunks to
japanese/data/feed/, which the app streams as an endless vertical feed.

Run:  python scripts/build_feed.py            (MAX_NEW=25 videos per run)
Test: python scripts/build_feed.py --local some.ja.json3 VIDEOID "title"
"""
import json, os, random, re, subprocess, sys, time, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
FEED = HERE.parent / "japanese" / "data" / "feed"
SOURCES = HERE / "feed_sources.txt"
MAX_NEW = int(os.environ.get("MAX_NEW", "25"))
MAX_CLIPS_TOTAL = int(os.environ.get("MAX_CLIPS_TOTAL", "4000"))
CLIP_MIN, CLIP_MAX = 18, 55          # seconds per clip
CLIPS_PER_VIDEO = 6
COOKIES = os.environ.get("YT_COOKIES_FILE")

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

def parse_json3(path):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    cues = []
    for ev in data.get("events", []):
        if "segs" not in ev or "tStartMs" not in ev: continue
        txt = clean("".join(s.get("utf8", "") for s in ev["segs"]).replace("\n", " "))
        if not txt: continue
        a = ev["tStartMs"] / 1000; b = a + ev.get("dDurationMs", 2000) / 1000
        cues.append([a, b, txt])
    cues.sort(key=lambda c: c[0])
    # auto captions overlap like a rolling window: trim each cue at the next one's start, drop repeats
    out = []
    for i, c in enumerate(cues):
        if i + 1 < len(cues): c[1] = min(c[1], max(c[0] + 0.3, cues[i + 1][0]))
        if out and out[-1][2] == c[2]: out[-1][1] = c[1]; continue
        out.append(c)
    return out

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

def build_video(vid, title, channel, ja_path, en_path=None, auto=False):
    cues = parse_json3(ja_path)
    en = parse_json3(en_path) if en_path and Path(en_path).exists() else []
    out = []
    for clip in make_clips(cues):
        dic, lines = {}, []
        for a, b, t in clip:
            mid = (a + b) / 2
            eng = " ".join(x[2] for x in en if x[0] <= mid < x[1] or (a <= x[0] < b))
            lines.append({"a": round(a, 2), "b": round(b, 2), "t": t, "k": tokenize(t, dic), **({"en": clean(eng)[:200]} if eng else {})})
        s, e = max(0, int(clip[0][0]) - 0.5), int(clip[-1][1] + 1.5)
        out.append({"id": f"{vid}_{int(s)}", "v": vid, "title": title[:120], "ch": channel[:60], "s": s, "e": e,
                    "auto": auto, "lines": lines, "d": dic})
    return out

def ytdlp(args, timeout=180):
    cmd = ["yt-dlp", "--no-warnings", "--ignore-errors", "--sleep-requests", "1"]
    if COOKIES and Path(COOKIES).exists(): cmd += ["--cookies", COOKIES]
    r = subprocess.run(cmd + args, capture_output=True, text=True, timeout=timeout)
    if r.returncode and r.stderr: print("  yt-dlp:", r.stderr.strip().splitlines()[-1][:200], file=sys.stderr)
    return r.stdout

def discover(seen):
    found = []
    lines = [l.strip() for l in SOURCES.read_text(encoding="utf-8").splitlines() if l.strip() and not l.startswith("#")]
    random.shuffle(lines)
    for src in lines:
        target = src if src.startswith("http") else f"ytsearch30:{src}"
        try:
            data = json.loads(ytdlp(["--flat-playlist", "-J", "--playlist-end", "40", target]) or "{}")
        except Exception as ex:
            print("  search failed:", src, ex, file=sys.stderr); continue
        n = 0
        for e in data.get("entries") or []:
            vid = e.get("id")
            if not vid or vid in seen or any(vid == f[0] for f in found): continue
            d = e.get("duration") or 0
            if d and (d < 45 or d > 3600): continue
            found.append((vid, e.get("title") or "", e.get("channel") or e.get("uploader") or "")); n += 1
        print(f"  {src}: {n} new candidates")
        if len(found) >= MAX_NEW * 3: break
    random.shuffle(found)
    return found

def fetch(vid, tmp):
    ytdlp(["--skip-download", "--write-info-json", "--write-subs", "--write-auto-subs", "--sub-langs", "ja,en",
           "--sub-format", "json3", "-o", f"{tmp}/%(id)s.%(ext)s", f"https://www.youtube.com/watch?v={vid}"])
    info_p = Path(tmp) / f"{vid}.info.json"
    if not info_p.exists(): return None
    info = json.loads(info_p.read_text(encoding="utf-8"))
    manual = "ja" in (info.get("subtitles") or {})
    lang = (info.get("language") or "")
    if not manual and not lang.startswith("ja"): return None     # avoid machine translations of non-Japanese videos
    ja = Path(tmp) / f"{vid}.ja.json3"
    if not ja.exists(): return None
    if info.get("age_limit") or info.get("playable_in_embed") is False: return None
    en = Path(tmp) / f"{vid}.en.json3"
    return dict(title=info.get("title") or "", channel=info.get("channel") or info.get("uploader") or "",
                ja=str(ja), en=str(en) if en.exists() else None, auto=not manual)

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
    if len(sys.argv) >= 3 and sys.argv[1] == "--local":
        clips = build_video(sys.argv[3] if len(sys.argv) > 3 else "local", sys.argv[4] if len(sys.argv) > 4 else "Local test", "", sys.argv[2])
        print(json.dumps(clips[:1], ensure_ascii=False, indent=1)[:3000]); print(len(clips), "clips"); return
    FEED.mkdir(parents=True, exist_ok=True)
    seen_p = FEED / "videos.json"
    seen = json.loads(seen_p.read_text()) if seen_p.exists() else {}
    cands = discover(seen)
    print(f"{len(cands)} candidate videos")
    clips, added = [], 0
    with tempfile.TemporaryDirectory() as tmp:
        for vid, title, ch in cands:
            if added >= MAX_NEW: break
            try:
                got = fetch(vid, tmp)
                if not got:
                    seen[vid] = "skip"; continue
                cs = build_video(vid, got["title"] or title, got["channel"] or ch, got["ja"], got["en"], got["auto"])
                seen[vid] = len(cs)
                if cs:
                    clips += cs; added += 1
                    print(f"  + {vid} {len(cs)} clips {'(auto subs)' if got['auto'] else ''} {title[:50]}")
            except Exception as ex:
                print("  ! failed", vid, ex, file=sys.stderr); seen[vid] = "error"
    seen_p.write_text(json.dumps(seen, ensure_ascii=False), encoding="utf-8")
    if not clips:
        print("No new clips this run."); return
    total = write_feed(clips)
    print(f"Added {len(clips)} clips from {added} videos. Feed now has {total} clips.")

if __name__ == "__main__":
    main()

"""Build japanese/data/hooks.json (word hooks) and japanese/data/overlays.json from the two text files here.
Run: python3 scripts/build_hooks.py"""
import json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / "japanese" / "data"
load = lambda n: json.loads((D / f"{n}.json").read_text("utf-8"))
vocab, strokes = load("vocab"), load("strokes")
lines = lambda n: [l for l in (ROOT / "scripts" / n).read_text("utf-8").splitlines() if l.strip() and not l.startswith("#")]
hooks = {}
for l in lines("word_hooks.txt"):
    jp, kana, pic, text = l.split("|", 3)
    hooks[f"{jp}|{kana}"] = [pic, text]
known = {f"{v['jp']}|{v['kana']}" for v in vocab}
bad = set(hooks) - known
ov = {}
for l in lines("overlays.txt"):
    ch, cap, art = l.split("|", 2)
    if ch not in strokes or ch in ov: bad.add(ch)
    for s in art.split(";"):
        if not re.match(r"^\^?([cey] [-\d. ]+|p \w |s \w [\d.]+ )", s): bad.add(ch + ": " + s)
    ov[ch] = [cap, art]
if bad: sys.exit(f"Problems: {sorted(bad)}")
dump = lambda o: "{\n" + ",\n".join(json.dumps(k, ensure_ascii=False) + ": " + json.dumps(v, ensure_ascii=False) for k, v in o.items()) + "\n}\n"
(D / "hooks.json").write_text(dump(hooks), "utf-8")
(D / "overlays.json").write_text(dump(ov), "utf-8")
print(len(hooks), "word hooks,", len(ov), "overlay drawings")

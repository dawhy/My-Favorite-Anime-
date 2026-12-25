"""Record the cartoon voices: japanese/voices/*.mp3 and japanese/voices/index.json.

The samurai master = VOICEVOX:玄野武宏, the student = VOICEVOX:白上虎太郎; the town's warriors also use 青山龍星 and 剣崎雌雄
(credit is required, and is shown in the app). English = Kokoro am_michael. Needs ffmpeg, `pip install kokoro-onnx soundfile`, and a folder (WORK) holding:
  voicevox_core 0.16.3 wheel (pip install it)     github.com/VOICEVOX/voicevox_core releases
  4.vvm, 9.vvm, 15.vvm                            github.com/VOICEVOX/voicevox_vvm releases, 0.16.0
  voicevox_onnxruntime-linux-x64-1.17.3/          github.com/VOICEVOX/onnxruntime-builder releases
  open_jtalk_dic_utf_8-1.11/                      github.com/r9y9/open_jtalk releases, v1.11.1
  kokoro-v1.0.onnx, voices-v1.0.bin               github.com/thewh1teagle/kokoro-onnx releases, model-files-v1.0

  python3 scripts/build_voices.py WORK            does every step (or name one: ja, en, pack; "ja 0/3" does a third of the words); clips already in WORK/clips are kept
  (delete WORK/clips if words were inserted or edited: clips are named by position in vocab.json)
"""
import io, json, pathlib, re, subprocess, sys
import numpy as np
ROOT = pathlib.Path(__file__).resolve().parent.parent
D, OUT = ROOT / "japanese" / "data", ROOT / "japanese" / "voices"
WORK = pathlib.Path(sys.argv[1]); CLIPS = WORK / "clips"
V = json.loads((D / "vocab.json").read_text("utf-8")); S = json.loads((D / "sentences.json").read_text("utf-8"))
FOX, CAT = 11, 12          # the samurai master and his student (the names are from the first, animal, version)
COMMON = {"intro": ("今日の言葉は。", FOX), "your": ("一緒に言ってみて！", FOX), "ask": ("英語で何ですか？", FOX), "again": ("もう一度。", FOX),
          "done": ("よくできました！", FOX), "close": ("おしい！", FOX), "see": ("なるほど！", CAT), "wow": ("すごい！", CAT)}
KANJI = json.loads((D / "kanji.json").read_text("utf-8"))   # each kanji is heard in its first example word
KANA = [c for c in "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ"] + [a + b for a in "きしちにひみりぎじびぴ" for b in "ゃゅょ"]
# sounds used only in foreign words; spoken from katakana so the engine reads them as one sound
KANA_EXT = "ふぁ ふぃ ふぇ ふぉ てぃ でぃ とぅ どぅ うぃ うぇ うぉ ゔぁ ゔぃ ゔ ゔぇ ゔぉ しぇ じぇ ちぇ つぁ いぇ でゅ".split()   # not フュ: the engine can't say it as one sound, so the device voice does
KANA += KANA_EXT
kata = lambda s: "".join(chr(ord(c) + 96) for c in s)
VILLAGE = json.loads((D / "village.json").read_text("utf-8"))["lines"]   # spoken lines of the 3D village
PER_PACK, PER_SPACK = 12, 24
SHARD = [int(x) for x in sys.argv[3].split("/")] if len(sys.argv) > 3 else [0, 1]   # to split the word clips over several processes

# sentences: first the one each word uses in toons.js (the shortest one that contains it), then the rest
EX = {}
for v in V:
    L = sorted((q for q in S if v["jp"] in q["jp"] and len(q["jp"]) <= 40), key=lambda q: len(q["jp"]))
    if L: EX[L[0]["id"]] = L[0]
for q in S: EX.setdefault(q["id"], q)

# ---- readings: compare what the engine would say with the app's kana ----
ROW={}
for r,v in (('アカサタナハマヤラワガザダバパァャヮ','ア'),('イキシチニヒミリギジヂビピィ','イ'),('ウクスツヌフムユルグズヅブプゥュヴ','ウ'),('エケセテネヘメレゲゼデベペェ','エ'),('オコソトノホモヨロヲゴゾドボポォョ','オ')):
    for c in r: ROW[c]=v
def norm(s):
    s=''.join(chr(ord(c)+96) if 'ぁ'<=c<='ゖ' else c for c in s)
    s=re.sub(r"[^ァ-ヶー]",'',s).replace('ヅ','ズ').replace('ヂ','ジ').replace('ヲ','オ')
    o=''
    for c in s:
        p=ROW.get(o[-1]) if o else None
        if c=='ー' and p: c=p
        elif c=='ウ' and p=='オ': c='オ'
        elif c=='イ' and p=='エ': c='エ'
        o+=c
    return o
loose = lambda x: x.replace("ハ", "ワ").replace("ヘ", "エ")   # particles は and へ

def save(name, x, r, af=""):
    """trim silence, level the loudness, write a headerless 40 kbit/s mono MP3 (so clips can be joined end to end)"""
    import soundfile as sf
    x = np.asarray(x, dtype=np.float64); i = np.where(np.abs(x) > 0.01)[0]
    if np.abs(x).max() < 0.05: sys.exit(f"nearly silent clip: {name}")   # levelling it would only make loud noise
    x = x[max(0, i[0] - int(.04 * r)): i[-1] + int(.12 * r)]
    act = x[np.abs(x) > 0.02]
    x = x * min(0.13 / np.sqrt((act ** 2).mean()), 0.95 / np.abs(x).max())
    b = io.BytesIO(); sf.write(b, x, r, format="WAV", subtype="PCM_16")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "-", *(["-af", af] if af else []), "-ar", "24000", "-ac", "1", "-c:a", "libmp3lame",
                    "-b:a", "40k", "-write_xing", "0", "-id3v2_version", "0", str(CLIPS / f"{name}.mp3")], input=b.getvalue(), check=True)

def japanese():
    import soundfile as sf
    from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
    s = Synthesizer(Onnxruntime.load_once(filename=str(next(WORK.rglob("libvoicevox_onnxruntime.so.1.17.3")))), OpenJtalk(str(next(WORK.rglob("open_jtalk_dic_utf_8-1.11")))))
    for m in ("4.vvm", "9.vvm", "15.vvm"):
        with VoiceModelFile.open(str(WORK / m)) as f: s.load_voice_model(f)
    def reading(jp, kana):   # the kanji if the engine reads it as the app does, else the kana
        same = loose(norm(s.create_audio_query(jp, CAT).kana)) == loose(norm(kana))
        return jp if same else kana
    def speak(text, who):
        q = s.create_audio_query_from_kana(text[:-1] + "'", who) if text in ("トゥ。", "ツァ。") else s.create_audio_query(text, who)
        q.speed_scale, q.intonation_scale = (0.95, 1.2) if who == FOX else (0.93, 1.15)
        return sf.read(io.BytesIO(s.synthesis(q, who)))
    def rec(name, text, who):
        if (CLIPS / f"{name}.mp3").exists(): return
        x, r = speak(text, who)
        if np.abs(x).max() < 0.05:   # Mochi's voice goes silent on a bare いい: say "あ、いい" and keep what follows the pause
            x, r = speak("あ、" + text, who)
            on = np.where(np.abs(x) > 0.01)[0]; x = x[on[np.argmax(np.diff(on)) + 1] - int(.04 * r):]
        save(name, x, r)
    for k, (t, who) in COMMON.items(): rec("c_" + k, t, who)
    for k, l in VILLAGE.items():
        rec("v_" + k, reading(l["jp"], l["kana"]), l["voice"])
    for k in KANA[SHARD[0]::SHARD[1]]: rec("k_" + k, (kata(k) if k in KANA_EXT else k) + "。", 13 if k == "ん" else FOX)   # ん alone is nearly silent in the master's voice
    for k in KANJI[SHARD[0]::SHARD[1]]: rec("j_" + k["k"], reading(k["ex"][0]["w"], k["ex"][0]["r"]) + "。", FOX)
    for i, v in list(enumerate(V))[SHARD[0]::SHARD[1]]:
        t = reading(v["jp"], v["kana"]); rec(f"w{i}_f", t + "。", FOX); rec(f"w{i}_c", t + "！", CAT)
    for k, q in EX.items(): rec("s_" + k, reading(q["jp"], q["kana"]), FOX)

def english():
    from kokoro_onnx import Kokoro
    k = Kokoro(str(WORK / "kokoro-v1.0.onnx"), str(WORK / "voices-v1.0.bin"))
    for i, v in list(enumerate(V))[SHARD[0]::SHARD[1]]:
        if (CLIPS / f"w{i}_e.mp3").exists(): continue
        t = re.split(r"[;,(]", v["en"])[0].strip() or v["en"]
        save(f"w{i}_e", *k.create(t if t[-1] in "?!" else t + "!", voice="am_michael", lang="en-us", speed=1.0))

def pack():
    OUT.mkdir(exist_ok=True)
    for f in OUT.glob("*.mp3"): f.unlink()
    get = lambda n: (CLIPS / f"{n}.mp3").read_bytes()
    ix = {"common": {}, "words": {}, "sentences": {}, "village": {}, "kana": {}, "kanji": {}}
    buf = b""
    for k in COMMON: c = get("c_" + k); ix["common"][k] = [len(buf), len(c)]; buf += c
    (OUT / "common.mp3").write_bytes(buf)
    buf = b""
    for k in VILLAGE: c = get("v_" + k); ix["village"][k] = ["village", len(buf), len(c)]; buf += c
    (OUT / "village.mp3").write_bytes(buf)
    buf = b""
    for k in KANA: c = get("k_" + k); ix["kana"][k] = ["kana", len(buf), len(c)]; buf += c
    (OUT / "kana.mp3").write_bytes(buf)
    for p in range(0, len(KANJI), 40):
        buf, name = b"", f"j{p // 40}"
        for k in KANJI[p:p + 40]: c = get("j_" + k["k"]); ix["kanji"][k["k"]] = [name, len(buf), len(c)]; buf += c
        (OUT / f"{name}.mp3").write_bytes(buf)
    for p in range(0, len(V), PER_PACK):
        buf, name = b"", f"w{p // PER_PACK}"
        for i in range(p, min(p + PER_PACK, len(V))):
            c = [get(f"w{i}_{x}") for x in "fce"]
            ix["words"][f"{V[i]['jp']}|{V[i]['kana']}"] = [name, len(buf), *map(len, c)]; buf += b"".join(c)
        (OUT / f"{name}.mp3").write_bytes(buf)
    ids = list(EX)
    for p in range(0, len(ids), PER_SPACK):
        buf, name = b"", f"s{p // PER_SPACK}"
        for k in ids[p:p + PER_SPACK]: c = get("s_" + k); ix["sentences"][k] = [name, len(buf), len(c)]; buf += c
        (OUT / f"{name}.mp3").write_bytes(buf)
    (OUT / "index.json").write_text(json.dumps(ix, ensure_ascii=False, separators=(",", ":")).replace('],"', '],\n"'), "utf-8")
    print(len(ix["words"]), "words,", len(ix["sentences"]), "sentences,", len(list(OUT.glob("*.mp3"))), "packs,", sum(f.stat().st_size for f in OUT.iterdir()) >> 20, "MB")

CLIPS.mkdir(exist_ok=True)
step = sys.argv[2] if len(sys.argv) > 2 else "all"
if step in ("all", "ja"): japanese()
if step in ("all", "en"): english()
if step in ("all", "pack"): pack()

#!/usr/bin/env python3
"""
Builds sentences.js: one example sentence (with furigana and an English translation) per vocab word.

Sentences come from Tatoeba (https://tatoeba.org), released under CC BY 2.0 FR
(many Japanese/English pairs are from the public-domain Tanaka Corpus).

Run from anywhere:   python3 tools/build_sentences.py
Needs: python3 (standard library only) and node (to read data.js).
Downloads about 250 MB into tools/.cache on the first run (git-ignored), then takes about a minute.

Output: sentences.js next to index.html:
    window.SENT = { "v|<word>|<reading>": [furiganaMarkup, english, tatoebaId, hlStart, hlLength], ... }
furiganaMarkup is the sentence with ruby written as [kanji|reading].  hlStart/hlLength mark the target word.

Quality rules (each sentence must pass all of them; see the constants below to tune):
  - clean English: capitalised, ends in punctuation, plain ASCII, sensible length ratio to the Japanese
  - no profanity, violence, sex, drugs, politics-war words, or gloomy words (die, death, cry...) unless the
    word being taught is about that
  - one Japanese sentence only, no Latin letters, no generic names (Tom, Mary)
  - the sentence must really contain the word (not just its reading, unless the sentence is human-verified)
  - the English must reflect the word's dictionary meaning (catches loose or idiomatic translations)
  - prefer sentences tagged OK on Tatoeba, whose other words are mostly at or below the word's JLPT level,
    and that are a comfortable length for that level (longer for N2/N1, shorter for N5)
"""
import bz2, collections, gzip, json, os, random, re, subprocess, sys, tarfile, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, ".cache")
BASE = "https://downloads.tatoeba.org/exports/"
FILES = {
    "jpn_sentences.tsv": "per_language/jpn/jpn_sentences.tsv.bz2",
    "eng_sentences.tsv": "per_language/eng/eng_sentences.tsv.bz2",
    "jpn_transcriptions.tsv": "per_language/jpn/jpn_transcriptions.tsv.bz2",
    "jpn_indices.csv": "jpn_indices.tar.bz2",
    "links.csv": "links.tar.bz2",
    "tags.csv": "tags.tar.bz2",
}

# ---- tuning --------------------------------------------------------------
CAP = {0: 26, 1: 32, 2: 44, 3: 56, 4: 66}  # longest sentence (characters) per level N5..N1
TARGET = {0: 12, 1: 15, 2: 18, 3: 22, 4: 26}  # preferred length; longer than this costs double
MAXUNK = {0: 1, 1: 1, 2: 2, 3: 2, 4: 3}  # words above the target's level a sentence may contain
MAX_REUSE = 2  # one sentence may serve at most this many words
LEVELS = {"N5": 0, "N4": 1, "N3": 2, "N2": 3, "N1": 4}


def fetch():
    os.makedirs(CACHE, exist_ok=True)
    for name, path in FILES.items():
        out = os.path.join(CACHE, name)
        if os.path.exists(out):
            continue
        print("downloading", path, "...", flush=True)
        tmp = os.path.join(CACHE, os.path.basename(path))
        urllib.request.urlretrieve(BASE + path, tmp)
        if path.endswith(".tar.bz2"):
            with tarfile.open(tmp, "r:bz2") as t:
                t.extract(name, CACHE)
        else:
            with bz2.open(tmp, "rb") as src, open(out, "wb") as dst:
                while True:
                    chunk = src.read(1 << 20)
                    if not chunk:
                        break
                    dst.write(chunk)
        os.remove(tmp)


def lines(name):
    with open(os.path.join(CACHE, name), encoding="utf-8") as f:
        for line in f:
            yield line.rstrip("\n").split("\t")


def load_vocab():
    js = "global.window={};require(%s);console.log(JSON.stringify(window.DATA.vocab))" % json.dumps(
        os.path.join(ROOT, "data.js")
    )
    return json.loads(subprocess.check_output(["node", "-e", js]))


def clean(x):
    return re.sub(r"[～〜\s]|\(.*?\)", "", x)


BAD_EN = re.compile(
    r"\b(fuck\w*|shit\w*|bitch\w*|slut|whore|rape\w*|sex|sexy|sexual\w*|naked|porn\w*|nazi\w*|terroris\w*|suicid\w*|"
    r"kill\w*|murder\w*|bomb\w*|bastard|asshole|damn\w*|crap|piss\w*|penis|vagina|breasts?|erotic|drugs?|cocaine|"
    r"heroin|marijuana|hitler|racist\w*|nigger|retard\w*|idiot\w*|stupid|moron|dumb|hate[sd]?|ugly|fat|crazy|gay|"
    r"lesbian|prostitut\w*|abortion|pregnan\w*|virgin|condom|drunk|beer|wine|alcohol\w*|cigarette\w*|smok\w*|"
    r"gamble\w*|gambling|jail|prison\w*|arrest\w*|criminal\w*|corpse|dead body|hang(ed)?|torture\w*|slave\w*|war|"
    r"army|devil|satan\w*|hell|soldier\w*|weapon\w*|gun|guns|shot|shoot\w*|blood\w*|rob(bed|bery)?|steal\w*|"
    r"stole\w*|thief|thieves|cheat\w*|affair|divorce\w*|funeral|cancer|disease\w*|hospital)\b",
    re.I,
)
BAD_JP = re.compile("殺|死ね|強姦|セックス|ちんこ|まんこ|エロ|レイプ|自殺|爆弾|戦争|兵|銃|麻薬|売春|泥棒|嘘つき|浮気|離婚|葬式|癌")
SAD = re.compile(r"\b(die[sd]?|dying|death|dead|grave|funeral|corpse|cry|cried|crying|tears?)\b", re.I)
FUNC = set(
    "は が を に で と も の へ や か ね よ な から まで より だ です ます ない て た し ので のに けど でも だけ ほど など "
    "ばかり しか こそ さえ ずつ という って ほか もの こと ため よう そう ん".split()
)
STOP = {
    "the", "and", "for", "one", "not", "with", "that", "this", "from", "into", "over", "out", "off", "are", "was",
    "has", "have", "his", "her", "its", "who", "how", "any", "all", "may", "can", "etc", "person", "thing",
    "something", "someone",
}
TOK = re.compile(r"([^\s(){}\[\]~]+)(?:\(([^)]*)\))?(?:\[(\d+)\])?(?:\{([^}]*)\})?(~)?")


def good_pair(jp, en):
    if BAD_EN.search(en) or BAD_JP.search(jp):
        return False
    if not re.fullmatch(r"[A-Za-z0-9 ,.'’?!\-—:;\"“”$%/]+", en):
        return False
    if not re.match(r'^["“A-Z0-9]', en) or not re.search(r'[.?!"”]$', en):
        return False
    if re.search(r"[A-Za-z0-9]", jp) or not re.search(r"[。？！」]$", jp):
        return False
    if "Tom" in en or "Mary" in en or "トム" in jp or "メアリー" in jp:
        return False
    if re.search(r"[。？！]", jp[:-1]):  # one sentence only
        return False
    if not 0.9 <= len(en) / max(1, len(jp)) <= 4.5 or len(en) < 8 or en.count('"') % 2:
        return False
    if "?" in en and "？" not in jp:
        return False
    return True


def stems(meaning):
    out = set()
    for w in re.findall(r"[a-z]{3,}", re.sub(r"\(.*?\)", "", meaning.lower())):
        if w not in STOP:
            out.add(w[:5] if len(w) > 5 else w)
    return out


def meaning_ok(d, en):
    st = stems(d[2])
    if not st:
        return False
    words = re.findall(r"[a-z]+", en.lower())
    return any(any(w.startswith(x) or (len(x) >= 4 and len(w) >= 4 and x.startswith(w)) for w in words) for x in st)


def main():
    fetch()
    vocab = load_vocab()
    entries, word2lv, form2keys = {}, {}, collections.defaultdict(list)
    for lv, arr in vocab.items():
        for d in arr:
            key = "v|%s|%s" % (d[0], d[1])
            entries[key] = (LEVELS[lv], d)
            for f in {clean(d[0]), clean(d[1])}:
                if f and (f not in word2lv or LEVELS[lv] < word2lv[f]):
                    word2lv[f] = LEVELS[lv]
    for key, (L, d) in entries.items():
        if re.search(r"[～〜(（]", d[0] + d[1]):
            continue  # affixes and annotated entries: no sentences
        for f in {clean(d[0]), clean(d[1])}:
            if f:
                form2keys[f].append(key)

    jpn = {int(a[0]): a[2] for a in lines("jpn_sentences.tsv")}
    idx = {int(a[0]): a[2] for a in lines("jpn_indices.csv")}
    ok_tag = {int(a[0]) for a in lines("tags.csv") if len(a) > 1 and a[1] == "OK"}
    hrkt = {int(a[0]): a[4] for a in lines("jpn_transcriptions.tsv") if len(a) >= 5 and a[2] == "Hrkt"}
    trans, need = collections.defaultdict(list), set()
    for a in lines("links.csv"):
        s = int(a[0])
        if s in jpn:
            trans[s].append(int(a[1]))
            need.add(int(a[1]))
    eng = {}
    for a in lines("eng_sentences.tsv"):
        if int(a[0]) in need:
            eng[int(a[0])] = a[2]
    english = {s: next((eng[t] for t in ts if t in eng), None) for s, ts in trans.items()}
    print("Japanese sentences", len(jpn), "| indexed", len(idx), "| OK-tagged", len(ok_tag))

    def level_of(h, rd):
        if h in FUNC:
            return 0
        for k in (h, rd):
            if k and k in word2lv:
                return word2lv[k]
        return 9

    cands = collections.defaultdict(list)
    for sid, seg in idx.items():
        jp, en = jpn.get(sid), english.get(sid)
        if not jp or not en or not good_pair(jp, en):
            continue
        toks = [(m.group(1), m.group(2), m.group(4), bool(m.group(5))) for m in TOK.finditer(seg)]
        if len(toks) < 2:
            continue
        lvs = [level_of(h, r) for h, r, s, g in toks]
        for pos, (h, rd, surf, good) in enumerate(toks):
            for key in form2keys.get(h) or (form2keys.get(rd) if rd else None) or []:
                L, d = entries[key]
                if len(jp) > CAP[L]:
                    continue
                if rd and h == clean(d[0]) and clean(rd) != clean(d[1]) and d[0] != d[1]:
                    continue  # a different reading of the same spelling
                kanji_form = d[0] != d[1]
                in_text = clean(d[0]) in jp or (kanji_form and clean(d[0])[: max(1, len(clean(d[0])) - 1)] in jp)
                if kanji_form and not in_text and not (sid in ok_tag and good and len(clean(d[1])) >= 3):
                    continue
                if not kanji_form and clean(d[0]) not in jp and not (surf and clean(surf) in jp):
                    continue
                if SAD.search(en) and not SAD.search(d[2]):
                    continue
                mo = meaning_ok(d, en)
                if not mo and not (sid in ok_tag and good):
                    continue
                unk = sum(1 for i, l in enumerate(lvs) if i != pos and l > L)
                if unk > MAXUNK[L]:
                    continue
                tier = (0 if mo else 1, 0 if sid in ok_tag else 1, 0 if in_text else 1, 0 if good else 1, unk)
                dl = len(jp) - TARGET[L]
                cands[key].append(((tier, 2 * dl if dl > 0 else -dl), sid, surf or h))

    used, chosen = collections.Counter(), {}
    for key in sorted(cands, key=lambda k: len(cands[k])):  # rarest words pick first
        for sc, sid, surf in sorted(cands[key]):
            if used[sid] < MAX_REUSE:
                chosen[key] = (sid, surf)
                used[sid] += 1
                break

    def strip(m):
        return re.sub(r"\[([^\]|]+)(?:\|[^\]]*)?\]", r"\1", m)

    out = {}
    for key, (sid, surf) in chosen.items():
        L, d = entries[key]
        jp = jpn[sid]
        hr = hrkt.get(sid)
        rec = [hr if hr and strip(hr) == jp else jp, english[sid], sid]
        for f in (surf, clean(d[0]), clean(d[1])):
            if f and f in jp:
                rec += [jp.find(f), len(f)]
                break
        out[key] = rec
    js = "window.SENT = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
    with open(os.path.join(ROOT, "sentences.js"), "w", encoding="utf-8") as f:
        f.write(js)
    per = collections.Counter(entries[k][0] for k in out)
    tot = collections.Counter(L for L, d in entries.values())
    print(
        "wrote sentences.js:",
        len(js.encode()) // 1024,
        "KB (",
        len(gzip.compress(js.encode())) // 1024,
        "KB gzipped ) |",
        {n: "%d/%d" % (per[i], tot[i]) for n, i in LEVELS.items()},
    )


if __name__ == "__main__":
    main()

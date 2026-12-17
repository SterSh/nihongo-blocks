const ISSUES_URL = "https://github.com/SterSh/nihongo-blocks/issues";
const BS = 20;
const TOP_BLOCKS = 6; /* blocks shown up front; the rest go in the All blocks accordion */
const TOP_NEXT = 3; /* unstarted blocks shown below the ones in progress */
let allOpen = false;
const INT = [0, 1, 3, 7, 14, 30];
const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const SKEY = "nihongo-blocks-v3";

const today = () => {
  const d = new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);
};
const load = () => {
  try {
    const s = JSON.parse(localStorage.getItem(SKEY));
    if (s && s.cards) return s;
  } catch (e) {}
  return { cards: {}, streak: { last: 0, n: 0 }, ui: { type: "vocab", lvl: "N5" } };
};
let S = load();
const save = () => {
  try {
    localStorage.setItem(SKEY, JSON.stringify(S));
  } catch (e) {}
};

const h = (tag, attrs, ...kids) => {
  const el = document.createElement(tag);
  for (const k in attrs || {}) {
    if (k === "class") el.className = attrs[k];
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), attrs[k]);
    else if (attrs[k] !== false && attrs[k] != null) el.setAttribute(k, attrs[k]);
  }
  for (const c of kids.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
};
const keyOf = (t, d) =>
  t === "kanji" ? "k|" + d[0] : t === "kana" ? (d[3] === "h" ? "hi|" : "ka|") + d[0] : "v|" + d[0] + "|" + d[1];
const ITEMS = {};
for (const t in DATA)
  for (const L in DATA[t])
    DATA[t][L].forEach((d) => {
      ITEMS[keyOf(t, d)] = { type: t, lvl: L, d: d };
    });
const item = (k) => ITEMS[k];
const mastered = (c) => c && c.b >= 3;

function streakNow() {
  const t = today();
  return S.streak.last === t || S.streak.last === t - 1 ? S.streak.n : 0;
}
function bumpStreak() {
  const t = today();
  /* daily answer count for the Progress calendar; keep about 4 months */
  S.act = S.act || {};
  S.act[t] = (S.act[t] || 0) + 1;
  for (const d in S.act) if (+d < t - 120) delete S.act[d];
  if (S.streak.last === t) return;
  S.streak.n = S.streak.last === t - 1 ? S.streak.n + 1 : 1;
  S.streak.last = t;
}
function dueKeys() {
  const t = today(),
    out = [];
  for (const k in S.cards) if (ITEMS[k] && S.cards[k].d <= t) out.push(k);
  return out;
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const app = document.getElementById("app");
const mount = (...n) => {
  closeSettings();
  app.replaceChildren(...n.flat(Infinity).filter(Boolean));
  window.scrollTo(0, 0);
};

const TOPIC_ORDER = [
  "Numbers & counters",
  "Time & dates",
  "Food & drink",
  "Family & people",
  "Body & health",
  "Transport & travel",
  "Places & buildings",
  "School & work",
  "Nature, weather & animals",
  "Clothing & things",
  "Money & business",
  "Society & government",
  "Communication & language",
  "Feelings & mind",
  "Actions & movement",
  "Everyday words & other",
];
const POS_ORDER = [
  "Nouns",
  "Verbs",
  "I-adjectives",
  "Na-adjectives",
  "Adverbs",
  "Counters & numbers",
  "Particles, phrases & grammar",
  "Other",
];
const MODES = {
  vocab: [
    ["default", "Kana order"],
    ["topic", "Topic"],
    ["pos", "Word type"],
    ["genki", "Genki"],
  ],
  kanji: [
    ["default", "Most common"],
    ["strokes", "Stroke count"],
  ],
  kana: [
    ["default", "By row"],
    ["kind", "Basic, marks, combos"],
  ],
};
const KANA_SCRIPTS = ["Hiragana", "Katakana"];
const MODE_NOTE = {
  genki:
    "Textbook order, across all JLPT levels. Only words from your JLPT lists that also appear in Genki, so not the full Genki vocab list.",
  topic: "Topics are sorted automatically by keyword, so a few words will land in the wrong place.",
  pos: "Grouped by part of speech from the JMdict dictionary.",
  strokes: "Fewer strokes first, grouped by stroke count.",
  kind: "Basic sounds first, then the marked sounds (ga, pa), then combinations (kya, sha).",
};

function buildGroups(type, lvl, mode) {
  const arr = DATA[type][lvl];
  const all = (L) => DATA[type][L].map((d) => [keyOf(type, d), d]);
  const cur = all(lvl);
  const groups = [];
  const by = (pairs, pick, order, label) => {
    const m = new Map();
    pairs.forEach(([k, d]) => {
      const g = pick(d);
      if (!m.has(g)) m.set(g, []);
      m.get(g).push(k);
    });
    (order || [...m.keys()]).forEach((g) => {
      if (m.has(g)) groups.push({ name: label ? label(g) : g, keys: m.get(g) });
    });
  };
  if (type === "vocab" && mode === "genki") {
    const lo = S.ui.g2 ? 13 : 1,
      hi = S.ui.g2 ? 23 : 12;
    const pairs = [];
    LEVELS.forEach((L) =>
      all(L).forEach((p) => {
        if (p[1][5] >= (S.ui.g2 ? 1 : 1) && p[1][5] <= hi) pairs.push(p);
      }),
    );
    const order = [];
    for (let i = 1; i <= hi; i++) order.push(i);
    by(
      pairs,
      (d) => d[5],
      order,
      (g) => "Genki lesson " + g,
    );
  } else if (type === "vocab" && mode === "topic") by(cur, (d) => d[4], TOPIC_ORDER);
  else if (type === "vocab" && mode === "pos") by(cur, (d) => d[3], POS_ORDER);
  else if (type === "kanji" && mode === "strokes") {
    const sorted = cur.slice().sort((a, b) => a[1][4] - b[1][4]);
    by(
      sorted,
      (d) => d[4],
      null,
      (g) => g + (g === 1 ? " stroke" : " strokes"),
    );
  } else if (type === "kana") {
    by(cur, (d) => (mode === "kind" ? d[5] : d[4]));
  } else groups.push({ name: lvl + (type === "kanji" ? " kanji" : " vocab"), keys: cur.map((p) => p[0]) });
  return groups;
}

let persistAsked = false,
  bkFlash = "";
async function askPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch (e) {}
  return false;
}
async function persistState() {
  try {
    if (navigator.storage && navigator.storage.persisted) return (await navigator.storage.persisted()) ? "on" : "off";
  } catch (e) {}
  return "unsupported";
}
const exportObj = () => ({
  app: "nihongo-blocks",
  v: 1,
  exported: new Date().toISOString(),
  data: { cards: S.cards, streak: S.streak, act: S.act || {}, ui: { rd: S.ui.rd || "auto" } },
});
function parseBackup(txt) {
  let o;
  try {
    o = JSON.parse(txt);
  } catch (e) {
    return { err: "Couldn't read that as a backup." };
  }
  if (!o || o.app !== "nihongo-blocks" || !o.data || typeof o.data.cards !== "object" || !o.data.cards)
    return { err: "That isn't a Nihongo Blocks backup." };
  const cards = {};
  let n = 0,
    skipped = 0;
  for (const k in o.data.cards) {
    const c = o.data.cards[k];
    if (ITEMS[k] && c && Number.isFinite(c.b) && Number.isFinite(c.d)) {
      cards[k] = { b: Math.max(0, Math.min(5, Math.floor(c.b))), d: Math.floor(c.d) };
      if (Number.isFinite(c.m) && c.m > 0) cards[k].m = Math.min(99, Math.floor(c.m));
      n++;
    } else skipped++;
  }
  const st = o.data.streak;
  const streak = st && Number.isFinite(st.last) && Number.isFinite(st.n) ? { last: st.last, n: st.n } : null;
  const act = {};
  if (o.data.act && typeof o.data.act === "object")
    for (const d in o.data.act)
      if (Number.isFinite(+d) && Number.isFinite(o.data.act[d]) && o.data.act[d] > 0)
        act[+d] = Math.floor(o.data.act[d]);
  return {
    cards,
    n,
    skipped,
    streak,
    act,
    rd: o.data.ui && o.data.ui.rd === "always" ? "always" : "auto",
    exported: o.exported,
  };
}
function applyBackup(b, mode) {
  if (mode === "replace") {
    S.cards = b.cards;
    if (b.streak) S.streak = b.streak;
    S.act = b.act;
    S.ui.rd = b.rd;
  } else {
    for (const k in b.cards) {
      const cur = S.cards[k],
        inc = b.cards[k];
      const m = Math.max(cur ? cur.m || 0 : 0, inc.m || 0);
      if (!cur || inc.b > cur.b || (inc.b === cur.b && inc.d > cur.d)) S.cards[k] = inc;
      if (m) S.cards[k].m = m;
    }
    if (b.streak && b.streak.last > S.streak.last) S.streak = b.streak;
    S.act = S.act || {};
    for (const d in b.act) S.act[d] = Math.max(S.act[d] || 0, b.act[d]);
  }
  save();
}

function bkHelp() {
  const li = (a, b) => h("li", null, h("b", null, a), " ", b);
  return h(
    "div",
    { class: "help", style: "margin:0 0 12px" },
    h(
      "ul",
      null,
      li(
        "Save backup file.",
        "Downloads one small file (ending in .json) with your progress, streak and reading setting. Keep it somewhere you'll find it: your Downloads or Files app, an email to yourself, or a cloud drive.",
      ),
      li(
        "Copy backup.",
        "Copies the same information as text so you can paste it into a note or message to yourself. It's useful when a file download isn't possible.",
      ),
      li(
        "Restore from file.",
        "Pick a backup file you saved earlier. The app checks it and shows how many words it has before anything changes.",
      ),
      li(
        "Restore from text.",
        "Paste a backup you copied earlier, then tap Check backup. Paste the whole thing, since a partial copy won't work.",
      ),
      li(
        "Merge.",
        "Keeps the more advanced progress for each word, whether it's in your backup or already here. Choose this to combine two devices or to add a backup without losing recent work.",
      ),
      li(
        "Replace mine.",
        "Makes your progress exactly match the backup. Choose this to set up a new device or recover after a wipe. Progress made since the backup was taken is lost.",
      ),
      li(
        "Storage protection.",
        "Asks the browser not to clear this app's data when space runs low. It helps, but browsers can still say no and you can still wipe it yourself by clearing site data. Treat it as a bonus and rely on backups.",
      ),
      li(
        "Delete all my data.",
        "Erases your progress, streak and settings from this browser and starts fresh. You'll be asked to confirm, and you can save a backup first. It can't be undone without a backup.",
      ),
      li(
        "What's included.",
        "Only your progress, streak, daily activity and settings. The word lists are part of the app, so backups stay tiny.",
      ),
      li("A good habit.", "Save a backup after a big study session or about once a week."),
    ),
  );
}

function backupPanel() {
  const box = h("div", { class: "bk" });
  let msg = bkFlash,
    pending = null,
    showText = null,
    pstate = "…",
    help = false,
    confirmDel = false;
  bkFlash = "";
  const stamp = () => new Date().toISOString().slice(0, 10);
  const fmt = (t) => (t ? new Date(t).toLocaleDateString() : "never");
  const count = () => Object.keys(S.cards).filter((k) => ITEMS[k]).length;

  persistState().then((s) => {
    pstate = s;
    render();
  });

  function doDownload() {
    const txt = JSON.stringify(exportObj());
    try {
      const url = URL.createObjectURL(new Blob([txt], { type: "application/json" }));
      const a = h("a", { href: url, download: "nihongo-blocks-backup-" + stamp() + ".json" });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      S.lastBackup = Date.now();
      save();
      msg = "Backup file saved. If nothing downloaded, use Copy backup instead.";
    } catch (e) {
      msg = "Couldn't save a file here. Use Copy backup instead.";
    }
    render();
  }
  function doCopy() {
    const txt = JSON.stringify(exportObj());
    const fallback = () => {
      showText = { text: txt, mode: "copy" };
      msg = "Couldn't copy automatically. Select the text below and copy it yourself.";
      render();
    };
    try {
      navigator.clipboard.writeText(txt).then(() => {
        S.lastBackup = Date.now();
        save();
        msg = "Backup copied. Paste it somewhere safe, like a note to yourself.";
        render();
      }, fallback);
    } catch (e) {
      fallback();
    }
  }
  function stage(txt) {
    const b = parseBackup(txt);
    if (b.err) {
      msg = b.err;
      pending = null;
    } else {
      pending = b;
      msg = "";
      showText = null;
    }
    render();
  }
  function doFile(e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => stage(String(r.result));
    r.onerror = () => {
      msg = "Couldn't read that file.";
      render();
    };
    r.readAsText(f);
    e.target.value = "";
  }
  function doDelete() {
    try {
      localStorage.removeItem(SKEY);
    } catch (e) {}
    S = { cards: {}, streak: { last: 0, n: 0 }, ui: { type: "vocab", lvl: "N5" } };
    bkFlash = "All your data was deleted from this browser.";
    home();
    window.scrollTo(0, 0);
  }
  async function doPersist() {
    const ok = await askPersist();
    pstate = await persistState();
    msg =
      ok || pstate === "on"
        ? "Storage protection is on."
        : "The browser didn't grant it. Installing the app to your Home Screen usually helps. Keep making backups.";
    render();
  }

  function render() {
    const ta =
      showText && showText.mode === "paste"
        ? h("textarea", { class: "ta", placeholder: "Paste your backup here", rows: "4" })
        : showText
          ? h("textarea", { class: "ta", rows: "4", readonly: "" })
          : null;
    if (ta && showText.text) ta.value = showText.text;
    const fileIn = h("input", {
      type: "file",
      accept: ".json,application/json",
      style: "display:none",
      onchange: doFile,
    });
    const done = (mode) => () => {
      applyBackup(pending, mode);
      bkFlash =
        (mode === "replace"
          ? "Restored: your progress now matches the backup ("
          : "Merged the backup into your progress (") +
        pending.n +
        " words).";
      pending = null;
      home();
      requestAnimationFrame(() => {
        const el = document.querySelector(".bk");
        if (el) el.scrollIntoView({ block: "center" });
      });
    };
    box.replaceChildren(
      ...[
        h(
          "div",
          { class: "bkh" },
          h("h3", null, "Backup and storage"),
          h(
            "button",
            {
              class: "qm",
              style: "margin-left:0",
              "aria-label": "Explain these options",
              title: "Explain these options",
              onclick: () => {
                help = !help;
                render();
              },
            },
            "?",
          ),
        ),
        help ? bkHelp() : null,
        h(
          "div",
          { class: "note", style: "margin:0 0 10px" },
          count() +
            " words with progress. Last backup: " +
            fmt(S.lastBackup) +
            ". Progress lives only in this browser, so back it up now and then.",
        ),
        h(
          "div",
          { class: "chips" },
          h("button", { class: "chip", onclick: doDownload }, "Save backup file"),
          h("button", { class: "chip", onclick: doCopy }, "Copy backup"),
          h("button", { class: "chip", onclick: () => fileIn.click() }, "Restore from file"),
          h(
            "button",
            {
              class: "chip",
              onclick: () => {
                showText = { text: "", mode: "paste" };
                pending = null;
                msg = "";
                render();
              },
            },
            "Restore from text",
          ),
        ),
        fileIn,
        ta,
        showText && showText.mode === "paste"
          ? h(
              "div",
              { class: "chips" },
              h("button", { class: "chip on", onclick: () => stage(ta.value) }, "Check backup"),
            )
          : null,
        pending
          ? h(
              "div",
              { class: "pend" },
              h(
                "div",
                null,
                "Backup from " +
                  fmt(pending.exported) +
                  " has " +
                  pending.n +
                  " words" +
                  (pending.skipped ? " (" + pending.skipped + " unrecognised entries skipped)" : "") +
                  ".",
              ),
              h(
                "div",
                { class: "chips", style: "margin:8px 0 0" },
                h("button", { class: "chip on", onclick: done("merge") }, "Merge (keep the better progress)"),
                h("button", { class: "chip", onclick: done("replace") }, "Replace mine"),
                h(
                  "button",
                  {
                    class: "chip",
                    onclick: () => {
                      pending = null;
                      render();
                    },
                  },
                  "Cancel",
                ),
              ),
            )
          : null,
        msg ? h("div", { class: "note", style: "color:var(--ink)" }, msg) : null,
        h(
          "div",
          { class: "note" },
          "Storage protection: " +
            (pstate === "on"
              ? "on, the browser won't clear your progress on its own."
              : pstate === "off"
                ? "off, the browser may clear it when space is low."
                : pstate === "unsupported"
                  ? "not supported here."
                  : "checking…"),
          pstate === "off"
            ? h("button", { class: "chip", style: "margin-left:8px", onclick: doPersist }, "Request")
            : null,
        ),
        h(
          "div",
          { class: "delsep" },
          h("div", { class: "dzh" }, "Danger zone"),
          confirmDel
            ? h(
                "div",
                { class: "danger" },
                h("b", null, "Delete everything?"),
                h(
                  "div",
                  { style: "margin:6px 0 0" },
                  "This permanently erases all your progress (" +
                    count() +
                    " words), your streak and your settings from this browser. It can't be undone unless you have a backup file. Last backup: " +
                    fmt(S.lastBackup) +
                    ".",
                ),
                h(
                  "div",
                  { class: "chips", style: "margin:10px 0 0" },
                  h("button", { class: "chip", onclick: doDownload }, "Save backup first"),
                  h("button", { class: "chip dng", onclick: doDelete }, "Yes, delete everything"),
                  h(
                    "button",
                    {
                      class: "chip",
                      onclick: () => {
                        confirmDel = false;
                        render();
                      },
                    },
                    "Cancel",
                  ),
                ),
              )
            : h(
                "div",
                { class: "note" },
                h(
                  "button",
                  {
                    class: "linkbtn",
                    onclick: () => {
                      confirmDel = true;
                      msg = "";
                      render();
                    },
                  },
                  "Delete all my data…",
                ),
              ),
        ),
      ].filter(Boolean),
    );
  }
  render();
  return box;
}

function helpPanel() {
  const li = (a, b) => h("li", null, h("b", null, a), " ", b);
  return h(
    "div",
    { class: "help" },
    h("h3", null, "How your progress is saved"),
    h(
      "ul",
      null,
      li(
        "On this device only.",
        "Your progress is stored in this browser. There's no account, and nothing is sent anywhere.",
      ),
      li(
        "Clearing browser data erases it.",
        'Deleting history, cookies or "site data", or using a private window, wipes your progress.',
      ),
      li(
        "Browsers and devices don't share.",
        "Safari, Chrome, your phone and your computer each keep their own. On iPhone, the Home Screen app is separate from Safari.",
      ),
      li(
        "Back up now and then.",
        "Open Settings (the gear at the top) and use Save backup file. You can restore it on any device.",
      ),
    ),
    h("h3", { style: "margin-top:12px" }, "How learning works"),
    h(
      "ul",
      null,
      li(
        "Sets of 5.",
        "You see the new words, then get quizzed on them in random order. Missed words come back until you get them.",
      ),
      li(
        "Learned",
        "means answered correctly three times in a row, over about a week of spaced reviews. Learned words return less often.",
      ),
      li("Review due cards", "collects everything that's ready to be reviewed, from any block."),
      li(
        "Example sentences.",
        "Most words show a real example sentence on their card, with the word highlighted. Tap Show reading for furigana or Show translation for the English (the reading shows automatically if you tick Always show readings). Sentences come from Tatoeba; tap the small credit to see the original and its author.",
      ),
      li("Theme.", "Auto follows your phone's light or dark setting. Light and Dark override it for this app only."),
      li(
        "Progress.",
        "Shows how many items you've learned in each level, your streak, what's due, and a 28-day calendar of how many answers you gave each day. The calendar starts filling in from the day you update.",
      ),
      li(
        "Search.",
        "Finds any word, kanji or kana by kana, romaji, kanji or an English word. Tap a result to see its full card and how well you know it, then practice it or mark it as known.",
      ),
      li(
        "I already know this.",
        "On a new-item card, this counts the item as learned straight away and brings it back for review in a week. It's still quizzed once in the current set, so a wrong answer sends it back to the start.",
      ),
      li(
        "Kanji and word links.",
        "A word's card shows each kanji in it: a ✓ means you've learned that kanji, solid means you're learning it, and faded means you haven't started it. A kanji's card lists a few words that use it, easiest first.",
      ),
      li(
        "Typed answers.",
        "Once you've learned an item, about one question in three asks you to type the answer instead of picking it. Type in romaji (it's turned into kana for you) or use a Japanese keyboard. Words with kanji ask for the reading, kana ask for the romaji sound, and kanji accept any on or kun reading. Tap \"Use choices instead\" to switch a question to multiple choice, or turn the option off in Settings (the gear).",
      ),
      li(
        "Kana sounds.",
        "On the Kana tab, tap the big character on a card to hear it (katakana uses the same sounds as hiragana). The sound also plays on a new card and after you answer; you can turn that off in Settings. The sounds are computer-generated (SpeechGen's Asuka voice), not a human recording, so a sound may occasionally be off. They're saved with the app, so they work offline. If one sounds wrong, tell us from Settings, Report a problem.",
      ),
      li(
        "Trouble words.",
        "Shows up once you've missed the same item twice without learning it yet. It collects up to 20 of your most-missed and clears each one automatically once you've learned it.",
      ),
      li(
        "Shuffle and Random mix.",
        "Shuffle study order introduces new items in random order. Random mix quizzes you on 10 or 20 items drawn from the whole view. Answering correctly early doesn't move an item up the schedule, so practice never inflates what counts as learned.",
      ),
    ),
    h(
      "div",
      { class: "acts" },
      h(
        "button",
        {
          class: "yes",
          onclick: () => {
            S.ui.help = false;
            save();
            home();
          },
        },
        "Got it",
      ),
    ),
  );
}

/* ---- search and lookup ---- */
let SIDX = null,
  LASTQ = "";
const LVORD = { N5: 0, N4: 1, N3: 2, N2: 3, N1: 4, Hiragana: 5, Katakana: 6 };
function searchIndex() {
  if (SIDX) return SIDX;
  SIDX = Object.keys(ITEMS).map((k) => {
    const it = ITEMS[k],
      d = it.d;
    if (it.type === "vocab") return { k, jp: d[0], rd: normKana(d[1]), en: d[2].toLowerCase(), o: LVORD[it.lvl] * 3 };
    if (it.type === "kanji") {
      const rd = (d[2] + "、" + d[3])
        .split("、")
        .map((r) => normKana(r.replace(/[-.]/g, "")))
        .filter(Boolean);
      return { k, jp: d[0], rds: rd, en: d[1].toLowerCase(), o: LVORD[it.lvl] * 3 + 1 };
    }
    return { k, jp: d[0], rd: "", en: (d[1] + " " + d[2]).toLowerCase(), o: 20 + LVORD[it.lvl] };
  });
  SIDX.forEach((r) => (r.et = r.en.split(/[^a-z]+/).filter(Boolean)));
  return SIDX;
}
function searchItems(q) {
  q = q.trim();
  if (!q) return [];
  const ascii = /^[\x20-\x7e]+$/.test(q),
    ql = q.toLowerCase(),
    qk = normKana(ascii ? toKana(q, true) : q);
  const kanjiIn = ascii ? [] : [...new Set(q.match(KRX) || [])];
  const res = [];
  for (const r of searchIndex()) {
    let sc = 0;
    const it = ITEMS[r.k];
    if (!ascii) {
      if (r.jp === q) sc = 100;
      else if (r.rd === qk || (r.rds && r.rds.includes(qk))) sc = 95;
      else if (it.type === "kanji" && kanjiIn.includes(r.jp)) sc = 90;
      else if (r.jp.startsWith(q)) sc = 80;
      else if (r.rd && r.rd.startsWith(qk)) sc = 75;
      else if (r.jp.includes(q)) sc = 60;
      else if (r.rd && qk.length >= 2 && r.rd.includes(qk)) sc = 50;
      else if (kanjiIn.length && it.type === "vocab" && kanjiIn.every((c) => r.jp.includes(c))) sc = 55;
    } else {
      if (qk && /[ぁ-ん]/.test(qk)) {
        if (r.rd === qk || (r.rds && r.rds.includes(qk))) sc = 85;
        else if (r.rd && r.rd.startsWith(qk) && qk.length >= 2) sc = 65;
      }
      if (r.et.includes(ql)) sc = Math.max(sc, 70);
      else if (ql.length >= 3 && r.et.some((w) => w.startsWith(ql))) sc = Math.max(sc, 50);
      else if (ql.length >= 4 && r.en.includes(ql)) sc = Math.max(sc, 30);
      if (it.type === "kana" && r.en.split(" ")[0] === ql) sc = Math.max(sc, 85);
    }
    if (sc) res.push([sc * 100 - r.o, r.k]);
  }
  res.sort((a, b) => b[0] - a[0]);
  return res.slice(0, 40).map((x) => x[1]);
}
function statusOf(k) {
  const c = S.cards[k];
  if (!c) return "Not started";
  const dd = c.d - today();
  return (
    (mastered(c) ? "Learned" : "Learning") +
    " · box " +
    c.b +
    " of 5 · " +
    (dd <= 0 ? "due now" : "next review in " + dd + (dd === 1 ? " day" : " days")) +
    (c.m ? " · missed " + c.m + "×" : "")
  );
}
function topBar(title, onBack) {
  return h(
    "div",
    { class: "row" },
    h("button", { class: "back", onclick: onBack }, "‹ Back"),
    h("div", { class: "ttl" }, title),
  );
}
function lookup(k) {
  const it = item(k);
  mount(
    topBar("Lookup", () => searchScreen(LASTQ)),
    details(it),
    h("div", { class: "note", style: "text-align:center" }, it.lvl + " · " + statusOf(k)),
    h(
      "div",
      { class: "acts" },
      h("button", { class: "yes", onclick: () => session([k], "Lookup") }, "Practice this"),
      S.cards[k]
        ? null
        : h(
            "button",
            {
              onclick: () => {
                S.cards[k] = { b: 3, d: today() + 7 };
                save();
                lookup(k);
              },
            },
            "I already know this",
          ),
    ),
  );
}
function searchScreen(q0) {
  const inp = h("input", {
    class: "tin sin",
    type: "search",
    placeholder: "Search: kana, romaji, kanji or English",
    autocomplete: "off",
    autocapitalize: "off",
    autocorrect: "off",
    spellcheck: "false",
    "aria-label": "Search words and kanji",
  });
  inp.value = q0 || "";
  const out = h("div", { class: "sres" });
  const render = () => {
    LASTQ = inp.value;
    const ks = searchItems(inp.value);
    out.replaceChildren(
      ...(ks.length
        ? ks.map((k) => {
            const it = ITEMS[k],
              d = it.d;
            const main = d[0],
              sub = it.type === "vocab" ? (d[1] !== d[0] ? d[1] : "") : it.type === "kanji" ? d[2] : d[1];
            const mean = it.type === "vocab" ? shortMeaning(it) : it.type === "kanji" ? d[1].split(",")[0] : d[2];
            return h(
              "button",
              { class: "srow", onclick: () => lookup(k) },
              h("b", null, main),
              sub ? h("span", { class: "srd" }, sub) : null,
              h("span", { class: "smn" }, mean),
              h(
                "small",
                { class: S.cards[k] ? (mastered(S.cards[k]) ? "sd on" : "sd mid") : "sd" },
                it.type === "vocab" ? it.lvl : it.type === "kanji" ? it.lvl + " kanji" : it.lvl,
              ),
            );
          })
        : [
            h(
              "div",
              { class: "note", style: "text-align:center" },
              inp.value.trim() ? "No matches." : "Type to search all words, kanji and kana.",
            ),
          ]),
    );
  };
  inp.addEventListener("input", render);
  mount(topBar("Search", home), h("div", { style: "margin:10px 0" }, inp), out);
  render();
  inp.focus();
}

/* ---- progress overview ---- */
function progressScreen() {
  const cnt = {};
  for (const k in ITEMS) {
    const it = ITEMS[k],
      g = (cnt[it.type] = cnt[it.type] || {}),
      c = (g[it.lvl] = g[it.lvl] || { total: 0, started: 0, learned: 0 });
    c.total++;
    const card = S.cards[k];
    if (card) {
      c.started++;
      if (mastered(card)) c.learned++;
    }
  }
  const bar = (label, c) =>
    h(
      "div",
      { class: "prow" },
      h("span", { class: "pl" }, label),
      h(
        "div",
        { class: "pbar", title: c.learned + " learned, " + c.started + " started, of " + c.total },
        h("i", { class: "pl1", style: "width:" + (100 * c.learned) / c.total + "%" }),
        h("i", { class: "pl2", style: "width:" + (100 * (c.started - c.learned)) / c.total + "%" }),
      ),
      h("span", { class: "pn" }, c.learned + "/" + c.total),
    );
  const sect = (title, type, order) =>
    h(
      "div",
      { class: "psec" },
      h("h3", null, title),
      order.filter((l) => cnt[type] && cnt[type][l]).map((l) => bar(l, cnt[type][l])),
    );
  const all = Object.values(cnt)
    .flatMap((g) => Object.values(g))
    .reduce((a, c) => ({ learned: a.learned + c.learned, started: a.started + c.started, total: a.total + c.total }), {
      learned: 0,
      started: 0,
      total: 0,
    });
  const t = today(),
    act = S.act || {};
  const cells = [];
  let w7 = 0,
    w28 = 0;
  for (let i = 27; i >= 0; i--) {
    const n = act[t - i] || 0;
    w28 += n;
    if (i < 7) w7 += n;
    const lvl = n === 0 ? 0 : n < 10 ? 1 : n < 25 ? 2 : 3;
    const dt = new Date((t - i) * 864e5 + new Date().getTimezoneOffset() * 6e4);
    cells.push(
      h("span", {
        class: "ac a" + lvl,
        title: dt.toLocaleDateString() + ": " + n + (n === 1 ? " answer" : " answers"),
      }),
    );
  }
  const stat = (n, l) => h("div", { class: "pst" }, h("b", null, String(n)), h("small", null, l));
  mount(
    topBar("Progress", home),
    h(
      "div",
      { class: "pgrid" },
      stat(streakNow(), "day streak"),
      stat(all.learned, "learned"),
      stat(all.started, "started"),
      stat(dueKeys().length, "due now"),
    ),
    h(
      "div",
      { class: "psec" },
      h("h3", null, "Last 28 days"),
      h("div", { class: "acal" }, cells),
      h("div", { class: "note" }, w7 + " answers in the last 7 days · " + w28 + " in the last 28"),
    ),
    sect("Vocab", "vocab", LEVELS),
    sect("Kanji", "kanji", LEVELS),
    sect("Kana", "kana", ["Hiragana", "Katakana"]),
    h(
      "div",
      { class: "note" },
      "Learned means box 3 or higher. The lighter part of each bar is started but not learned yet.",
    ),
  );
}

function applyTheme() {
  const t = S.ui.theme;
  if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
  else document.documentElement.removeAttribute("data-theme");
}

let sheetEl = null;
function closeSettings() {
  if (!sheetEl) return;
  sheetEl.remove();
  sheetEl = null;
  document.body.classList.remove("noscroll");
  document.removeEventListener("keydown", sheetKey);
}
function sheetKey(e) {
  if (e.key === "Escape") closeSettings();
}
/* Settings pop-up: study options, theme, and the backup / delete area. */
function openSettings(toBackup) {
  closeSettings();
  const body = h("div", { class: "sbody" });
  const build = () => {
    body.replaceChildren(
      h("div", { class: "sgh" }, "Study"),
      h(
        "div",
        { class: "optcol" },
        h(
          "label",
          { class: "note rdset" },
          h("input", {
            type: "checkbox",
            checked: S.ui.rd === "always" ? "" : null,
            onchange: (e) => {
              S.ui.rd = e.target.checked ? "always" : "auto";
              save();
            },
          }),
          " Always show readings in quizzes",
        ),
        h(
          "label",
          { class: "note rdset", title: "Introduce new items in random order instead of list order" },
          h("input", {
            type: "checkbox",
            checked: S.ui.shuffle ? "" : null,
            onchange: (e) => {
              S.ui.shuffle = e.target.checked;
              save();
            },
          }),
          " Shuffle study order",
        ),
        h(
          "label",
          { class: "note rdset", title: "Plays the sound when a kana appears on a new card and after you answer" },
          h("input", {
            type: "checkbox",
            checked: S.ui.ksound !== false ? "" : null,
            onchange: (e) => {
              S.ui.ksound = e.target.checked;
              save();
            },
          }),
          " Play kana sounds automatically",
        ),
        h(
          "label",
          { class: "note rdset", title: "Sometimes type the answer for items you've learned (romaji works)" },
          h("input", {
            type: "checkbox",
            checked: S.ui.typed !== false ? "" : null,
            onchange: (e) => {
              S.ui.typed = e.target.checked;
              save();
            },
          }),
          " Typed answers for learned items",
        ),
      ),
      h("div", { class: "sgh" }, "Appearance"),
      h(
        "div",
        { class: "themerow" },
        h("span", { class: "note", style: "margin:0" }, "Theme"),
        h(
          "div",
          { class: "chips" },
          [
            ["auto", "Auto"],
            ["light", "Light"],
            ["dark", "Dark"],
          ].map(([v, l]) =>
            h(
              "button",
              {
                class: "chip" + ((S.ui.theme || "auto") === v ? " on" : ""),
                onclick: (e) => {
                  S.ui.theme = v;
                  save();
                  applyTheme();
                  e.currentTarget.parentNode
                    .querySelectorAll(".chip")
                    .forEach((c) => c.classList.toggle("on", c === e.currentTarget));
                },
              },
              l,
            ),
          ),
        ),
      ),
      h("div", { class: "sgh" }, "Backup & data"),
      backupPanel(),
      h("div", { class: "sgh" }, "Feedback"),
      h(
        "div",
        { class: "note" },
        h("a", { href: ISSUES_URL, target: "_blank", rel: "noopener" }, "Report a problem or send feedback"),
        " (opens GitHub). Wrong sound or reading? Tell us the kana or word.",
      ),
    );
  };
  build();
  const close = h("button", { class: "sx", "aria-label": "Close", onclick: closeSettings }, "\u00d7");
  const sheet = h(
    "div",
    { class: "sheet", role: "dialog", "aria-label": "Settings" },
    h("div", { class: "shd" }, h("b", null, "Settings"), close),
    body,
  );
  sheetEl = h(
    "div",
    {
      class: "sheetwrap",
      onclick: (e) => {
        if (e.target === sheetEl) closeSettings();
      },
    },
    sheet,
  );
  document.body.append(sheetEl);
  document.body.classList.add("noscroll");
  document.addEventListener("keydown", sheetKey);
  if (toBackup) {
    const el = body.querySelector(".bk");
    if (el) el.scrollIntoView({ block: "start" });
  }
}

/* Settings gear as an inline SVG so it centers exactly (text glyphs sit off-center). */
function gearIcon() {
  const span = document.createElement("span");
  span.className = "gearsvg";
  span.innerHTML =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  return span;
}
function home() {
  const flash = bkFlash;
  bkFlash = "";
  const type = S.ui.type;
  const lvl = type === "kana" ? S.ui.ks || "Hiragana" : S.ui.lvl;
  if (!MODES[type].some((m) => m[0] === S.ui.mode)) S.ui.mode = "default";
  const mode = S.ui.mode;
  const groups = buildGroups(type, lvl, mode);
  const due = dueKeys().length;
  let m = 0,
    seen = 0,
    total = 0;
  groups.forEach((g) =>
    g.keys.forEach((k) => {
      total++;
      const c = S.cards[k];
      if (c) {
        seen++;
        if (mastered(c)) m++;
      }
    }),
  );

  const sections = h("div");
  const allKeys = groups.flatMap((g) => g.keys);
  const trouble = troubleKeys(type);
  if (trouble.length) {
    sections.append(
      h(
        "div",
        { class: "sec" },
        h("div", { class: "sh" }, h("h3", null, "Trouble words"), h("span", null, "your most-missed")),
        h(
          "div",
          { class: "grid" },
          h(
            "button",
            { class: "tile", onclick: () => session(shuffle(trouble.slice()), "Trouble words") },
            h("b", null, "Practice " + trouble.length),
            h("small", null, "missed 2+ times, not learned yet"),
          ),
        ),
      ),
    );
  }
  let mixSec = null;
  if (allKeys.length >= 10) {
    const noun = type === "kanji" ? "kanji" : type === "kana" ? "kana" : "words";
    const mix = h("div", { class: "grid" });
    [10, 20]
      .filter((n) => n === 10 || allKeys.length >= n)
      .forEach((n) =>
        mix.append(
          h(
            "button",
            { class: "tile", onclick: () => session(shuffle(allKeys.slice()).slice(0, n), "Random mix") },
            h("b", null, "Random " + n),
            h("small", null, "from all " + allKeys.length),
          ),
        ),
      );
    mixSec = h(
      "div",
      { class: "sec" },
      h("div", { class: "sh" }, h("h3", null, "Random mix"), h("span", null, "any " + noun + ", any order")),
      mix,
    );
  }
  /* every block (set of BS items) with its progress, in list order */
  const blocks = [];
  groups.forEach((g) => {
    const nb = Math.ceil(g.keys.length / BS);
    for (let b = 0; b < nb; b++) {
      const ks = g.keys.slice(b * BS, (b + 1) * BS);
      let bm = 0,
        bs = 0;
      ks.forEach((k) => {
        const c = S.cards[k];
        if (c) {
          bs++;
          if (mastered(c)) bm++;
        }
      });
      blocks.push({ g, b, nb, ks, bm, bs, i: blocks.length });
    }
  });
  const blockTitle = (o) => o.g.name + (o.nb > 1 ? " " + (o.b + 1) : "");
  const tile = (o, labeled0) => {
    const labeled = labeled0 && groups.length > 1; /* a single group's name adds nothing */
    return h(
      "button",
      { class: "tile", onclick: () => studyBlock(o.ks, blockTitle(o)) },
      h("b", { class: labeled ? "tl" : null }, labeled ? o.g.name : o.nb > 1 ? "Block " + (o.b + 1) : "Study"),
      h(
        "small",
        null,
        labeled
          ? (o.nb > 1 ? "Block " + (o.b + 1) + " · " : "") + o.bm + "/" + o.ks.length
          : o.bm + "/" + o.ks.length + " learned",
      ),
      h(
        "div",
        { class: "bar" },
        h("i", { class: "m", style: "width:" + (o.bm / o.ks.length) * 100 + "%" }),
        h("i", { class: "s", style: "width:" + ((o.bs - o.bm) / o.ks.length) * 100 + "%" }),
      ),
    );
  };
  const groupedView = () => {
    const wrap = h("div");
    groups.forEach((g) => {
      let gm = 0;
      g.keys.forEach((k) => {
        if (mastered(S.cards[k])) gm++;
      });
      const grid = h("div", { class: "grid" });
      blocks.filter((o) => o.g === g).forEach((o) => grid.append(tile(o, false)));
      wrap.append(
        h(
          "div",
          { class: "sec" },
          h("div", { class: "sh" }, h("h3", null, g.name), h("span", null, gm + "/" + g.keys.length)),
          grid,
        ),
      );
    });
    return wrap;
  };
  if (blocks.length <= TOP_BLOCKS) sections.append(...[mixSec, groupedView()].filter(Boolean));
  else {
    /* started blocks first (most progress on top, list order breaks ties), then the next unstarted ones;
       everything else sits in the All blocks accordion */
    const cont = blocks
      .filter((o) => o.bs > 0 && o.bm < o.ks.length)
      .sort((x, y) => y.bs - x.bs || y.bm - x.bm || x.i - y.i)
      .slice(0, TOP_BLOCKS);
    const next = blocks.filter((o) => o.bs === 0).slice(0, cont.length ? TOP_NEXT : TOP_BLOCKS);
    const topSec = (title, note, list) =>
      list.length
        ? h(
            "div",
            { class: "sec" },
            h("div", { class: "sh" }, h("h3", null, title), h("span", null, note)),
            h(
              "div",
              { class: "grid" },
              list.map((o) => tile(o, true)),
            ),
          )
        : null;
    sections.append(
      ...[
        topSec("Continue", "blocks you've started", cont),
        topSec(cont.length ? "Up next" : "Start here", "next in the list", next),
      ].filter(Boolean),
    );
    if (mixSec) sections.append(mixSec);
    const det = h(
      "details",
      { class: "allblocks" },
      h("summary", null, "All blocks", h("span", null, blocks.length + " blocks")),
      groupedView(),
    );
    if (allOpen) det.setAttribute("open", "");
    det.addEventListener("toggle", () => (allOpen = det.open));
    sections.append(det);
  }
  if (!groups.length) sections.append(h("div", { class: "stat" }, "No words in this view."));

  const sn = streakNow();
  const backedWords = Object.keys(S.cards).filter((k) => ITEMS[k]).length;
  const nudge = backedWords >= 20 && (!S.lastBackup || Date.now() - S.lastBackup > 14 * 864e5);
  mount(
    h(
      "div",
      { class: "top" },
      h("h1", null, "Nihongo Blocks"),
      h(
        "div",
        { class: "streak" },
        sn ? sn + "-day streak" : "",
        h(
          "button",
          { class: "qm gear", "aria-label": "Settings", title: "Settings", onclick: () => openSettings() },
          gearIcon(),
        ),
        h(
          "button",
          {
            class: "qm",
            "aria-label": "How it works",
            title: "How it works",
            onclick: () => {
              S.ui.help = S.ui.help === false ? true : false;
              save();
              home();
            },
          },
          "?",
        ),
      ),
    ),
    flash ? h("div", { class: "flash", role: "status" }, flash) : null,
    S.ui.help !== false ? helpPanel() : null,
    h(
      "div",
      { class: "chips tools" },
      h("button", { class: "chip", onclick: () => searchScreen(LASTQ) }, "Search"),
      h("button", { class: "chip", onclick: progressScreen }, "Progress"),
    ),
    h(
      "div",
      { class: "seg" },
      ["vocab", "kanji", "kana"].map((t) =>
        h(
          "button",
          {
            class: t === type ? "on" : "",
            onclick: () => {
              S.ui.type = t;
              S.ui.mode = "default";
              save();
              home();
            },
          },
          { vocab: "Vocab", kanji: "Kanji", kana: "Kana" }[t],
        ),
      ),
    ),
    mode === "genki"
      ? null
      : h(
          "div",
          { class: "seg" },
          (type === "kana" ? KANA_SCRIPTS : LEVELS).map((l) =>
            h(
              "button",
              {
                class: l === lvl ? "on" : "",
                onclick: () => {
                  if (type === "kana") S.ui.ks = l;
                  else S.ui.lvl = l;
                  save();
                  home();
                },
              },
              l,
            ),
          ),
        ),
    h("div", { class: "lbl" }, "Group by"),
    h(
      "div",
      { class: "chips" + (type === "vocab" ? " split" : "") },
      MODES[type].flatMap(([id, name]) => [
        id === "genki" ? h("span", { class: "vr", "aria-hidden": "true" }) : null,
        h(
          "button",
          {
            class: "chip" + (id === "genki" ? " gk" : "") + (id === mode ? " on" : ""),
            title: id === "genki" ? "Study words in Genki textbook order" : null,
            onclick: () => {
              S.ui.mode = id;
              save();
              home();
            },
          },
          name,
        ),
      ]),
    ),
    MODE_NOTE[mode] ? h("div", { class: "note" }, MODE_NOTE[mode]) : null,
    mode === "genki"
      ? h(
          "label",
          { class: "note" },
          h("input", {
            type: "checkbox",
            checked: S.ui.g2 ? "" : null,
            onchange: (e) => {
              S.ui.g2 = e.target.checked;
              save();
              home();
            },
          }),
          " Show Genki II (lessons 13-23) instead",
        )
      : null,
    h(
      "div",
      { class: "stat" },
      (mode === "genki" ? "Genki " + (S.ui.g2 ? "II" : "I") : lvl) +
        ": " +
        m +
        " learned, " +
        seen +
        " started, " +
        total +
        " total",
    ),
    nudge
      ? h(
          "div",
          { class: "nudge" },
          h(
            "span",
            null,
            backedWords +
              " words of progress. " +
              (S.lastBackup
                ? "Last backup: " + new Date(S.lastBackup).toLocaleDateString() + "."
                : "Not backed up yet."),
          ),
          h(
            "button",
            {
              class: "chip",
              onclick: () => openSettings(true),
            },
            "Back up",
          ),
        )
      : null,
    h(
      "button",
      { class: "review", disabled: due ? null : "", onclick: () => startReview() },
      h("span", null, due ? "Review due cards" : "No reviews due"),
      h("span", null, due ? String(due) : ""),
    ),
    sections,
    h(
      "footer",
      null,
      "Kanji data: KANJIDIC via kanji-data (CC BY-SA). Vocab: Tanos JLPT lists via jlpt-word-list (CC BY). Word types: JMdict (CC BY-SA). Example sentences: Tatoeba (CC BY 2.0 FR). Kana sounds are computer-generated (SpeechGen, Asuka voice), not a human recording. Progress is stored on this device only.",
    ),
  );
}

function studyBlock(ks, title) {
  const t = today();
  const q = ks.filter((k) => !S.cards[k] || S.cards[k].d <= t);
  if (!q.length) {
    mount(
      h("div", { class: "row" }, h("button", { class: "back", onclick: home }, "‹ Back")),
      h(
        "div",
        { class: "done" },
        h("h2", null, "Nothing due here"),
        h("p", null, "Everything in this block is scheduled for a later review."),
        h("button", { class: "btn", onclick: () => session(shuffle(ks.slice()), title) }, "Practice anyway"),
        h("button", { class: "btn alt", onclick: home }, "Back"),
      ),
    );
    return;
  }
  session(S.ui.shuffle ? shuffle(q.slice()) : q, title);
}
/* "Trouble words": missed at least twice and not yet learned (box < 3). Graduates on its own once you learn it. */
function troubleKeys(type) {
  return Object.keys(S.cards)
    .filter((k) => ITEMS[k] && ITEMS[k].type === type && (S.cards[k].m || 0) >= 2 && !mastered(S.cards[k]))
    .sort((a, b) => S.cards[b].m - S.cards[a].m)
    .slice(0, 20);
}
function startReview() {
  session(shuffle(dueKeys()).slice(0, 40), "Review");
}

const STOP = new Set(["the", "and", "for", "with", "one's", "someone", "something", "etc", "person", "thing"]);
const tokens = (s) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z' ]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );
function shortMeaning(it) {
  if (it.type === "kana") return it.d[1];
  const raw = it.type === "kanji" ? it.d[1] : it.d[2];
  const m =
    raw
      .replace(/\([^)]*\)/g, "")
      .replace(/\s+/g, " ")
      .trim() || raw;
  const parts = m
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean);
  let out = parts[0] || m;
  if (parts[1] && (out + ", " + parts[1]).length <= 34) out += ", " + parts[1];
  return out.length > 44 ? out.slice(0, 41) + "…" : out;
}
const KRX = /[\u3400-\u9fff々]/g;
function needsReading(d) {
  if (d[1] === d[0]) return false;
  const ks = d[0].match(KRX);
  if (!ks) return false;
  if (S.ui.rd === "always") return true;
  return ks.some((c) => !mastered(S.cards["k|" + c]));
}
/* ---- kanji <-> vocab links ---- */
let KW = null; /* kanji character -> vocab keys that contain it, easiest (N5) first, then shorter words */
function wordsWith(ch) {
  if (!KW) {
    KW = {};
    const L = { N5: 0, N4: 1, N3: 2, N2: 3, N1: 4 };
    Object.keys(ITEMS)
      .filter((k) => ITEMS[k].type === "vocab")
      .sort((a, b) => L[ITEMS[a].lvl] - L[ITEMS[b].lvl] || ITEMS[a].d[0].length - ITEMS[b].d[0].length)
      .forEach((k) => {
        for (const c of new Set(ITEMS[k].d[0].match(KRX) || [])) (KW[c] = KW[c] || []).push(k);
      });
  }
  return KW[ch] || [];
}
/* the kanji inside a vocab word, marked by how well you know each one */
function kanjiChips(d) {
  const chars = [...new Set(d[0].match(KRX) || [])];
  if (!chars.length) return null;
  const chip = (c) => {
    const card = S.cards["k|" + c],
      has = !!ITEMS["k|" + c];
    const st = !has ? "na" : mastered(card) ? "on" : card ? "mid" : "new";
    const label = { on: "learned", mid: "learning", new: "not started", na: "not in the kanji lists" }[st];
    return h("span", { class: "kl " + st, title: c + ": " + label }, c, st === "on" ? h("sup", null, "✓") : null);
  };
  return h(
    "div",
    { class: "kjl" },
    h("div", { class: "kjh" }, "Kanji in this word"),
    h("div", { class: "kjr" }, chars.map(chip)),
  );
}
/* ---- example sentences (Tatoeba, CC BY 2.0 FR). Built by tools/build_sentences.py into sentences.js ---- */
const sentOf = (it) => (it.type === "vocab" && window.SENT ? window.SENT[keyOf("vocab", it.d)] : null);
function rubyNodes(markup, hs, hl) {
  /* markup uses [kanji|reading] for furigana; hs/hl mark the target word (offsets into the plain text) */
  const out = [];
  let pos = 0,
    last = 0,
    m;
  const RX = /\[([^\]|]+)((?:\|[^\]|]*)*)\]/g;
  const inHl = (a, b) => hs != null && a < hs + hl && b > hs;
  const text = (t) => {
    /* plain text, split so the part inside the highlighted range is wrapped */
    let a = pos;
    for (const ch of t) {
      const on = inHl(a, a + 1);
      const prev = out[out.length - 1];
      if (typeof prev === "object" && prev && prev.__t === on) prev.s += ch;
      else out.push({ __t: on, s: ch });
      a++;
    }
    pos += [...t].length;
  };
  while ((m = RX.exec(markup))) {
    if (m.index > last) text(markup.slice(last, m.index));
    const base = m[1],
      rd = m[2].split("|").filter(Boolean).join("");
    out.push(h("ruby", { class: inHl(pos, pos + [...base].length) ? "hl" : null }, base, h("rt", null, rd)));
    pos += [...base].length;
    last = RX.lastIndex;
  }
  if (last < markup.length) text(markup.slice(last));
  return out.map((n) => (n && n.__t !== undefined ? (n.__t ? h("span", { class: "hl" }, n.s) : n.s) : n));
}
function sentenceBlock(it) {
  const r = sentOf(it);
  if (!r) return null;
  const box = h("div", { class: "sent" + (S.ui.rd === "always" ? " rt-on" : "") });
  const tog = (cls, label, on) => {
    const b = h(
      "button",
      {
        class: "sb",
        type: "button",
        onclick: () => {
          const now = box.classList.toggle(cls);
          b.textContent = now ? on : label;
        },
      },
      box.classList.contains(cls) ? on : label,
    );
    return b;
  };
  box.append(
    h("div", { class: "kjh" }, "Example sentence"),
    h("div", { class: "sj" }, rubyNodes(r[0], r.length > 3 ? r[3] : null, r[4])),
    h("div", { class: "se" }, r[1]),
    h(
      "div",
      { class: "sbr" },
      tog("rt-on", "Show reading", "Hide reading"),
      tog("se-on", "Show translation", "Hide translation"),
    ),
    h(
      "a",
      { class: "sat", href: "https://tatoeba.org/sentences/show/" + r[2], target: "_blank", rel: "noopener" },
      "Tatoeba #" + r[2] + " · CC BY 2.0 FR",
    ),
  );
  return box;
}
function kanjiWords(ch) {
  const ks = wordsWith(ch).slice(0, 4);
  if (!ks.length) return null;
  return h(
    "div",
    { class: "kwl" },
    h("div", { class: "kjh" }, "Words with this kanji"),
    ks.map((k) => {
      const w = ITEMS[k];
      return h(
        "div",
        { class: "kw" },
        h("b", null, w.d[0]),
        w.d[1] !== w.d[0] ? h("span", { class: "kwr" }, w.d[1]) : null,
        h("span", { class: "kwm" }, shortMeaning(w)),
        h("small", null, w.lvl),
      );
    }),
  );
}
const hasRd = (d) => d[1] !== d[0] && !!d[0].match(KRX);
const POOLS = {};
function poolFor(type, pos, lvl) {
  const id = type + "|" + pos + "|" + (lvl || "");
  if (!POOLS[id])
    POOLS[id] = Object.keys(ITEMS).filter((k) => {
      const o = ITEMS[k];
      return o.type === type && (!pos || o.d[3] === pos) && (!lvl || o.lvl === lvl);
    });
  return POOLS[id];
}
const CONF = [
  "ぬめ",
  "われね",
  "るろ",
  "はほ",
  "いり",
  "さち",
  "あお",
  "まも",
  "きさ",
  "シツ",
  "ソンノ",
  "クケタ",
  "ウワフ",
  "コユ",
  "ミニ",
  "ナメ",
  "スヌ",
  "チテ",
  "マム",
];
function lookalikes(it) {
  const pre = it.d[3] === "h" ? "hi|" : "ka|";
  return CONF.filter((s) => s.includes(it.d[0]))
    .flatMap((s) => [...s])
    .filter((c) => c !== it.d[0])
    .map((c) => pre + c)
    .filter((k) => ITEMS[k]);
}
/* ---- typed answers: romaji (or kana) in, compared as kana ---- */
const R2K = (() => {
  const t = {};
  const add = (k, ...romaji) => romaji.forEach((r) => (t[r] = k));
  const V = ["a", "i", "u", "e", "o"];
  const rows = {
    "": "あいうえお",
    k: "かきくけこ",
    g: "がぎぐげご",
    s: "さしすせそ",
    z: "ざじずぜぞ",
    t: "たちつてと",
    d: "だぢづでど",
    n: "なにぬねの",
    h: "はひふへほ",
    b: "ばびぶべぼ",
    p: "ぱぴぷぺぽ",
    m: "まみむめも",
    r: "らりるれろ",
  };
  for (const c in rows) V.forEach((v, i) => add(rows[c][i], c + v));
  add("し", "shi", "si");
  add("ち", "chi", "ti", "cchi");
  add("つ", "tsu", "tu");
  add("ふ", "fu", "hu");
  add("じ", "ji", "zi");
  add("ぢ", "di");
  add("づ", "du");
  add("や", "ya");
  add("ゆ", "yu");
  add("よ", "yo");
  add("わ", "wa");
  add("を", "wo");
  add("ん", "n'", "nn", "xn");
  add("ゔ", "vu");
  add("ぁ", "xa", "la");
  add("ぃ", "xi", "li");
  add("ぅ", "xu", "lu");
  add("ぇ", "xe", "le");
  add("ぉ", "xo", "lo");
  add("ゃ", "xya", "lya");
  add("ゅ", "xyu", "lyu");
  add("ょ", "xyo", "lyo");
  add("っ", "xtu", "xtsu", "ltu", "ltsu");
  const combo = (c, ya, yu, yo, ...alt) => {
    const [a, u, o] = [ya, yu, yo];
    add(a, c + "ya");
    add(u, c + "yu");
    add(o, c + "yo");
  };
  combo("k", "きゃ", "きゅ", "きょ");
  combo("g", "ぎゃ", "ぎゅ", "ぎょ");
  combo("n", "にゃ", "にゅ", "にょ");
  combo("h", "ひゃ", "ひゅ", "ひょ");
  combo("b", "びゃ", "びゅ", "びょ");
  combo("p", "ぴゃ", "ぴゅ", "ぴょ");
  combo("m", "みゃ", "みゅ", "みょ");
  combo("r", "りゃ", "りゅ", "りょ");
  add("しゃ", "sha", "sya");
  add("しゅ", "shu", "syu");
  add("しょ", "sho", "syo");
  add("ちゃ", "cha", "tya", "cya");
  add("ちゅ", "chu", "tyu", "cyu");
  add("ちょ", "cho", "tyo", "cyo");
  add("じゃ", "ja", "jya", "zya");
  add("じゅ", "ju", "jyu", "zyu");
  add("じょ", "jo", "jyo", "zyo");
  add("ぢゃ", "dya");
  add("ぢゅ", "dyu");
  add("ぢょ", "dyo");
  add("ふぁ", "fa");
  add("ふぃ", "fi");
  add("ふぇ", "fe");
  add("ふぉ", "fo");
  add("てぃ", "thi");
  add("でぃ", "dhi");
  return t;
})();
const R_VOWEL = /[aiueo]/;
/* final=false keeps a trailing "n" or half-typed syllable as typed (for the live preview) */
function toKana(src, final) {
  const s = src.toLowerCase().replace(/\s+/g, "");
  let out = "",
    i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === "-" || c === "ー") {
      out += "ー";
      i++;
      continue;
    }
    if (!/[a-z']/.test(c)) {
      out += c;
      i++;
      continue;
    }
    if (c === "t" && s.substr(i + 1, 2) === "ch") {
      out += "っ";
      i++;
      continue;
    }
    if (c !== "n" && c !== "'" && !R_VOWEL.test(c) && s[i + 1] === c) {
      out += "っ";
      i++;
      continue;
    }
    if (c === "n") {
      const nx = s[i + 1];
      if (nx === undefined) {
        out += final ? "ん" : "n";
        i++;
        continue;
      }
      if (nx === "'") {
        out += "ん";
        i += 2;
        continue;
      }
      if (nx === "n") {
        /* "onna" = おんな (n + na); a lone "nn" (or "nn" before a consonant) = ん */
        const nn = s[i + 2];
        out += "ん";
        i += nn !== undefined && (R_VOWEL.test(nn) || nn === "y") ? 1 : 2;
        continue;
      }
      if (!R_VOWEL.test(nx) && nx !== "y") {
        out += "ん";
        i++;
        continue;
      }
    }
    let hit = null;
    for (let len = 4; len >= 1; len--) {
      const piece = s.substr(i, len);
      if (piece.length === len && R2K[piece]) {
        hit = [R2K[piece], len];
        break;
      }
    }
    if (hit) {
      out += hit[0];
      i += hit[1];
    } else {
      out += c;
      i++;
    }
  }
  return out;
}
const VOW_OF = (() => {
  const m = {};
  const set = (v, chars) => [...chars].forEach((c) => (m[c] = v));
  set("あ", "あかさたなはまやらわがざだばぱぁゃゎ");
  set("い", "いきしちにひみりぎじぢびぴぃ");
  set("う", "うくすつぬふむゆるぐずづぶぷぅゅゔ");
  set("え", "えけせてねへめれげぜでべぺぇ");
  set("お", "おこそとのほもよろをごぞどぼぽぉょ");
  return m;
})();
/* compare in one form: hiragana, long-vowel mark expanded (アパート == あぱあと), no spaces or dots */
function normKana(s) {
  s = String(s)
    .normalize("NFKC")
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s・.\-]/g, (c) => (c === "-" ? "ー" : ""))
    .replace(/ぢ/g, "じ") /* ぢ/づ sound the same as じ/ず, so either spelling is accepted */
    .replace(/づ/g, "ず");
  let out = "";
  for (const c of s) out += c === "ー" && out && VOW_OF[out[out.length - 1]] ? VOW_OF[out[out.length - 1]] : c;
  return out;
}
const PURE_KANA = /^[ぁ-んァ-ヶー]+$/;
/* Build a typed-answer spec for an item, or null when it doesn't suit typing (then it stays multiple choice). */
function typedSpec(it) {
  if (it.type === "kana") {
    const toks = it.d[1].replace(/[()]/g, " ").split(/\s+/).filter(Boolean);
    const ok = new Set([normKana(it.d[0])]);
    toks.forEach((t) => ok.add(normKana(toKana(t, true))));
    return { kind: "kana", ok, tag: "Type the sound in romaji", romaji: true };
  }
  if (it.type === "kanji") {
    const ok = new Set();
    (it.d[2] + "、" + it.d[3]).split("、").forEach((r) => {
      r = r.trim().replace(/-/g, "");
      if (!r) return;
      ok.add(normKana(r.replace(/\./g, "")));
      if (r.includes(".")) ok.add(normKana(r.split(".")[0]));
    });
    return ok.size ? { kind: "kanji", ok, tag: "Type a reading (on or kun)" } : null;
  }
  const [w, r] = it.d;
  if (w !== r) {
    if (!PURE_KANA.test(r)) return null;
    return { kind: "reading", ok: new Set([normKana(r)]), tag: "Type the reading" };
  }
  if (!PURE_KANA.test(w)) return null;
  return { kind: "word", ok: new Set([normKana(w)]), tag: "Type this word in kana" };
}
function checkTyped(spec, raw) {
  const t = normKana(toKana(raw, true));
  return spec.ok.has(t);
}

function makeChoices(k, dir) {
  const it = item(k),
    pos = it.type === "vocab" ? it.d[3] : "";
  const txtOf = (o) => (dir === "fwd" ? shortMeaning(o) : o.d[0]);
  const mk = (o) => ({
    t: txtOf(o),
    r: dir === "rev" && o.type === "vocab" && hasRd(o.d) ? o.d[1] : "",
    a: dir === "rev" && o.type === "vocab" && needsReading(o.d),
  });
  const correct = txtOf(it),
    ctok = tokens(shortMeaning(it));
  const picks = [mk(it)];
  const seen = new Set([correct]),
    picked = [];
  const pools =
    it.type === "kana"
      ? [lookalikes(it), poolFor("kana", "", it.lvl)]
      : [poolFor(it.type, pos, it.lvl), poolFor(it.type, pos, null), poolFor(it.type, "", null)];
  for (const pool of pools) {
    for (let t = 0; t < 120 && picked.length < 3 && pool.length; t++) {
      const kk = pool[Math.floor(Math.random() * pool.length)];
      if (kk === k) continue;
      const o = item(kk),
        txt = txtOf(o);
      if (seen.has(txt)) continue;
      if ([...tokens(shortMeaning(o))].some((w) => ctok.has(w))) continue;
      seen.add(txt);
      picked.push(mk(o));
    }
    if (picked.length >= 3) break;
  }
  return { opts: shuffle([...picks, ...picked]), correct };
}

/* ---- kana sounds: one short native-speaker clip per kana (hiragana and katakana share them) ---- */
const SOUND_SET = new Set(
  (self.KANA_SOUNDS || "").split(" ").filter(Boolean),
); /* kana with a clip in audio/ (audio/manifest.js) */
const soundFile = (c) => "audio/" + Array.from(c, (x) => x.codePointAt(0).toString(16)).join("-") + ".mp3";
const soundCache = new Map(); /* kana -> blob URL (fetched once, so playback never needs range requests) */
let soundEl = null;
const toHira = (c) => (c >= "\u30a1" && c <= "\u30f6" ? String.fromCharCode(c.charCodeAt(0) - 0x60) : c);
const soundOf = (it) => {
  if (it.type !== "kana") return null;
  const c = Array.from(it.d[0], toHira).join("");
  return SOUND_SET.has(c) ? c : null;
};
async function playSound(c) {
  try {
    let url = soundCache.get(c);
    if (!url) {
      const r = await fetch(soundFile(c));
      if (!r.ok) return;
      url = URL.createObjectURL(await r.blob());
      soundCache.set(c, url);
    }
    /* a fresh element per play: reusing one can go silent after the first clip in some browsers */
    if (soundEl) soundEl.pause();
    soundEl = new Audio(url);
    await soundEl.play();
  } catch (e) {
    /* autoplay blocked or offline and not cached: stay silent */
  }
}
const autoSound = () => S.ui.ksound !== false;
/* the big kana, tappable to hear it; enabled=false keeps it silent (e.g. mid-question, where it would give the answer away) */
function kanaBig(it, enabled = true) {
  const c = soundOf(it);
  if (!c) return h("div", { class: "big" }, it.d[0]);
  if (!enabled)
    return h("div", { class: "big bigtap off" }, it.d[0]); /* same height, so nothing jumps when it turns on */
  return h(
    "button",
    { class: "big bigtap", "aria-label": "Hear " + it.d[1], title: "Tap to hear it", onclick: () => playSound(c) },
    it.d[0],
  );
}

const SET = 5;
function details(it) {
  if (it.type === "kana")
    return h(
      "div",
      { class: "fc static" },
      kanaBig(it),
      h("div", { class: "rd", style: "margin-top:12px" }, it.d[1]),
      h("div", { class: "mn" }, it.d[2]),
    );
  const kanji = it.type === "kanji";
  return h(
    "div",
    { class: "fc static" },
    h("div", { class: "big" + (!kanji && it.d[0].length > 4 ? " sm" : "") }, it.d[0]),
    kanji
      ? [
          h("div", { class: "mn", style: "margin-top:14px" }, it.d[1]),
          it.d[2] ? h("div", { class: "sub" }, "on: " + it.d[2]) : null,
          it.d[3] ? h("div", { class: "sub" }, "kun: " + it.d[3]) : null,
          kanjiWords(it.d[0]),
        ]
      : [
          it.d[1] !== it.d[0] ? h("div", { class: "rd", style: "margin-top:12px" }, it.d[1]) : null,
          h("div", { class: "mn" }, it.d[2]),
          kanjiChips(it.d),
          sentenceBlock(it),
        ],
  );
}

function session(queue, title) {
  const sets = [];
  for (let i = 0; i < queue.length; i += SET) sets.push(queue.slice(i, i + SET));
  let si = -1,
    known = 0,
    again = 0;
  let learn = [],
    li = 0,
    q = [],
    setSize = 0,
    answered = 0;
  let st = null,
    timer = null;

  function nextSet() {
    si++;
    if (si >= sets.length) return finish();
    const ks = sets[si];
    learn = ks.filter((k) => !S.cards[k]);
    li = 0;
    q = shuffle(ks.slice());
    setSize = ks.length;
    answered = 0;
    if (learn.length) showLearn();
    else nextQ();
  }
  const sub = () => title + " · set " + (si + 1) + "/" + sets.length;
  const head = (right) =>
    h(
      "div",
      { class: "row" },
      h(
        "button",
        {
          class: "back",
          onclick: () => {
            clearTimeout(timer);
            home();
          },
        },
        "‹ Back",
      ),
      h("div", { class: "count" }, sub() + " · " + right),
    );

  function showLearn() {
    st = { stage: "learn" };
    const it = item(learn[li]),
      last = li === learn.length - 1;
    mount(
      head("learn " + (li + 1) + "/" + learn.length),
      h("div", { class: "newtag" }, "New " + { kanji: "kanji", kana: "kana", vocab: "word" }[it.type]),
      details(it),
      h(
        "div",
        { class: "acts" },
        li > 0
          ? h(
              "button",
              {
                onclick: () => {
                  li--;
                  showLearn();
                },
              },
              "Previous",
            )
          : null,
        h(
          "button",
          {
            class: "yes",
            onclick: () => {
              if (last) nextQ();
              else {
                li++;
                showLearn();
              }
            },
          },
          last ? "Start quiz" : "Next",
        ),
      ),
      h(
        "div",
        { class: "under" },
        h(
          "button",
          {
            class: "idk",
            title: "Counts it as learned and brings it back for review in a week",
            onclick: () => {
              /* already known: count it as learned now (first review in a week); it's still quizzed once in this set */
              S.cards[learn[li]] = { b: 3, d: today() + 7 };
              save();
              learn.splice(li, 1);
              if (!learn.length) return nextQ();
              if (li >= learn.length) li = learn.length - 1;
              showLearn();
            },
          },
          "I already know this",
        ),
      ),
    );
    if (autoSound() && soundOf(it)) playSound(soundOf(it));
  }

  function nextQ() {
    if (!q.length) return nextSet();
    const k = q[0],
      c = S.cards[k];
    st = {
      stage: "quiz",
      k,
      dir: c && c.b >= 2 ? "rev" : "fwd",
      picked: null,
      ch: makeChoices(k, c && c.b >= 2 ? "rev" : "fwd"),
    };
    /* learned items (box 3+) sometimes ask you to type the answer instead of picking it */
    if (S.ui.typed !== false && c && c.b >= 3 && Math.random() < 1 / 3) st.typed = typedSpec(item(k));
    drawQ();
  }

  function drawTyped() {
    const it = item(st.k),
      sp = st.typed,
      done = st.stage === "result";
    const kanji = it.type === "kanji";
    const prompt = h(
      "div",
      { class: "fc static short" },
      h("div", { class: "tag" }, sp.tag),
      sp.kind === "word"
        ? h("div", { class: "mn" }, shortMeaning(it))
        : [
            it.type === "kana"
              ? kanaBig(it, done)
              : h("div", { class: "big" + (!kanji && it.d[0].length > 4 ? " sm" : "") }, it.d[0]),
            sp.kind === "reading" || kanji
              ? h("div", { class: "mn", style: "margin-top:8px" }, shortMeaning(it))
              : null,
          ],
    );
    if (done) {
      mount(
        head("quiz " + Math.min(answered + 1, setSize) + "/" + setSize),
        prompt,
        h(
          "div",
          { class: "tres " + (st.ok ? "ok" : "bad") },
          st.ok ? "Correct" : st.picked == null ? "No answer" : "You typed: " + st.picked,
        ),
        st.ok
          ? null
          : [details(it), h("div", { class: "acts" }, h("button", { class: "yes", onclick: nextAfter }, "Continue"))],
      );
      return;
    }
    const prev = h("div", { class: "tprev" }, "\u00a0");
    const inp = h("input", {
      class: "tin",
      type: "text",
      autocomplete: "off",
      autocapitalize: "off",
      autocorrect: "off",
      spellcheck: "false",
      enterkeyhint: "go",
      "aria-label": sp.tag,
      placeholder: sp.romaji ? "e.g. ka" : "romaji or kana",
    });
    inp.addEventListener("input", () => {
      const v = inp.value.trim();
      prev.textContent = !sp.romaji && /[a-zA-Z]/.test(v) ? toKana(v, false) : "\u00a0";
    });
    const form = h(
      "form",
      {
        class: "tform",
        onsubmit: (e) => {
          e.preventDefault();
          const v = inp.value.trim();
          if (!v) return;
          pick(v, checkTyped(sp, v));
        },
      },
      inp,
      prev,
      h("button", { class: "btn", type: "submit" }, "Check"),
    );
    mount(
      head("quiz " + Math.min(answered + 1, setSize) + "/" + setSize),
      prompt,
      form,
      h(
        "div",
        { class: "under" },
        h(
          "button",
          {
            class: "idk",
            onclick: () => {
              st.typed = null;
              drawQ();
            },
          },
          "Use choices instead",
        ),
        h("button", { class: "idk", onclick: () => pick(null) }, "Don't know"),
      ),
    );
    inp.focus();
  }

  function drawQ() {
    if (st.typed) return drawTyped();
    const it = item(st.k),
      kanji = it.type === "kanji";
    const fwd = st.dir === "fwd",
      done = st.stage === "result";
    const ov = st.ov == null ? null : st.ov;
    const showQ = !kanji && (ov != null ? ov && hasRd(it.d) : needsReading(it.d));
    const optRd = (o) => o.r && (ov != null ? ov : o.a);
    const canToggle = fwd ? !kanji && hasRd(it.d) : st.ch.opts.some((o) => o.r);
    const anyShown = fwd ? showQ : st.ch.opts.some(optRd);
    const prompt = fwd
      ? h(
          "div",
          { class: "fc static short" },
          h("div", { class: "tag" }, it.type === "kana" ? "What sound is this?" : "What does this mean?"),
          it.type === "kana"
            ? kanaBig(it, done)
            : h("div", { class: "big" + (!kanji && it.d[0].length > 4 ? " sm" : "") }, it.d[0]),
          showQ ? h("div", { class: "rd", style: "margin-top:6px" }, it.d[1]) : null,
        )
      : h(
          "div",
          { class: "fc static short" },
          h(
            "div",
            { class: "tag" },
            it.type === "kana" ? "Which character is" : "Which " + (kanji ? "kanji" : "word") + " means",
          ),
          h("div", { class: it.type === "kana" ? "big" : "mn" }, shortMeaning(it)),
        );
    const opts = h(
      "div",
      { class: "opts" },
      st.ch.opts.map((o, i) => {
        let cls = "opt" + (fwd ? "" : " jp");
        if (done) {
          if (o.t === st.ch.correct) cls += " ok";
          else if (o.t === st.picked) cls += " bad";
        }
        return h(
          "button",
          { class: cls, disabled: done ? "" : null, onclick: () => pick(o.t) },
          h("span", { class: "n" }, String(i + 1)),
          optRd(o) ? h("span", { class: "ow" }, h("span", null, o.t), h("small", null, o.r)) : o.t,
        );
      }),
    );
    mount(
      head("quiz " + Math.min(answered + 1, setSize) + "/" + setSize),
      prompt,
      opts,
      done
        ? null
        : h(
            "div",
            { class: "under" },
            canToggle
              ? h(
                  "button",
                  {
                    class: "idk",
                    onclick: () => {
                      st.ov = !anyShown;
                      drawQ();
                    },
                  },
                  anyShown ? "Hide reading" : "Show reading",
                )
              : null,
            h("button", { class: "idk", onclick: () => pick(null) }, "Don't know"),
          ),
      done && !st.ok
        ? [details(it), h("div", { class: "acts" }, h("button", { class: "yes", onclick: nextAfter }, "Continue"))]
        : null,
    );
  }

  function pick(o, ok) {
    if (!st || st.stage !== "quiz") return;
    st.picked = o;
    st.ok = ok != null ? ok : o === st.ch.correct;
    st.stage = "result";
    const k = st.k,
      had = S.cards[k],
      c = had || { b: 0, d: today() };
    if (st.ok) {
      if (!had || had.d <= today()) {
        c.b = Math.min(5, c.b + 1);
        c.d = today() + INT[c.b];
      }
      known++;
      answered++;
    } else {
      c.b = 0;
      c.d = today();
      c.m = Math.min(99, (c.m || 0) + 1);
      again++;
    }
    S.cards[k] = c;
    bumpStreak();
    save();
    if (autoSound() && soundOf(item(k))) playSound(soundOf(item(k)));
    if (!persistAsked) {
      persistAsked = true;
      askPersist();
    }
    drawQ();
    if (st.ok) timer = setTimeout(nextAfter, 700);
  }
  function nextAfter() {
    clearTimeout(timer);
    if (!st || st.stage !== "result") return;
    const k = q.shift();
    if (!st.ok) q.splice(Math.min(2, q.length), 0, k);
    nextQ();
  }
  function finish() {
    st = null;
    mount(
      h(
        "div",
        { class: "done" },
        h("h2", null, "Session complete"),
        h("p", null, known + " correct, " + again + " missed."),
        h("button", { class: "btn", onclick: home }, "Done"),
      ),
    );
  }
  session.keys = (e) => {
    if (!st) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.repeat) return;
    if (st.stage === "quiz" && !st.typed && /^[1-4]$/.test(e.key) && st.ch.opts[+e.key - 1] !== undefined)
      pick(st.ch.opts[+e.key - 1].t);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (st.stage === "learn") {
        const last = li === learn.length - 1;
        if (last) nextQ();
        else {
          li++;
          showLearn();
        }
      } else if (st.stage === "result") nextAfter();
    }
  };
  nextSet();
}

document.addEventListener("keydown", (e) => {
  if (session.keys && document.querySelector(".count")) session.keys(e);
});

applyTheme();
home();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

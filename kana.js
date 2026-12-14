// Hiragana and katakana data, added to window.DATA before app.js runs.
// Each entry: [character, romaji, label, script ("h" or "t"), section, kind]
(function () {
  const R = [
    ["A row", "Vowels + K row", "Basic", "あいうえお", ["a", "i", "u", "e", "o"]],
    ["K row", "Vowels + K row", "Basic", "かきくけこ", ["ka", "ki", "ku", "ke", "ko"]],
    ["S row", "S + T rows", "Basic", "さしすせそ", ["sa", "shi", "su", "se", "so"]],
    ["T row", "S + T rows", "Basic", "たちつてと", ["ta", "chi", "tsu", "te", "to"]],
    ["N row", "N + H rows", "Basic", "なにぬねの", ["na", "ni", "nu", "ne", "no"]],
    ["H row", "N + H rows", "Basic", "はひふへほ", ["ha", "hi", "fu", "he", "ho"]],
    ["M row", "M + Y rows", "Basic", "まみむめも", ["ma", "mi", "mu", "me", "mo"]],
    ["Y row", "M + Y rows", "Basic", "やゆよ", ["ya", "yu", "yo"]],
    ["R row", "R + W rows", "Basic", "らりるれろ", ["ra", "ri", "ru", "re", "ro"]],
    ["W row and N", "R + W rows", "Basic", "わをん", ["wa", "wo (o)", "n"]],
    ["G row", "G + Z rows", "Dakuten and handakuten", "がぎぐげご", ["ga", "gi", "gu", "ge", "go"]],
    ["Z row", "G + Z rows", "Dakuten and handakuten", "ざじずぜぞ", ["za", "ji", "zu", "ze", "zo"]],
    ["D row", "D + B rows", "Dakuten and handakuten", "だぢづでど", ["da", "ji (di)", "zu (du)", "de", "do"]],
    ["B row", "D + B rows", "Dakuten and handakuten", "ばびぶべぼ", ["ba", "bi", "bu", "be", "bo"]],
    ["P row", "P row", "Dakuten and handakuten", "ぱぴぷぺぽ", ["pa", "pi", "pu", "pe", "po"]],
    ["KY combos", "KY, SH, CH, NY", "Combinations", ["きゃ", "きゅ", "きょ"], ["kya", "kyu", "kyo"]],
    ["SH combos", "KY, SH, CH, NY", "Combinations", ["しゃ", "しゅ", "しょ"], ["sha", "shu", "sho"]],
    ["CH combos", "KY, SH, CH, NY", "Combinations", ["ちゃ", "ちゅ", "ちょ"], ["cha", "chu", "cho"]],
    ["NY combos", "KY, SH, CH, NY", "Combinations", ["にゃ", "にゅ", "にょ"], ["nya", "nyu", "nyo"]],
    ["HY combos", "HY, MY, RY", "Combinations", ["ひゃ", "ひゅ", "ひょ"], ["hya", "hyu", "hyo"]],
    ["MY combos", "HY, MY, RY", "Combinations", ["みゃ", "みゅ", "みょ"], ["mya", "myu", "myo"]],
    ["RY combos", "HY, MY, RY", "Combinations", ["りゃ", "りゅ", "りょ"], ["rya", "ryu", "ryo"]],
    ["GY combos", "GY, J, BY, PY", "Combinations", ["ぎゃ", "ぎゅ", "ぎょ"], ["gya", "gyu", "gyo"]],
    ["J combos", "GY, J, BY, PY", "Combinations", ["じゃ", "じゅ", "じょ"], ["ja", "ju", "jo"]],
    ["BY combos", "GY, J, BY, PY", "Combinations", ["びゃ", "びゅ", "びょ"], ["bya", "byu", "byo"]],
    ["PY combos", "GY, J, BY, PY", "Combinations", ["ぴゃ", "ぴゅ", "ぴょ"], ["pya", "pyu", "pyo"]],
  ];
  const toKata = (s) => [...s].map((c) => String.fromCharCode(c.charCodeAt(0) + 0x60)).join("");
  const build = (script) => {
    const out = [];
    R.forEach(([row, section, kind, chars, romaji]) => {
      const list = Array.isArray(chars) ? chars : [...chars];
      list.forEach((ch, i) => {
        out.push([script === "Hiragana" ? ch : toKata(ch), romaji[i], script + " · " + row, script === "Hiragana" ? "h" : "t", section, kind]);
      });
    });
    return out;
  };
  window.DATA.kana = { Hiragana: build("Hiragana"), Katakana: build("Katakana") };
})();

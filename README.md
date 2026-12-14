# Nihongo Blocks

A simple, free, offline flashcard app for JLPT kanji and vocabulary (N5 to N1). No account, no ads, no server.
Progress is stored in your browser on your device. Use the backup panel in the app to save it.

## Files

- `index.html` the page shell
- `styles.css` all styling
- `app.js` all app logic (screens, quiz, spaced repetition, backup)
- `data.js` kanji and vocabulary data
- `kana.js` hiragana and katakana data (basic, dakuten/handakuten and combination sounds)
- `manifest.json`, `sw.js`, `icon*` installable-app and offline support

## Data sources and licenses

- Kanji: KANJIDIC via [davidluzgouveia/kanji-data](https://github.com/davidluzgouveia/kanji-data) (MIT code; KANJIDIC data CC BY-SA)
- Vocabulary: Tanos JLPT lists via [elzup/jlpt-word-list](https://github.com/elzup/jlpt-word-list) (MIT code; Tanos lists CC BY)
- Word types: JMdict (CC BY-SA), EDRDG

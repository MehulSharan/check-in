# 💛 Check In — a coping card game

A pattern-recognition coping card game: stars are pure score, every card is
face-up, and the winning strategy is reading the shared symptoms and matching
them with the right mix of self-care and help-seeking. Built as the playable
digital prototype for the **TLIG Board Game
2026** competition (Mental Health Toolkit 2.0, University of Nottingham
Malaysia) — the brief calls for a physical game; this demo validates the rules
and lives in the proposal as a playable link. One card database
(`js/data/cards.js`) will drive both the web demo and the printed deck.

![The board](docs/screenshots/04-round1-action.png)

**1 human vs 2 AI classmates · 3 rounds · ~6 minutes · zero installs.**

---

## ▶ Play it right now

Double-click **`index.html`**. That's it — no build step, no server, no
dependencies (the game deliberately uses classic `<script>` tags instead of ES
modules so it runs straight from `file://`).

Works on phones too: the layout switches to a touch-friendly one below 720px
(`css/mobile.css`) — swipe the symptom strip, tap cards, buttons stay pinned
to the bottom of the screen.

To host it: push to GitHub and enable GitHub Pages (see
**[PUSH_TO_GITHUB.md](PUSH_TO_GITHUB.md)**, ~3 commands).

## 🧠 The idea in 30 seconds

| | |
|---|---|
| **The board** | 5 shared **Symptom cards** are revealed over the round (3 first, then 1, then 1). Each one shows the **icons it needs** (e.g. 🏃🧠) and the **stars ⭐** it is worth — the game is **pattern recognition**: read the symptoms, match your toolkit. |
| **Your toolkit** | 6 face-up cards. **Self-Care** cards give **1 icon** of their suit. **Help-Seeking** cards give **2 icons** — reaching out goes further. 🌟 professional help counts as any suit. |
| **The score** | Count the stars of every symptom you fully cover. No maths beyond adding small numbers. |
| **The twist** | Trading a card with a classmate gives **both players +2 ⭐**. Helping someone helps you too. |

## 📜 Full rules

**Game shape:** 3 rounds; each round is deal → action → new symptom → action →
final symptom → reveal. Most stars after round 3 wins. Ties share the rank.

**Each action phase (one action per player):**
- 🔄 **Reroll** — discard & redraw up to 2 cards
- 🤝 **Offer Trade** — swap one card with any player. *Both* traders get
  +2 ⭐ for the round (stacks to +4). Initiating spends your action;
  **accepting an incoming trade is free** — accepting help never costs you.
- ⏭️ **Keep Hand** — pass

**Reveal:** pick 4 of your 6 cards. Each card goes under **one** symptom.
A symptom whose icons are all covered pays its stars. Card order never
matters; the game places your cards for the best result.

**Scoring** (`js/engine/scoring.js`):
1. Self-Care = 1 icon, Help-Seeking = 2 icons, 🌟 WILD = 2 icons of any suit
2. Each card helps one symptom only; covered symptoms pay their stars
3. Trade bonus: +2 ⭐ per trade, max 2 trades
4. `Score = symptom stars + trade stars`

### The decks

- **Shared deck — 10 Symptom cards** (S01–S10), 5 dealt per round, never
  duplicated within a round. Every card shows what it needs, its stars, a
  short tip, and a mental-health lesson shown after the reveal.
- **Toolkit deck — 24 unique cards × 2 copies = 48** (T01–T24): 14 Self-Care
  (1 icon) across BODY/MIND/SOCIAL/ACADEMIC, and 10 Help-Seeking (2 icons)
  including the WILD-suit UNM campus services (Wellbeing Office, Counselling,
  Welfare Helpline).

| Symptom | Needs | Stars |
|---|---|---|
| S01 Academic Burnout | 🏃 🧠 | ⭐⭐⭐⭐ |
| S02 Pre-Exam Panic | 🧠 🧠 | ⭐⭐⭐ |
| S03 Homesickness & Isolation | 💬 💬 | ⭐⭐⭐ |
| S04 All-Nighter Exhaustion | 🏃 🏃 | ⭐⭐⭐ |
| S05 Imposter Syndrome | 💬 📚 | ⭐⭐⭐⭐ |
| S06 Group Project Conflict | 💬 🧠 | ⭐⭐⭐ |
| S07 Emotional Bottling | any Help-Seeking card | ⭐⭐ |
| S08 Doomscrolling Fatigue | 🏃 💬 | ⭐⭐⭐ |
| S09 Financial / Life Stress | a 🌟 professional help card | ⭐⭐⭐⭐ |
| S10 Mid-Semester Slump | 📚 🏃 | ⭐⭐⭐ |

Full stats live in **`js/data/cards.js`** — the single source of truth.

### Suits

| Suit | Colour | Meaning |
|---|---|---|
| 🧠 MIND | blue | emotional & cognitive care |
| 🏃 BODY | green | physical self-care |
| 💬 SOCIAL | yellow | connection & community |
| 📚 ACADEMIC | purple | study & routine |
| 🌟 WILD | gold | professional help — **icons count as any suit** |

## ⚖️ Edge-case rulings (implemented + unit-tested)

1. Hands are fresh each round (6 new cards); old hands go to the discard pile.
2. The shared symptom deck reshuffles all 10 symptoms every round.
3. The toolkit draw pile reshuffles discards when exhausted.
4. Each card helps **one** symptom only — icons are never shared between symptoms.
5. A 🌟 WILD card's two icons can be different suits (one 🏃 + one 🧠 solves Burnout alone).
6. WILD cards are Help-Seeking cards, so they also solve S07 Emotional Bottling.
7. You must play exactly 4 cards; cards that help nothing score nothing.
8. Receiving a trade is free (no action spent); only initiating costs one.
9. Ties share a rank; no tiebreaker.

Balance decisions and the data behind them: **[BALANCE_CHANGELOG.md](BALANCE_CHANGELOG.md)**.

## 🛠 For developers

This MVP is intentionally plain so it's easy to pick up:

```
index.html          double-click to play; loads scripts in dependency order
js/config.js        tunable constants (bot names, trade chance, round count…)
js/data/cards.js    ★ the card database — all stats + effect hooks
js/engine/scoring.js  scoring pipeline (pure, deterministic)
js/engine/deck.js     decks, shuffling, unique card instances
js/engine/round.js    1-round state machine (deal → actions → reveal)
js/ai/bots.js         simple, documented bot heuristics
js/ui/render.js       DOM painters (no logic)
js/ui/animations.js   deal/flip/count-up/float-badge helpers
js/ui/tutorial.js     3-step spotlight walkthrough (localStorage-flagged)
js/main.js            flow controller wiring UI ↔ engine
tests/run.js          61 unit tests — node tests/run.js
tools/sim.js          bot-vs-bot balance simulator — node tools/sim.js [games]
docs/screenshots/     used by this README
```

**Why classic scripts, no modules?** ES modules are blocked on `file://`
URLs; classic scripts keep the demo genuinely double-clickable. Porting to
ES modules/Vite/React later only means converting the IIFEs — every file
already attaches to one namespace (`CheckIn`).

**Add a card:** copy an existing entry in `cards.js`, give it an id
(`S11…`/`T25…`), and write its hook using the documented `ctx`/`m` API at the
top of the file. The validation block at the bottom fails loudly on bad
suits/duplicates. Add a hand-computed test in `tests/run.js`, run
`node tools/sim.js 200` to see its impact, and log any value changes in
`BALANCE_CHANGELOG.md`.

**Debugging:** `CheckInDebug` is exposed on `window` while playing — inspect
`.game`, `.ui`, `.waitingForHuman` from the console. Async errors are logged
via an `unhandledrejection` listener.

**Verify changes:** `node tests/run.js` (61 tests, every card + edge cases).

### Roadmap ideas (deliberately out of MVP scope)

- sound design (WebAudio chimes for star ticks)
- mobile-first layout pass
- pass-and-play for 2–4 humans; online multiplayer
- more symptoms/toolkit cards (the hook system scales)
- print-&-play PDF generator from `cards.js` for the physical version
- i18n (English ↔ Bahasa Malaysia ↔ Mandarin)

## 📄 Credits & licence

Game design: the Check In team · Digital prototype: MVP base build, 2026.
Context: Mental Health Toolkit 2.0, TLIG Board Game 2026, University of
Nottingham Malaysia. Card content references real UNM support services.
MIT Licence — see [LICENSE](LICENSE).

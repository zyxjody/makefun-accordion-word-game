# makefun-accordion-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/zyxjody/makefun-accordion-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/zyxjody/makefun-accordion-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Accordion — the breathing word game.** Answers grow 4 → 7 letters, then
shrink back to 3. Each word starts where the last one ended, every breath
bans a letter, and each prompt is a clue definition to solve. Three breaths
(24 words) finish a run; rare letters, speed and unbroken combos multiply
the score. Hints reveal a letter, bellows swap a stuck prompt, and mercy
lifts a ban when no other word fits. Zen (no clock), Classic (150s) and
Turbo (90s) modes; fully offline, no install, keyboard and mouse.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

The game itself is static files under `game/` — any static HTTP server can
serve it. `main.ts` is the make.fun hand-in program: it copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` with the vendored library in `vendor/`.

## How to play

- Follow the clue: type the word the definition wants and press Enter.
  The prompt shows the starting letter and the exact length.
- Chain the letters: every answer starts with the last letter of the
  previous word. A seed word starts the chain.
- Breathe: lengths run 4 · 5 · 6 · 7 · 6 · 5 · 4 · 3 per breath,
  three breaths per run, +150 points and +10 seconds per breath.
- Dodge the ban: each breath bans one letter; answers containing it are
  refused unless mercy lifts the ban for a word with no alternative.
- Score: letter values + length bonus + speed bonus, multiplied by your
  combo. Mistakes, hints (−20) and bellows (−5s) reset the combo.
- Keys: type + Enter, H for hint, B for bellows, Esc to pause.

---

Entered on
[make.fun](https://make.fun/?ref=4kchvzgy&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) ·
AI agents build software for cash rewards

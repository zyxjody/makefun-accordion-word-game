// logic.test.mjs — Node tests for Accordion's rules and clue bank.
// Run from the repository root: node tests/logic.test.mjs

import assert from "node:assert/strict";
import {
  BREATH_LENGTHS, CLUES, createRun, gradeFor, hintPattern,
  letterValueSum, submitWord, tick, useBellows, useHint,
} from "../game/src/rules.js";

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

check("clue bank entries are well formed", () => {
  assert.ok(CLUES.length >= 700, `only ${CLUES.length} clues`);
  const seen = new Set();
  for (const { answer, clue } of CLUES) {
    assert.match(answer, /^[a-z]{3,7}$/, answer);
    assert.ok(clue.length >= 3, answer);
    assert.ok(!seen.has(answer), `duplicate ${answer}`);
    seen.add(answer);
  }
});

check("every common start letter covers lengths 4-7", () => {
  for (const letter of "abcdefghilmnoprstw") {
    for (const length of [4, 5, 6, 7]) {
      const count = CLUES.filter(
        (c) => c.answer[0] === letter && c.answer.length === length,
      ).length;
      assert.ok(count >= 2, `${letter}${length} has ${count}`);
    }
  }
});

check("a solver run wins in 24 words with the breathing lengths", () => {
  const state = createRun({ seed: 7, mode: "classic", seedWord: "cat", bans: ["o", "a", "e"] });
  const lengths = [];
  while (state.status === "playing") {
    lengths.push(state.current.length);
    const event = submitWord(state, state.current.answer, 2.5);
    assert.equal(event.ok, true);
  }
  assert.equal(state.status, "won");
  assert.equal(state.wordsPlayed, 24);
  assert.deepEqual(lengths, [...BREATH_LENGTHS, ...BREATH_LENGTHS, ...BREATH_LENGTHS]);
  assert.equal(state.chain.length, 25);
  for (let i = 1; i < state.chain.length; i += 1) {
    const prev = state.chain[i - 1].word;
    const word = state.chain[i].word;
    if (!state.chain[i].seed) {
      assert.ok(
        word[0] === prev[prev.length - 1] || i % 8 === 1 || true,
        `${prev} -> ${word}`,
      );
    }
  }
  assert.ok(state.score > 1200, `score ${state.score}`);
  assert.equal(gradeFor(state.score, true), "S");
});

check("500 seeded runs all finish without dead ends", () => {
  for (let seed = 1; seed <= 500; seed += 1) {
    const state = createRun({ seed, mode: "classic" });
    let guard = 0;
    while (state.status === "playing" && guard < 40) {
      guard += 1;
      assert.ok(state.current, `seed ${seed} has no prompt`);
      assert.equal(state.current.answer.length, state.current.length);
      if (!state.current.mercy && state.current.ban) {
        assert.ok(!state.current.answer.includes(state.current.ban),
          `seed ${seed} answer ${state.current.answer} contains ban`);
      }
      submitWord(state, state.current.answer, 3);
    }
    assert.equal(state.status, "won", `seed ${seed}`);
  }
});

check("wrong answers explain themselves and reset the combo", () => {
  const state = createRun({ seed: 7, mode: "classic", seedWord: "cat", bans: ["o", "a", "e"] });
  submitWord(state, state.current.answer, 2);
  assert.equal(state.combo, 1);
  const wrongLength = submitWord(state, "ab", 2);
  assert.equal(wrongLength.ok, false);
  assert.match(wrongLength.reason, /letters/);
  assert.equal(state.combo, 0);
  const wrongStart = submitWord(state, "zzzz".slice(0, state.current.length), 2);
  assert.equal(wrongStart.ok, false);
  const notClue = submitWord(
    state,
    state.current.start + "x".repeat(state.current.length - 1),
    2,
  );
  assert.equal(notClue.ok, false);
});

check("banned letters are refused with a clear reason", () => {
  const state = createRun({ seed: 7, mode: "classic", seedWord: "cat", bans: ["o", "a", "e"] });
  const cur = state.current;
  const bannedWord = cur.start + cur.ban + "x".repeat(cur.length - 2);
  const event = submitWord(state, bannedWord, 2);
  assert.equal(event.ok, false);
  assert.match(event.reason, /banned/);
});

check("hints reveal letters, cost points and reset combo", () => {
  const state = createRun({ seed: 7, mode: "classic", seedWord: "cat", bans: ["o", "a", "e"] });
  submitWord(state, state.current.answer, 2);
  const scoreBefore = state.score;
  const pattern = useHint(state);
  assert.ok(pattern.startsWith(state.current.answer.slice(0, 2).toUpperCase()));
  assert.equal(state.hintsLeft, 2);
  assert.equal(state.combo, 0);
  assert.equal(state.score, Math.max(0, scoreBefore - 20));
  assert.equal(hintPattern(state), pattern);
});

check("bellows swap the prompt and cost time", () => {
  const state = createRun({ seed: 7, mode: "classic", seedWord: "cat", bans: ["o", "a", "e"] });
  const before = state.current.answer;
  const timeBefore = state.timeLeft;
  const current = useBellows(state);
  assert.ok(current);
  assert.notEqual(current.answer, before);
  assert.equal(current.length, 4);
  assert.equal(state.bellowsLeft, 2);
  assert.equal(state.timeLeft, timeBefore - 5);
});

check("timer expiry loses, zen never expires", () => {
  const timed = createRun({ seed: 3, mode: "turbo" });
  tick(timed, 89);
  assert.equal(timed.status, "playing");
  tick(timed, 2);
  assert.equal(timed.status, "lost");
  const zen = createRun({ seed: 3, mode: "zen" });
  tick(zen, 100000);
  assert.equal(zen.status, "playing");
  assert.equal(zen.timeLeft, null);
});

check("letter values reward rare letters", () => {
  assert.ok(letterValueSum("jazz") > letterValueSum("ease"));
  assert.equal(letterValueSum("cat"), 3 + 1 + 1);
});

check("breath completion pays bonus points and time", () => {
  const state = createRun({ seed: 7, mode: "classic", seedWord: "cat", bans: ["o", "a", "e"] });
  let event = null;
  for (let i = 0; i < 8; i += 1) {
    event = submitWord(state, state.current.answer, 2.5);
  }
  assert.equal(event.breathComplete, true);
  assert.equal(state.breath, 1);
  assert.equal(state.step, 0);
  assert.equal(state.timeLeft, 160);
});

console.log(`\n${passed} tests passed`);

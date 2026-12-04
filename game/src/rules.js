// rules.js — Accordion's pure game logic: the breathing length ladder, the
// word chain, banned letters, clue picking, scoring, hints and bellows.
// No DOM here, so the same module runs in the browser and in Node tests.

import { CLUE_BANK } from "./clues.js";

export const BREATH_LENGTHS = [4, 5, 6, 7, 6, 5, 4, 3];
export const BREATH_COUNT = 3;
export const BREATH_BONUS = 150;
export const BREATH_TIME_BONUS = 10;
export const HINT_COST = 20;
export const BELLOWS_TIME_COST = 5;

export const MODES = {
  zen: { label: "Zen", seconds: null, blurb: "No clock. Breathe easy." },
  classic: { label: "Classic", seconds: 150, blurb: "150 seconds, +10s per breath." },
  turbo: { label: "Turbo", seconds: 90, blurb: "90 seconds. No dawdling." },
};

export const SEED_WORDS = [
  "cat", "sun", "map", "owl", "ant", "pig", "hen", "jam", "bus", "sky",
  "red", "top", "cup", "bed", "fig", "web", "zoo", "ice", "oak", "elm",
  "ash", "ivy", "orb", "urn", "elk", "emu", "ape", "eel", "yak", "cod",
];

export const BAN_POOL = ["o", "i", "u", "r", "s", "n", "l", "t", "a", "e"];
const FRIENDLY_STARTS = ["s", "c", "b", "m", "t", "p", "r", "l", "d", "a"];

const LETTER_VALUES = {
  a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5,
  l: 1, m: 3, n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4,
  w: 4, x: 8, y: 4, z: 10,
};

export function parseClues(bank = CLUE_BANK) {
  return bank.map((line) => {
    const split = line.indexOf("|");
    return { answer: line.slice(0, split), clue: line.slice(split + 1) };
  });
}

export const CLUES = parseClues();

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function letterValueSum(word) {
  return [...word].reduce((sum, ch) => sum + (LETTER_VALUES[ch] || 0), 0);
}

export function comboMultiplier(combo) {
  return 1 + 0.1 * Math.min(Math.max(combo - 1, 0), 10);
}

export function speedBonus(elapsedSec) {
  if (!Number.isFinite(elapsedSec) || elapsedSec < 0) return 0;
  return Math.max(0, 12 - Math.floor(elapsedSec * 2));
}

function candidatesFor(state, start, length, ban) {
  return CLUES.filter((entry) =>
    entry.answer[0] === start &&
    entry.answer.length === length &&
    !state.used.has(entry.answer) &&
    (!ban || !entry.answer.includes(ban)));
}

// Pick the next clue. If the banned letter blocks every answer for this
// chain letter and length, the ban is lifted for one word (mercy). If no
// answer exists at all for the chain letter, a second wind moves the start
// to a friendly letter instead of dead-ending the run.
export function pickClue(state, start, length, ban) {
  let pool = candidatesFor(state, start, length, ban);
  if (pool.length > 0) {
    return { entry: pool[Math.floor(state.rng() * pool.length)], mercy: false, secondWindFrom: null };
  }
  pool = candidatesFor(state, start, length, null);
  if (pool.length > 0) {
    return { entry: pool[Math.floor(state.rng() * pool.length)], mercy: true, secondWindFrom: null };
  }
  for (const friendly of shuffled(FRIENDLY_STARTS, state.rng)) {
    pool = candidatesFor(state, friendly, length, ban);
    if (pool.length > 0) {
      return { entry: pool[Math.floor(state.rng() * pool.length)], mercy: false, secondWindFrom: start };
    }
  }
  for (const friendly of FRIENDLY_STARTS) {
    pool = candidatesFor(state, friendly, length, null);
    if (pool.length > 0) {
      return { entry: pool[Math.floor(state.rng() * pool.length)], mercy: true, secondWindFrom: start };
    }
  }
  return null;
}

export function currentLength(state) {
  return BREATH_LENGTHS[state.step];
}

export function currentBan(state) {
  return state.bans[state.breath] || null;
}

function setPrompt(state) {
  const last = state.chain[state.chain.length - 1].word;
  const start = last[last.length - 1];
  const length = currentLength(state);
  const ban = currentBan(state);
  const picked = pickClue(state, start, length, ban);
  state.current = {
    answer: picked.entry.answer,
    clue: picked.entry.clue,
    start: picked.entry.answer[0],
    chainStart: start,
    length,
    ban,
    mercy: picked.mercy,
    secondWindFrom: picked.secondWindFrom,
    revealed: 0,
  };
  return state.current;
}

export function createRun(options = {}) {
  const seed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
  const rng = mulberry32(seed);
  const mode = MODES[options.mode] ? options.mode : "classic";
  const seedWord = options.seedWord ||
    SEED_WORDS[Math.floor(rng() * SEED_WORDS.length)];
  const bans = options.bans ||
    shuffled(BAN_POOL, rng).slice(0, BREATH_COUNT)
      .sort((x, y) => BAN_POOL.indexOf(x) - BAN_POOL.indexOf(y));
  const state = {
    seed,
    rng,
    mode,
    bans,
    breath: 0,
    step: 0,
    chain: [{ word: seedWord, seed: true }],
    used: new Set([seedWord]),
    score: 0,
    combo: 0,
    bestCombo: 0,
    hintsLeft: 3,
    bellowsLeft: 3,
    timeLeft: MODES[mode].seconds,
    status: "playing",
    current: null,
    lastGain: null,
    bestWord: null,
    wordsPlayed: 0,
    mercyCount: 0,
    secondWindCount: 0,
  };
  setPrompt(state);
  if (state.current.mercy) state.mercyCount += 1;
  if (state.current.secondWindFrom) state.secondWindCount += 1;
  return state;
}

function wrongReason(state, word) {
  const cur = state.current;
  if (!/^[a-z]+$/.test(word)) return "Letters only, please.";
  if (word.length !== cur.length) {
    return `This breath wants ${cur.length} letters — “${word}” has ${word.length}.`;
  }
  if (word[0] !== cur.start) {
    return `The chain says start with ${cur.start.toUpperCase()}.`;
  }
  if (cur.ban && !cur.mercy && word.includes(cur.ban)) {
    return `${cur.ban.toUpperCase()} is banned this breath.`;
  }
  if (state.used.has(word)) return "That word is already in the chain.";
  return "That is not the word the clue wants.";
}

export function submitWord(state, raw, elapsedSec = 99) {
  if (state.status !== "playing") return { ok: false, reason: "The run is over." };
  const word = String(raw || "").trim().toLowerCase();
  if (word !== state.current.answer) {
    state.combo = 0;
    return { ok: false, reason: wrongReason(state, word), word };
  }
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  const letters = letterValueSum(word);
  const lengthBonus = word.length * 2;
  const speed = speedBonus(elapsedSec);
  const multiplier = comboMultiplier(state.combo);
  const points = Math.round((letters + lengthBonus + speed) * multiplier);
  state.score += points;
  state.wordsPlayed += 1;
  state.used.add(word);
  state.chain.push({ word, points, clue: state.current.clue });
  if (!state.bestWord || points > state.bestWord.points) {
    state.bestWord = { word, points };
  }
  state.lastGain = { word, letters, lengthBonus, speed, multiplier, points };

  state.step += 1;
  let breathComplete = false;
  if (state.step >= BREATH_LENGTHS.length) {
    breathComplete = true;
    state.score += BREATH_BONUS;
    if (state.timeLeft !== null) state.timeLeft += BREATH_TIME_BONUS;
    state.breath += 1;
    state.step = 0;
    if (state.breath >= BREATH_COUNT) {
      state.status = "won";
      state.current = null;
      return { ok: true, word, points, breathComplete, won: true };
    }
  }
  setPrompt(state);
  if (state.current.mercy) state.mercyCount += 1;
  if (state.current.secondWindFrom) state.secondWindCount += 1;
  return { ok: true, word, points, breathComplete, won: false };
}

export function useHint(state) {
  if (state.status !== "playing" || state.hintsLeft <= 0) return null;
  if (state.current.revealed >= state.current.answer.length - 1) return null;
  state.hintsLeft -= 1;
  state.current.revealed += 1;
  state.combo = 0;
  state.score = Math.max(0, state.score - HINT_COST);
  return hintPattern(state);
}

export function hintPattern(state) {
  const { answer, revealed } = state.current;
  const shown = answer.slice(0, 1 + revealed).toUpperCase();
  return shown + " _".repeat(answer.length - 1 - revealed);
}

export function useBellows(state) {
  if (state.status !== "playing" || state.bellowsLeft <= 0) return null;
  const length = currentLength(state);
  const ban = currentBan(state);
  const avoid = state.current.answer;
  for (const friendly of shuffled(FRIENDLY_STARTS, state.rng)) {
    const pool = candidatesFor(state, friendly, length, ban)
      .filter((entry) => entry.answer !== avoid);
    if (pool.length > 0) {
      state.bellowsLeft -= 1;
      state.combo = 0;
      if (state.timeLeft !== null) {
        state.timeLeft = Math.max(0, state.timeLeft - BELLOWS_TIME_COST);
      }
      const entry = pool[Math.floor(state.rng() * pool.length)];
      state.current = {
        answer: entry.answer,
        clue: entry.clue,
        start: entry.answer[0],
        chainStart: state.current.chainStart,
        length,
        ban,
        mercy: false,
        secondWindFrom: null,
        viaBellows: true,
        revealed: 0,
      };
      return state.current;
    }
  }
  return null;
}

export function tick(state, dtSec) {
  if (state.status !== "playing" || state.timeLeft === null) return state.status;
  state.timeLeft = Math.max(0, state.timeLeft - dtSec);
  if (state.timeLeft <= 0) state.status = "lost";
  return state.status;
}

export function gradeFor(score, won) {
  if (won && score >= 1300) return "S";
  if (score >= 950) return "A";
  if (score >= 600) return "B";
  if (score >= 300) return "C";
  return "D";
}

export function breathDirection(step) {
  return step <= 3 ? "in" : "out";
}

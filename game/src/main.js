// main.js — Accordion's wiring: screens, input, timer, keyboard shortcuts,
// sound and the staged screenshot states. Game rules live in rules.js and
// drawing lives in render.js; this file only connects them to the page.

import {
  createRun, submitWord, tick, useBellows, useHint,
} from "./rules.js";
import { renderEnd, renderGain, renderGame } from "./render.js";
import {
  playAccept, playBreath, playError, playFanfare, playTick,
  setSoundEnabled, soundEnabled,
} from "./audio.js";
import { shotPlanFromQuery } from "./shots.js";

const $ = (id) => document.getElementById(id);
const els = {
  start: $("screen-start"), game: $("screen-game"), end: $("screen-end"),
  breath: $("stat-breath"), score: $("stat-score"), combo: $("stat-combo"),
  time: $("stat-time"), timerFill: $("timer-fill"),
  direction: $("breath-direction"), ladder: $("ladder"), banBadge: $("ban-badge"),
  chain: $("chain"), bellows: $("bellows"),
  promptMeta: $("prompt-meta"), promptClue: $("prompt-clue"),
  hintPattern: $("hint-pattern"), form: $("answer-form"), input: $("answer-input"),
  feedback: $("feedback"), gain: $("gain"),
  hintBtn: $("hint-btn"), bellowsBtn: $("bellows-btn"),
  pauseBtn: $("pause-btn"), restartBtn: $("restart-btn"),
  pauseOverlay: $("pause-overlay"), resumeBtn: $("resume-btn"),
  soundBtn: $("sound-btn"), startBtn: $("start-btn"),
  againBtn: $("again-btn"), modesBtn: $("modes-btn"),
  endGrade: $("end-grade"), endHeadline: $("end-headline"),
  endSubline: $("end-subline"), endScore: $("end-score"),
  endWords: $("end-words"), endCombo: $("end-combo"),
  endBest: $("end-best"), endChain: $("end-chain"),
};
const gameEls = {
  breath: els.breath, score: els.score, combo: els.combo, time: els.time,
  timerFill: els.timerFill, direction: els.direction, ladder: els.ladder,
  banBadge: els.banBadge, chain: els.chain, bellows: els.bellows,
  promptMeta: els.promptMeta, promptClue: els.promptClue,
  hintPattern: els.hintPattern, input: els.input,
  hintBtn: els.hintBtn, bellowsBtn: els.bellowsBtn,
};
const endEls = {
  grade: els.endGrade, headline: els.endHeadline, subline: els.endSubline,
  score: els.endScore, words: els.endWords, combo: els.endCombo,
  best: els.endBest, chain: els.endChain,
};

let mode = "classic";
let state = null;
let paused = false;
let promptStartedAt = 0;
let timerId = null;
let lastWholeSecond = null;
const shot = shotPlanFromQuery(window.location.search);

function showScreen(name) {
  els.start.hidden = name !== "start";
  els.game.hidden = name !== "game";
  els.end.hidden = name !== "end";
}

function setFeedback(text, kind = "") {
  els.feedback.textContent = text;
  els.feedback.className = `feedback ${kind}`.trim();
}

function draw(event = null) {
  if (!state) return;
  renderGame(gameEls, state);
  renderGain(els, state, event);
}

function finishRun() {
  stopTimer();
  renderEnd(endEls, state);
  showScreen("end");
  playFanfare(state.status === "won");
}

function startTimer() {
  stopTimer();
  if (shot || !state || state.timeLeft === null) return;
  lastWholeSecond = Math.ceil(state.timeLeft);
  timerId = window.setInterval(() => {
    if (paused || !state || state.status !== "playing") return;
    tick(state, 0.1);
    const whole = Math.ceil(state.timeLeft);
    if (whole !== lastWholeSecond) {
      lastWholeSecond = whole;
      if (whole <= 5 && whole > 0) playTick();
    }
    draw();
    if (state.status === "lost") {
      setFeedback("Out of breath — the clock wins this time.", "error");
      window.setTimeout(finishRun, 900);
    }
  }, 100);
}

function stopTimer() {
  if (timerId !== null) window.clearInterval(timerId);
  timerId = null;
}

function beginRun(options = {}) {
  state = createRun({ mode, ...options });
  paused = false;
  els.pauseOverlay.hidden = true;
  els.input.value = "";
  promptStartedAt = performance.now();
  const ban = state.bans[0].toUpperCase();
  setFeedback(
    `Seed word ${state.chain[0].word.toUpperCase()} — start with ` +
    `${state.current.start.toUpperCase()}. Breath 1 bans ${ban}.`,
  );
  els.gain.textContent = "";
  showScreen("game");
  draw();
  startTimer();
  els.input.focus();
}

const PRAISE = [
  "Clean squeeze.", "The bellows sing.", "Lovely chain work.",
  "Breathing beautifully.", "That word earns its place.",
];

function onSubmit(event) {
  event.preventDefault();
  if (!state || paused || state.status !== "playing") return;
  const elapsed = (performance.now() - promptStartedAt) / 1000;
  const result = submitWord(state, els.input.value, elapsed);
  if (!result.ok) {
    playError();
    setFeedback(`${result.reason} Combo reset.`, "error");
    els.input.classList.remove("shake");
    void els.input.offsetWidth;
    els.input.classList.add("shake");
    draw();
    els.input.select();
    return;
  }
  els.input.value = "";
  promptStartedAt = performance.now();
  if (result.won) {
    playBreath();
    setFeedback("Full breath! Three breaths, one unbroken chain.", "good");
    draw(result);
    window.setTimeout(finishRun, 1100);
    return;
  }
  if (result.breathComplete) {
    playBreath();
    const ban = state.bans[state.breath].toUpperCase();
    setFeedback(
      `Breath ${state.breath} complete! +150 points` +
      `${state.timeLeft === null ? "" : " and +10 seconds"}. ` +
      `Breath ${state.breath + 1} bans ${ban}.`,
      "good",
    );
  } else {
    playAccept(state.combo);
    const peak = result.word.length === 7 ? " Peak of the breath — seven letters!" : "";
    setFeedback(`${PRAISE[state.combo % PRAISE.length]}${peak}`, "good");
  }
  draw(result);
  els.input.focus();
}

function onHint() {
  if (!state || paused) return;
  const pattern = useHint(state);
  if (pattern) {
    setFeedback(`Hint: ${pattern} (−20 points, combo reset).`);
    draw();
    els.input.focus();
  }
}

function onBellows() {
  if (!state || paused) return;
  const current = useBellows(state);
  if (current) {
    promptStartedAt = performance.now();
    els.input.value = "";
    setFeedback(
      `Bellows! New prompt starting with ${current.start.toUpperCase()} ` +
      `(combo reset${state.timeLeft === null ? "" : ", −5 seconds"}).`,
    );
    draw();
    els.input.focus();
  }
}

function setPaused(value) {
  if (!state || state.status !== "playing") return;
  paused = value;
  els.pauseOverlay.hidden = !paused;
  if (!paused) {
    promptStartedAt = performance.now();
    els.input.focus();
  }
}

document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    mode = btn.dataset.mode;
    document.querySelectorAll(".mode-btn").forEach((other) =>
      other.classList.toggle("selected", other === btn));
  });
});

els.startBtn.addEventListener("click", () => beginRun());
els.againBtn.addEventListener("click", () => beginRun());
els.modesBtn.addEventListener("click", () => showScreen("start"));
els.restartBtn.addEventListener("click", () => beginRun());
els.form.addEventListener("submit", onSubmit);
els.hintBtn.addEventListener("click", onHint);
els.bellowsBtn.addEventListener("click", onBellows);
els.pauseBtn.addEventListener("click", () => setPaused(true));
els.resumeBtn.addEventListener("click", () => setPaused(false));
els.soundBtn.addEventListener("click", () => {
  const next = setSoundEnabled(!soundEnabled());
  els.soundBtn.textContent = next ? "Sound on" : "Sound off";
  els.soundBtn.setAttribute("aria-pressed", String(next));
});

els.input.addEventListener("input", () => {
  if (!state || !state.current) return;
  const value = els.input.value.trim().toLowerCase();
  const cur = state.current;
  const bad = value.length > 0 && (
    value.length > cur.length ||
    value[0] !== cur.start ||
    (!cur.mercy && cur.ban && value.includes(cur.ban))
  );
  els.input.classList.toggle("bad", bad);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setPaused(!paused);
    return;
  }
  if (!state || paused || state.status !== "playing") return;
  if (els.input.value.length > 0) return;
  if (event.key.toLowerCase() === "h") { event.preventDefault(); onHint(); }
  if (event.key.toLowerCase() === "b") { event.preventDefault(); onBellows(); }
});

function applyShot(plan) {
  if (plan.screen === "start") {
    showScreen("start");
    return;
  }
  mode = plan.mode;
  state = createRun({
    mode: plan.mode, seed: plan.seed, seedWord: plan.seedWord, bans: plan.bans,
  });
  let lastEvent = null;
  for (let i = 0; i < plan.playWords && state.status === "playing"; i += 1) {
    lastEvent = submitWord(state, state.current.answer, plan.elapsedSec);
  }
  if (state.timeLeft !== null && plan.timeLeft !== undefined) {
    state.timeLeft = plan.timeLeft;
  }
  if (plan.screen === "end") {
    renderEnd(endEls, state);
    showScreen("end");
    return;
  }
  showScreen("game");
  draw(lastEvent);
  setFeedback(plan.feedback, "good");
  if (plan.inputPrefix > 0 && state.current) {
    els.input.value = state.current.answer.slice(0, plan.inputPrefix).toUpperCase();
  }
}

const params = new URLSearchParams(window.location.search);
if (shot) {
  applyShot(shot);
} else if (params.has("seed")) {
  if (params.has("mode")) mode = params.get("mode");
  beginRun({ seed: Number(params.get("seed")) || 1 });
} else {
  showScreen("start");
}

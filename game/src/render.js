// render.js — draws Accordion's screens from game state: stats, the length
// ladder, the word chain, the clue prompt, feedback and the end screen.

import {
  BREATH_COUNT, BREATH_LENGTHS, MODES, breathDirection,
  comboMultiplier, currentBan, gradeFor, hintPattern,
} from "./rules.js";

export function formatTime(seconds) {
  if (seconds === null) return "∞";
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function pill(word, className = "", points = null) {
  const el = document.createElement("span");
  el.className = `pill ${className}`.trim();
  el.textContent = word.toUpperCase();
  if (points !== null) {
    const small = document.createElement("small");
    small.textContent = `+${points}`;
    el.append(small);
  }
  return el;
}

export function renderChain(container, state, latestIndex = -1) {
  container.replaceChildren();
  state.chain.forEach((entry, index) => {
    if (index > 0) {
      const arrow = document.createElement("span");
      arrow.className = "arrow";
      arrow.textContent = "→";
      container.append(arrow);
    }
    const classes = [
      entry.seed ? "seed" : "",
      index === latestIndex ? "latest" : "",
    ].join(" ").trim();
    container.append(pill(entry.word, classes, entry.seed ? null : entry.points));
  });
}

export function renderLadder(listEl, state) {
  listEl.replaceChildren();
  BREATH_LENGTHS.forEach((length, index) => {
    const li = document.createElement("li");
    li.textContent = String(length);
    if (index < state.step) li.className = "done";
    if (index === state.step && state.status === "playing") li.className = "now";
    listEl.append(li);
  });
}

export function renderGame(els, state) {
  els.breath.textContent = `${Math.min(state.breath + 1, BREATH_COUNT)} / ${BREATH_COUNT}`;
  els.score.textContent = String(state.score);
  els.combo.textContent = `×${comboMultiplier(Math.max(state.combo, 1)).toFixed(1)}` +
    (state.combo > 1 ? ` · ${state.combo} streak` : "");
  els.time.textContent = formatTime(state.timeLeft);
  const total = MODES[state.mode].seconds;
  const fraction = total === null ? 1 : Math.max(0, state.timeLeft / total);
  els.timerFill.style.width = `${fraction * 100}%`;
  els.timerFill.classList.toggle("low", state.timeLeft !== null && state.timeLeft <= 15);

  els.direction.textContent = state.status === "playing"
    ? (breathDirection(state.step) === "in" ? "Breathing in…" : "Breathing out…")
    : "";
  renderLadder(els.ladder, state);

  const ban = currentBan(state);
  els.banBadge.textContent = ban ? `No ${ban.toUpperCase()}` : "No ban";
  els.banBadge.style.visibility = ban ? "visible" : "hidden";

  renderChain(els.chain, state, state.chain.length - 1);

  if (state.current) {
    const cur = state.current;
    els.bellows.style.width = `${180 + cur.length * 72}px`;
    els.promptMeta.innerHTML =
      `Start with <span class="start-letter">${cur.start.toUpperCase()}</span>` +
      ` · ${cur.length} letters` +
      (cur.mercy ? ` · mercy: ban lifted` : "") +
      (cur.secondWindFrom ? ` · second wind` : "");
    els.promptClue.textContent = `“${cur.clue}”`;
    els.hintPattern.textContent = cur.revealed > 0 ? hintPattern(state) : "";
    els.input.maxLength = cur.length + 4;
    els.input.placeholder = `${cur.start.toUpperCase()}${"·".repeat(cur.length - 1)}`;
  }

  els.hintBtn.textContent = `Hint · ${state.hintsLeft} left (−20)`;
  els.hintBtn.disabled = state.hintsLeft <= 0 || state.status !== "playing";
  els.bellowsBtn.textContent = state.timeLeft === null
    ? `Bellows · ${state.bellowsLeft} left`
    : `Bellows · ${state.bellowsLeft} left (−5s)`;
  els.bellowsBtn.disabled = state.bellowsLeft <= 0 || state.status !== "playing";
}

export function renderGain(els, state, event) {
  if (!event || !event.ok || !state.lastGain) {
    els.gain.textContent = "";
    return;
  }
  const g = state.lastGain;
  els.gain.innerHTML =
    `<strong>${g.word.toUpperCase()} +${g.points}</strong> · letters ${g.letters}` +
    ` + length ${g.lengthBonus} + speed ${g.speed}, combo ×${g.multiplier.toFixed(1)}` +
    (event.breathComplete ? ` · breath complete +150${state.timeLeft === null ? "" : " and +10s"}` : "");
}

export function renderEnd(els, state) {
  const won = state.status === "won";
  els.grade.textContent = gradeFor(state.score, won);
  els.headline.textContent = won ? "Full breath!" : "Out of breath";
  els.subline.textContent = won
    ? "You finished all three breaths — the accordion closes with a flourish."
    : `The clock ran out on breath ${Math.min(state.breath + 1, BREATH_COUNT)} of ${BREATH_COUNT}. The chain still counts.`;
  els.score.textContent = String(state.score);
  els.words.textContent = String(state.wordsPlayed);
  els.combo.textContent = state.bestCombo > 0 ? `${state.bestCombo} words` : "—";
  els.best.textContent = state.bestWord
    ? `${state.bestWord.word.toUpperCase()} +${state.bestWord.points}` : "—";
  renderChain(els.chain, state);
}

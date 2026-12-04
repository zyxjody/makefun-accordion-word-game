// audio.js — tiny synthesized sound effects with WebAudio. No audio files:
// every blip is an oscillator envelope, created lazily on first use so the
// browser's autoplay rules are respected.

let context = null;
let enabled = true;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === "suspended") context.resume();
  return context;
}

function tone(freq, startOffset, duration, type = "sine", volume = 0.12) {
  const ctx = ensureContext();
  if (!ctx || !enabled) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function setSoundEnabled(value) {
  enabled = Boolean(value);
  return enabled;
}

export function soundEnabled() {
  return enabled;
}

export function playAccept(combo = 1) {
  const base = 440 + Math.min(combo, 10) * 30;
  tone(base, 0, 0.14, "triangle");
  tone(base * 1.5, 0.07, 0.16, "triangle");
}

export function playError() {
  tone(160, 0, 0.18, "sawtooth", 0.06);
  tone(120, 0.08, 0.2, "sawtooth", 0.06);
}

export function playBreath() {
  [523, 659, 784, 1047].forEach((freq, i) => tone(freq, i * 0.09, 0.22, "triangle"));
}

export function playTick() {
  tone(880, 0, 0.06, "square", 0.04);
}

export function playFanfare(won) {
  const notes = won ? [523, 659, 784, 1047, 1319] : [392, 330, 262];
  notes.forEach((freq, i) => tone(freq, i * 0.13, 0.3, "triangle"));
}

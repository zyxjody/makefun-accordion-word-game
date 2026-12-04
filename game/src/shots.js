// shots.js — staged screenshot states. Each plan starts a real run with a
// fixed seed and plays real answers through the normal rules, so screenshots
// show states a player can actually reach: the how-to screen, a mid-run
// cover, the moment a breath completes, and the final results.

export const SHOT_PLANS = {
  howto: { screen: "start" },
  cover: {
    screen: "game",
    seed: 7,
    seedWord: "cat",
    bans: ["o", "a", "e"],
    mode: "classic",
    playWords: 13,
    elapsedSec: 2.5,
    timeLeft: 97,
    inputPrefix: 3,
    feedback: "Eclipse, effort — the chain is singing. Keep it breathing.",
  },
  feedback: {
    screen: "game",
    seed: 7,
    seedWord: "cat",
    bans: ["o", "a", "e"],
    mode: "classic",
    playWords: 8,
    elapsedSec: 2.5,
    timeLeft: 128,
    inputPrefix: 0,
    feedback: "Breath 1 complete! +150 points and +10 seconds. Breath 2 bans A.",
  },
  end: {
    screen: "end",
    seed: 7,
    seedWord: "cat",
    bans: ["o", "a", "e"],
    mode: "classic",
    playWords: 24,
    elapsedSec: 2.5,
    timeLeft: 41,
    inputPrefix: 0,
    feedback: "",
  },
};

export function shotPlanFromQuery(search) {
  const params = new URLSearchParams(search);
  const name = params.get("shot");
  return name && SHOT_PLANS[name] ? { name, ...SHOT_PLANS[name] } : null;
}

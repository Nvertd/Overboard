// What makes a bot good or bad, as sliders the host can move. The difficulty levels are presets.
// Each trait: [lowest, highest, step].
export const TRAITS = {
  memory: [0, 100, 5], //  how much of what has been seen it counts when judging what is left
  odds: [0, 100, 5], //    how exactly it weighs the risk of a bust
  ahead: [1, 3, 1], //     how many cards ahead it thinks
  aim: [0, 100, 5], //     how often it looks over the whole table before hitting or stealing
  habit: [0, 100, 5], //   how often its personality wins over good sense
  pace: [1, 5, 1], //      how quickly it moves; does not change how well it plays, so no level sets it
};
export const PACE = 3; // what a new room starts with
export const PRESETS = {
  1: { memory: 0, odds: 20, ahead: 1, aim: 20, habit: 80 },
  2: { memory: 25, odds: 45, ahead: 1, aim: 45, habit: 60 },
  3: { memory: 50, odds: 65, ahead: 1, aim: 70, habit: 40 },
  4: { memory: 80, odds: 85, ahead: 2, aim: 90, habit: 20 },
  5: { memory: 100, odds: 100, ahead: 3, aim: 100, habit: 0 },
};
// The level these traits belong to, or null for a mix of the host's own.
export const levelOf = traits => Number(Object.keys(PRESETS).find(l => Object.keys(PRESETS[l]).every(k => PRESETS[l][k] === traits[k]))) || null;
export const validTrait = (key, value) => {
  if (!Object.hasOwn(TRAITS, key) || !Number.isInteger(value)) return false;
  const [low, high, step] = TRAITS[key];
  return value >= low && value <= high && (value - low) % step === 0;
};

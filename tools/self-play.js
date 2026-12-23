// Bots playing each other: how the levels compare, and how strong each captain is.
// node tools/self-play.js [games]
import * as G from '../docs/game.js';
import { PRESETS } from '../docs/traits.js';
import { think, newMind, pickCaptain, STYLES } from '../worker/bot.js';

const games = Number(process.argv[2]) || 400, styles = Object.keys(STYLES);
export function playOut(traits, captains, minds = traits.map(() => newMind(styles[Math.floor(Math.random() * 3)]))) {
  const g = G.newGame(traits.map((_, i) => 'p' + i), Math.floor(Math.random() * traits.length), 1, { captains });
  if (captains) g.seats.forEach((s, i) => { const c = pickCaptain(g, i, traits[i]); G.choose(g, s.id, c.captain, c.target); });
  while (g.phase !== 'over') {
    if (!G.waitsForPlayer(g)) { G.next(g); continue; }
    const { id } = g.seats[g.turn], { move } = think(g, traits[g.turn], minds[g.turn]);
    if (!(move.t === 'draw' ? G.draw(g, id) : move.t === 'stash' ? G.stash(g, id) : G.pick(g, id, move))) throw new Error('refused ' + JSON.stringify(move));
  }
  return g;
}
for (let l = 2; l <= 5; l++) for (const n of [2, 4]) {
  let won = 0;
  for (let i = 0; i < games; i++) {
    const g = playOut(Array.from({ length: n }, (_, k) => PRESETS[(k + i) % 2 ? l : l - 1]), true);
    won += g.winners.filter(k => (k + i) % 2).length / g.winners.length;
  }
  console.log(`level ${l} against ${l - 1}, ${n} players: wins ${(won / games * 100).toFixed(0)}%`);
}
for (const [a, b] of [[5, 1]]) {
  let won = 0;
  for (let i = 0; i < games; i++) { const g = playOut([0, 1].map(k => PRESETS[(k + i) % 2 ? a : b]), true); won += g.winners.filter(k => (k + i) % 2).length / g.winners.length; }
  console.log(`level ${a} against ${b}: wins ${(won / games * 100).toFixed(0)}%`);
}
const tally = {};
let points = 0, busts = 0;
for (let i = 0; i < games; i++) {
  const g = playOut([4, 4, 4].map(l => PRESETS[l]), true);
  points += Math.max(...g.scores) / games;
  g.seats.forEach((s, k) => { const x = tally[s.captain] ??= [0, 0]; x[0]++; x[1] += g.winners.includes(k) / g.winners.length; });
}
console.log('winning score', points.toFixed(1));
console.log(Object.entries(tally).map(([k, [n, w]]) => [k, (w / n * 100).toFixed(0) + '% of ' + n]).sort((a, b) => parseInt(b[1]) - parseInt(a[1])).join('\n'));

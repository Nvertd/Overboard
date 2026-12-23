// Chooses a bot's moves. How well it plays depends on its traits (docs/traits.js), which are the
// limits people have: what they remember of the cards gone by, how well they judge a risk, how far
// they think ahead, and habits. A bot sees what everyone sees and never looks into the deck, except
// at cards the spyglass has shown.
import { SUITS, ANCHOR, HOOK, CANNON, KEY, CHEST, MAP, SPYGLASS, SWORD, KRAKEN, MERMAID, suit, worth, decksFor, scoreOf, countOf, options, canDraw, canStash } from '../docs/game.js';

const PACE = [0, 2, 1.4, 1, .65, .3];
// Personalities, never shown to players.
export const STYLES = {
  greedy: 'always wants one more card',
  cautious: 'stashes early',
  vengeful: 'goes after whoever hit it last',
};
export const newMind = style => ({ style });

const DEPTH = .45; // points for a card that is not on top: it is there when the top one is hit
// Rough strength of each captain, from bots playing each other.
export const CAPTAIN_WORTH = { legend: 5, sweetheart: 4, pickpocket: 4, goldnose: 6, chartmaster: 5, broadside: 5, magpie: 5, powder: 4, eagle: 5, duelist: 4, guard: 6, pincher: 4, twohooks: 4, harbor: 6, tamer: 5, bait: 4, davy: 7 };

const PUSH = .8; // points for going on: the next cards would be someone else's

const sum = a => a.reduce((x, y) => x + y, 0);
const chance = percent => Math.random() * 100 < percent;

// A player's stash as the points on top of each suit, and the cards below.
const stashValue = s => scoreOf(s) + DEPTH * (countOf(s) - s.bank.filter(b => b.length).length);
// What a player loses with the top card of a stack, or with all of it.
function loss(s, k, all) {
  const b = s.bank[k];
  return worth(s, b[0]) - (all || !b[1] ? 0 : worth(s, b[1])) + DEPTH * (all ? b.length - 1 : b[1] !== undefined ? 1 : 0);
}

export function think(g, T, mind = newMind()) {
  const me = g.seats[g.turn], style = chance(T.habit) ? mind.style : null;
  const pause = (weight = 0) => Math.round(PACE[T.pace ?? 3] * (650 + Math.random() * 500 + weight * 900));
  const v = judge(g, T, style);

  if (g.stage === 'act') {
    if (!canStash(g)) return { move: { t: 'draw' }, ms: pause() };
    if (!canDraw(g)) return { move: { t: 'stash' }, ms: pause() };
    const now = v.stash(v.row), go = v.drawing(v.row, 0, T.ahead);
    // A close call takes people longer.
    return { move: { t: go + PUSH > now ? 'draw' : 'stash' }, ms: pause(Math.max(0, 1 - Math.abs(go - now) / 5)) };
  }
  const all = options(g), { kind } = g.ask;
  // Someone who doesn't look around sees only some of the choices.
  let seen = kind === 'map' || chance(T.aim) ? all : all.filter(() => Math.random() < .4);
  if (!seen.length) seen = [all[Math.floor(Math.random() * all.length)]];
  const grudge = o => (style === 'vengeful' && me.hitBy && g.seats[o.seat]?.id === me.hitBy ? 6 : 0);
  const rate = o => {
    const from = g.seats[o.seat];
    if (kind === 'map') return v.entering(o.card);
    if (kind === 'rob') return sum(from.bank.map((b, k) => (b.length ? loss(from, k, true) : 0))) / countOf(from) * Math.min(g.bonus, countOf(from)) * v.harm(o.seat) + grudge(o);
    const card = from.bank[o.suit][0];
    if (kind === 'misfire') return -loss(me, o.suit);
    if (kind === 'cannon') return loss(from, o.suit, me.captain === 'broadside') * v.harm(o.seat) + grudge(o) + (me.captain === 'magpie' ? v.gain([card]) : 0);
    if (kind === 'hook') return v.entering(card, true);
    return v.entering(card) + loss(from, o.suit) * v.harm(o.seat) + grudge(o);
  };
  const best = seen.map(o => ({ o, n: rate(o) })).sort((a, b) => b.n - a.n)[0];
  return { move: { t: 'pick', ...best.o }, ms: pause(.5) };
}

// Everything needed to weigh one turn.
function judge(g, T, style) {
  const me = g.seats[g.turn], rivals = g.seats.map((s, i) => ({ s, i, score: scoreOf(s) })).filter(x => x.i !== g.turn);
  const lead = Math.max(...rivals.map(x => x.score));
  // How much another player's loss is worth to us: most against whoever is ahead.
  const harm = i => (rivals.length === 1 ? .9 : scoreOf(g.seats[i]) >= lead ? .55 : .25);

  // What may come next, by suit: the chance, and the average points.
  const size = decksFor(g.seats.length), left = SUITS.map(() => 6 * size), points = SUITS.map((_, k) => (k === MERMAID ? 6.5 : 4.5));
  const gone = [...g.sea, ...g.seats.flatMap(s => s.bank.flat()), ...g.row.map(x => x.c)];
  for (const c of gone) left[suit(c)]--;
  const total = sum(left) || 1, m = T.memory / 100, flat = 1 / SUITS.length;
  let p = left.map(n => m * n / total + (1 - m) * flat);
  // Rough judgment: the feeling for the odds is off by some, for this one decision.
  const off = 1 + (1 - T.odds / 100) * (Math.random() * 2 - 1);
  const known = g.peek || (g.seen && chance(T.memory)) ? g.deck.slice(-Math.max(g.peek, 1)).reverse() : [];

  const bankOf = k => me.bank[k];
  const gain = cards => { // points these cards add to our stash
    const top = SUITS.map((_, k) => (bankOf(k).length ? worth(me, bankOf(k)[0]) : 0));
    let n = 0;
    for (const c of cards) {
      const k = suit(c), w = worth(me, c);
      n += w > top[k] ? w - top[k] + (top[k] ? DEPTH : 0) : DEPTH;
      top[k] = Math.max(top[k], w);
    }
    return n;
  };
  const seaCards = g.sea.length ? gain(g.sea.slice(0, 40)) / Math.min(40, g.sea.length) : 0;
  const fewer = n => Math.min(n * (me.captain === 'goldnose' ? 2 : 1), g.sea.length);
  // The haul while thinking: { cards, suits, base: lost from our own stash already }.
  const row = { cards: g.row.map(x => x.c), extra: 0, need: g.need };
  const suits = r => new Set(r.cards.map(suit));
  const stash = r => {
    const k = suits(r);
    return gain(r.cards) + r.extra + (k.has(KEY) && k.has(CHEST) ? (me.captain === 'pickpocket' ? r.cards.length * 2.5 : fewer(r.cards.length) * Math.max(.6, seaCards * .7)) : 0);
  };
  const busted = r => { // what is left after a bust
    const a = r.cards.findIndex(c => suit(c) === ANCHOR), end = a < 0 ? 0 : me.captain === 'harbor' ? a + 3 : a;
    const kept = gain(r.cards.slice(0, end)) + r.extra;
    const lost = stash(r) - kept;
    return kept + (style === 'greedy' ? lost * .4 : style === 'cautious' ? -lost * .8 : 0) - (g.seats.some(s => s.captain === 'davy' && s.target === g.turn) ? lost * .4 : 0);
  };
  // What an ability is worth by itself, before we know the details.
  const cannon = Math.max(0, ...rivals.flatMap(x => x.s.bank.map((b, k) => (b.length ? loss(x.s, k, me.captain === 'broadside') * harm(x.i) : 0))));
  const sword = Math.max(0, ...rivals.flatMap(x => x.s.bank.map((b, k) => (b.length && (!bankOf(k).length || me.captain === 'duelist') ? loss(x.s, k) * harm(x.i) + gain([b[0]]) * .8 : 0))));
  const ability = k => (k === CANNON ? (rivals.some(x => x.s.captain === 'powder') ? -2 : cannon) : k === SWORD ? (rivals.some(x => x.s.captain === 'guard') ? 0 : sword) : k === MAP ? 2.5 : k === SPYGLASS ? 1.5 : k === HOOK ? .5 : 0);
  const add = (r, c) => {
    const k = suit(c);
    return { cards: [...r.cards, c], extra: r.extra + ability(k), need: k === KRAKEN ? (rivals.some(x => x.s.captain === 'bait') ? 4 : 2) : Math.max(0, r.need - 1) };
  };
  // A card that stands for its suit's average.
  const typical = SUITS.map((_, k) => k * 6 + 3);
  const straight = k => (k === MERMAID && me.captain === 'sweetheart') || (k === KRAKEN && me.captain === 'tamer');
  const position = (r, i, depth) => {
    if (i >= g.deck.length) return stash(r);
    if (r.need) return depth > 0 ? drawing(r, i, depth) : forced(r);
    return depth > 0 ? Math.max(stash(r), drawing(r, i, depth)) : stash(r);
  };
  // Cards a kraken still demands, further ahead than it thinks through.
  const forced = r => {
    const have = suits(r);
    let q = sum(SUITS.map((_, k) => (have.has(k) ? p[k] : 0))) * off, ok = 1;
    for (let i = 0; i < r.need; i++, q += .1) ok *= Math.max(0, 1 - q);
    return ok * (stash(r) + 3 * r.need) + (1 - ok) * busted(r);
  };
  // The value of drawing the i-th card from here.
  const drawing = (r, i, depth) => {
    const have = suits(r);
    if (known[i] !== undefined) {
      const c = known[i], k = suit(c);
      return straight(k) ? gain([c]) + position(r, i + 1, depth - 1) : have.has(k) ? busted(r) : position(add(r, c), i + 1, depth - 1);
    }
    const risk = Math.min(1, sum(SUITS.map((_, k) => (have.has(k) && !straight(k) ? p[k] : 0))) * off), safe = SUITS.map((_, k) => (have.has(k) && !straight(k) ? 0 : p[k])), all = sum(safe) || 1;
    let n = risk * (risk ? busted(r) : 0);
    for (let k = 0; k < SUITS.length; k++) {
      if (!safe[k]) continue;
      const share = (1 - risk) * safe[k] / all, c = typical[k];
      n += share * (straight(k) ? gain([c]) + position(r, i + 1, depth - 1) : position(add(r, c), i + 1, depth - 1));
    }
    return n;
  };
  // A card that comes into the haul from elsewhere. ours: from our own stash, so it can be lost.
  const entering = (c, ours) => {
    const k = suit(c), bill = ours ? loss(me, k) : 0;
    if (suits(row).has(k)) return busted(row) - bill;
    const r = add(row, c);
    return position(r, 0, Math.min(2, T.ahead)) - bill;
  };
  return { row, stash, drawing, entering, harm, gain };
}

// Which captain to take, and whose busts to wait for.
export function pickCaptain(g, at, T) {
  const s = g.seats[at], noise = () => (Math.random() - .5) * 8 * (1 - T.aim / 100);
  const [captain] = s.offer.map(c => [c, CAPTAIN_WORTH[c] + noise()]).sort((a, b) => b[1] - a[1])[0];
  return { captain, target: (at + 1 + Math.floor(Math.random() * (g.seats.length - 1))) % g.seats.length };
}

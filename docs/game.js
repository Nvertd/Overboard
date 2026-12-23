// The rules, as plain functions on a plain object. Nothing here knows about the page or the server.
// Drawing a card is a chain of small steps, so that everyone can watch each one: draw() or pick()
// starts it, and next() carries it on until somebody has to decide something.
export const MIN_PLAYERS = 2, MAX_PLAYERS = 6;

// ---- Cards -----------------------------------------------------------------
export const SUITS = ['anchor', 'hook', 'cannon', 'key', 'chest', 'map', 'spyglass', 'sword', 'kraken', 'mermaid'];
export const [ANCHOR, HOOK, CANNON, KEY, CHEST, MAP, SPYGLASS, SWORD, KRAKEN, MERMAID] = SUITS.keys();
// Six cards a suit, worth 2 to 7, or 4 to 9 for mermaids. The second deck's ids start at 60.
export const suit = id => Math.floor(id % 60 / 6);
export const value = id => id % 6 + (suit(id) === MERMAID ? 4 : 2);
export const decksFor = players => (players > 4 ? 2 : 1);

// ---- Captains --------------------------------------------------------------
// Each player has one for the whole game. The value is the suit it is about, for its icon.
export const CAPTAINS = {
  legend: MERMAID, //    mermaids are worth 5 more
  sweetheart: MERMAID, // mermaids drawn from the deck go straight to the stash
  pickpocket: KEY, //    the bonus comes from an opponent's stash
  goldnose: CHEST, //    twice the bonus
  chartmaster: MAP, //   picks from everything in the sea
  broadside: CANNON, //  sinks a whole stack
  magpie: CANNON, //     keeps what the cannon hits
  powder: CANNON, //     opponents' cannons hit themselves
  eagle: SPYGLASS, //    sees three cards
  duelist: SWORD, //     may steal suits they already have
  guard: SWORD, //       opponents' swords can only take krakens
  pincher: HOOK, //      a hook and its card survive a bust
  twohooks: HOOK, //     plays two cards
  harbor: ANCHOR, //     the anchor and the next two cards are safe too
  tamer: KRAKEN, //      krakens drawn from the deck go straight to the stash
  bait: KRAKEN, //       opponents' krakens demand four cards
  davy: ANCHOR, //       gets what one chosen opponent loses in a bust
};

const rnd = n => Math.floor(Math.random() * n);
export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---- Setup -----------------------------------------------------------------
// bank: ten stacks, one a suit, each with its highest card first. sea: the discard pile.
// deck: the next card is the last one. row: the haul, { c, from, safe }.
export function newGame(ids, start = 0, no = 1, { captains = false } = {}) {
  const cards = Array.from({ length: 60 * decksFor(ids.length) }, (_, i) => i);
  const g = {
    no, phase: captains ? 'captains' : 'play', turn: start,
    // The lowest card of every suit starts in the sea.
    deck: shuffle(cards.filter(c => c % 6)), sea: shuffle(cards.filter(c => c % 6 === 0)),
    seats: ids.map(id => ({ id, captain: null, bank: SUITS.map(() => []) })),
    winners: null, scores: null,
  };
  if (captains) {
    const all = shuffle(Object.keys(CAPTAINS));
    g.seats.forEach((s, i) => { s.offer = all.slice(i * 2, i * 2 + 2); });
  }
  beginTurn(g);
  return g;
}
function beginTurn(g) {
  // stage: act (draw or stash), ask (a choice, see options), and four that go on by themselves:
  // drawn, bust, stashed, bonus.
  Object.assign(g, { stage: 'act', row: [], need: 0, hooks: 0, ask: null, drew: false, peek: 0, last: null, bonus: 0 });
  g.seen ??= 0; // how many cards on top of the deck people have seen, in this turn or before
}
// Everyone chooses one of two captains at the same time. target: whose busts Davy Jones waits for.
export function choose(g, id, captain, target) {
  const at = g.seats.findIndex(s => s.id === id), s = g.seats[at];
  if (g.phase !== 'captains' || !s || s.captain || !s.offer.includes(captain)) return false;
  if (captain === 'davy') {
    if (g.seats.length === 2) target = 1 - at;
    if (!Number.isInteger(target) || !g.seats[target] || target === at) return false;
    s.target = target;
  }
  s.captain = captain;
  if (g.seats.every(x => x.captain)) {
    g.phase = 'play';
    for (const x of g.seats) delete x.offer;
  }
  return true;
}

// ---- Looking at the table --------------------------------------------------
export const tops = s => s.bank.filter(b => b.length).map(b => b[0]);
export const countOf = s => s.bank.reduce((n, b) => n + b.length, 0);
export const worth = (s, c) => value(c) + (s.captain === 'legend' && suit(c) === MERMAID ? 5 : 0);
export const scoreOf = s => tops(s).reduce((n, c) => n + worth(s, c), 0);
const others = g => g.seats.filter((_, i) => i !== g.turn);
const against = (g, captain) => others(g).some(s => s.captain === captain);
const has = (g, k) => g.row.some(x => suit(x.c) === k);

export const canDraw = g => g.phase === 'play' && g.stage === 'act' && g.deck.length > 0;
export const canStash = g => g.phase === 'play' && g.stage === 'act' && g.drew && (!g.need || !g.deck.length);

// What the player may pick: { seat, suit } for a stack, { card } from the sea, { seat } for a player.
export function options(g, kind = g.ask?.kind) {
  const me = g.seats[g.turn], stacks = (i, ok = () => true) => g.seats[i].bank.flatMap((b, k) => (b.length && ok(k) ? [{ seat: i, suit: k }] : []));
  const theirs = ok => g.seats.flatMap((_, i) => (i === g.turn ? [] : stacks(i, ok)));
  switch (kind) {
    case 'hook': case 'misfire': return stacks(g.turn);
    case 'cannon': return theirs();
    case 'sword': return theirs(k => (me.captain === 'duelist' || !me.bank[k].length) && (k === KRAKEN || !against(g, 'guard')));
    case 'map': return g.ask.cards.map(card => ({ card }));
    case 'rob': return g.seats.flatMap((s, i) => (i !== g.turn && countOf(s) ? [{ seat: i }] : []));
    default: return [];
  }
}
// Which cards of the haul survive a bust. The card that caused it, the last one, never does.
export function saved(g) {
  const { row } = g, a = row.findIndex(x => suit(x.c) === ANCHOR), wide = g.seats[g.turn].captain === 'harbor';
  return row.map((x, i) => i < row.length - 1 && (x.safe || (a >= 0 && (i < a || (wide && i <= a + 2)))) === true);
}

// ---- Moving cards ----------------------------------------------------------
function toBank(s, c) {
  const b = s.bank[suit(c)];
  b.push(c);
  b.sort((x, y) => value(y) - value(x) || x - y);
}
// Everything that enters the haul comes through here, wherever it is from.
function play(g, c, from) {
  const bust = has(g, suit(c)), pinch = g.seats[g.turn].captain === 'pincher';
  if (g.need) g.need--;
  g.row.push({ c, from, ...(pinch && (suit(c) === HOOK || from === 'hook') ? { safe: true } : {}) });
  g.stage = bust ? 'bust' : 'drawn';
  g.ask = null;
}
const ask = (g, kind, more = {}) => { g.stage = 'ask'; g.ask = { kind, ...more }; };
// Nothing left to settle: the player decides again.
function settle(g) {
  if (g.hooks && countOf(g.seats[g.turn])) return ask(g, 'hook');
  g.hooks = 0;
  g.ask = null;
  g.stage = 'act';
}

// ---- What players do -------------------------------------------------------
export function draw(g, id) {
  const me = g.seats[g.turn];
  if (me.id !== id || !canDraw(g)) return false;
  const c = g.deck.pop(), k = suit(c);
  g.drew = true;
  g.peek = Math.max(0, g.peek - 1);
  g.seen = Math.max(0, g.seen - 1);
  g.last = { t: 'draw', card: c };
  if ((k === MERMAID && me.captain === 'sweetheart') || (k === KRAKEN && me.captain === 'tamer')) {
    toBank(me, c);
    g.last = { t: 'keep', card: c };
    g.stage = 'drawn';
  } else play(g, c, 'deck');
  return true;
}
export function stash(g, id) {
  if (g.seats[g.turn].id !== id || !canStash(g)) return false;
  collect(g);
  return true;
}
function collect(g) {
  const me = g.seats[g.turn];
  g.last = { t: 'stash', cards: g.row.map(x => x.c) };
  g.bonus = has(g, KEY) && has(g, CHEST) ? g.row.length * (me.captain === 'goldnose' ? 2 : 1) : 0;
  for (const x of g.row) toBank(me, x.c);
  g.row = [];
  g.need = 0;
  g.stage = 'stashed';
}
export function pick(g, id, choice) {
  if (g.phase !== 'play' || g.stage !== 'ask' || g.seats[g.turn].id !== id || !choice) return false;
  const o = options(g).find(x => x.card === choice.card && x.seat === choice.seat && x.suit === choice.suit);
  if (!o) return false;
  const me = g.seats[g.turn], from = g.seats[o.seat], { kind } = g.ask;
  if (kind === 'map') {
    g.sea.splice(g.sea.indexOf(o.card), 1);
    g.last = { t: 'map', card: o.card };
    play(g, o.card, 'sea');
  } else if (kind === 'rob') {
    const all = shuffle(from.bank.flat()).slice(0, g.bonus);
    from.bank = from.bank.map(b => b.filter(c => !all.includes(c)));
    for (const c of all) toBank(me, c);
    from.hitBy = me.id;
    g.last = { t: 'bonus', cards: all, seat: o.seat };
    g.stage = 'bonus';
    g.ask = null;
  } else if (kind === 'cannon' || kind === 'misfire') {
    const cards = from.bank[o.suit].splice(0, kind === 'cannon' && me.captain === 'broadside' ? 99 : 1);
    if (kind === 'cannon' && me.captain === 'magpie') cards.forEach(c => toBank(me, c));
    else g.sea.push(...cards);
    if (kind === 'cannon') from.hitBy = me.id;
    g.last = { t: kind, cards, seat: o.seat };
    settle(g);
  } else { // hook and sword bring the card into the haul
    const card = from.bank[o.suit].shift();
    if (kind === 'hook') g.hooks--;
    else from.hitBy = me.id;
    g.last = { t: kind, card, seat: o.seat };
    play(g, card, kind);
  }
  return true;
}

// ---- What happens by itself ------------------------------------------------
export const waitsForPlayer = g => g.phase === 'captains' || (g.phase === 'play' && (g.stage === 'ask' || (g.stage === 'act' && g.deck.length > 0)));
export function next(g) {
  if (g.phase !== 'play') return;
  const me = g.seats[g.turn];
  if (g.stage === 'act') { if (!g.deck.length) collect(g); return; } // no more cards, so nothing to decide
  if (g.stage === 'drawn') return g.last.t === 'keep' ? settle(g) : ability(g, suit(g.row.at(-1).c));
  if (g.stage === 'bust') {
    const keep = saved(g), heir = g.seats.find(s => s.captain === 'davy' && s.target === g.turn);
    const lost = g.row.filter((_, i) => !keep[i]).map(x => x.c), kept = g.row.filter((_, i) => keep[i]).map(x => x.c);
    kept.forEach(c => toBank(me, c));
    if (heir) lost.forEach(c => toBank(heir, c)); else g.sea.push(...lost);
    return endTurn(g);
  }
  if (g.stage === 'stashed' && g.bonus) {
    if (me.captain === 'pickpocket') return options(g, 'rob').length ? ask(g, 'rob') : endTurn(g);
    if (!g.sea.length) return endTurn(g);
    const cards = shuffle(g.sea).splice(0, g.bonus);
    cards.forEach(c => toBank(me, c));
    g.last = { t: 'bonus', cards };
    g.stage = 'bonus';
    return;
  }
  if (g.stage === 'stashed' || g.stage === 'bonus') endTurn(g);
}
function ability(g, k) {
  const me = g.seats[g.turn];
  if (k === HOOK) g.hooks = me.captain === 'twohooks' ? 2 : 1;
  else if (k === CANNON) {
    const kind = against(g, 'powder') ? 'misfire' : 'cannon';
    if (options(g, kind).length) return ask(g, kind);
  } else if (k === SWORD) {
    if (options(g, 'sword').length) return ask(g, 'sword');
  } else if (k === MAP) {
    if (g.sea.length) return ask(g, 'map', { cards: me.captain === 'chartmaster' ? [...g.sea].sort((a, b) => suit(a) - suit(b) || value(b) - value(a)) : shuffle(g.sea).slice(0, 3) });
  } else if (k === SPYGLASS) {
    g.peek = Math.min(g.deck.length, me.captain === 'eagle' ? 3 : 1);
    g.seen = Math.max(g.seen, g.peek);
  } else if (k === KRAKEN) g.need = against(g, 'bait') ? 4 : 2;
  settle(g);
}
function endTurn(g) {
  if (g.deck.length) {
    g.turn = (g.turn + 1) % g.seats.length;
    return beginTurn(g);
  }
  g.phase = 'over';
  g.stage = null;
  g.ask = null;
  g.row = [];
  g.scores = g.seats.map(scoreOf);
  // The highest score wins, then the most cards. After that the win is shared.
  const top = Math.max(...g.scores), most = Math.max(...g.seats.filter((_, i) => g.scores[i] === top).map(countOf));
  g.winners = g.seats.flatMap((s, i) => (g.scores[i] === top && countOf(s) === most ? [i] : []));
}

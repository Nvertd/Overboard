import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../docs/game.js';
import { Room, cleanName } from '../docs/room.js';
import { TRAITS, PRESETS, levelOf } from '../docs/traits.js';
import { FIRST, SECOND, randomName } from '../docs/names.js';
import { STRINGS, LANGUAGES } from '../docs/strings.js';
import { CHANGES } from '../docs/changes.js';
import { think, newMind, pickCaptain, STYLES, CAPTAIN_WORTH } from '../worker/bot.js';
import { stamped } from '../stamp.js';

const rnd = n => Math.floor(Math.random() * n);
// C('kraken5') is that card. C("kraken5'") is its twin in the second deck.
const C = s => {
  const [, name, n, twin] = s.match(/^([a-z]+)(\d)('?)$/), k = G.SUITS.indexOf(name);
  return k * 6 + Number(n) - (k === G.MERMAID ? 4 : 2) + (twin ? 60 : 0);
};
const S = text => text.split(' ').filter(Boolean).map(C);
// A game in which the deck gives these cards first. banks and captains go by seat.
function setup(deck, { banks = ['', ''], captains = [], sea, rest = 5 } = {}) {
  const g = G.newGame(banks.map((_, i) => 'abcdef'[i]), 0), first = S(deck), used = new Set([...first, ...banks.flatMap(S), ...S(sea ?? '')]);
  banks.forEach((b, i) => S(b).forEach(c => g.seats[i].bank[G.suit(c)].push(c)));
  g.seats.forEach(s => s.bank.forEach(b => b.sort((x, y) => G.value(y) - G.value(x))));
  captains.forEach((c, i) => { g.seats[i].captain = c; });
  if (sea !== undefined) g.sea = S(sea); else g.sea = g.sea.filter(c => !used.has(c));
  g.deck = [...g.deck.filter(c => !used.has(c)).slice(0, rest), ...first.reverse()];
  return g;
}
const run = g => { while (g.phase === 'play' && !G.waitsForPlayer(g)) G.next(g); return g; };
const draw = (g, n = 1) => { while (n--) { assert.ok(G.draw(g, g.seats[g.turn].id)); run(g); } return g; };
const names = cards => cards.map(c => G.SUITS[G.suit(c)] + G.value(c)).sort().join(' ');
const bank = (g, i) => names(g.seats[i].bank.flat());
const row = g => g.row.map(x => G.SUITS[G.suit(x.c)] + G.value(x.c)).join(' ');
const all = g => [...g.deck, ...g.sea, ...g.row.map(x => x.c), ...g.seats.flatMap(s => s.bank.flat())];
const at = (g, seat, name) => ({ seat, suit: G.SUITS.indexOf(name) });

test('the cards', () => {
  for (const [n, size] of [[2, 60], [4, 60], [5, 120], [6, 120]]) {
    const g = G.newGame(Array.from({ length: n }, (_, i) => 'p' + i));
    assert.deepEqual([g.deck.length, g.sea.length, new Set(all(g)).size], [size * 5 / 6, size / 6, size]);
    assert.ok(g.sea.every(c => G.value(c) === (G.suit(c) === G.MERMAID ? 4 : 2)), 'the lowest cards start in the sea');
  }
  assert.deepEqual([G.value(C('mermaid9')), G.value(C('anchor7'))], [9, 7]);
});

test('drawing, stashing and going bust', () => {
  let g = setup('key3 key5');
  assert.ok(!G.stash(g, 'a'), 'nothing to stash yet');
  assert.ok(!G.draw(g, 'b'), 'not their turn');
  draw(g);
  assert.ok(G.canStash(g));
  const sea = g.sea.length;
  G.draw(g, 'a');
  assert.equal(g.stage, 'bust');
  run(g);
  assert.deepEqual([g.turn, bank(g, 0), g.sea.length], [1, '', sea + 2]);
  g = setup('key3 mermaid5');
  draw(g, 2);
  assert.ok(G.stash(g, 'a'));
  run(g);
  assert.deepEqual([g.turn, bank(g, 0), G.scoreOf(g.seats[0])], [1, 'key3 mermaid5', 8]);
});

test('anchor saves what came before it', () => {
  const g = setup('key3 mermaid5 anchor4 chest3 key7');
  draw(g, 5);
  assert.deepEqual([bank(g, 0), g.turn], ['key3 mermaid5', 1]);
});

test('hook must play one of your own cards, and may bust', () => {
  let g = setup('hook3', { banks: ['mermaid9 mermaid5', ''] });
  draw(g);
  assert.deepEqual(G.options(g), [at(g, 0, 'mermaid')]);
  assert.ok(!G.stash(g, 'a') && !G.pick(g, 'a', at(g, 1, 'mermaid')) && !G.pick(g, 'b', at(g, 0, 'mermaid')));
  assert.ok(G.pick(g, 'a', at(g, 0, 'mermaid')));
  run(g);
  assert.deepEqual([row(g), bank(g, 0)], ['hook3 mermaid9', 'mermaid5']);
  g = setup('key3 hook3', { banks: ['key7', ''] });
  draw(g, 2);
  G.pick(g, 'a', at(g, 0, 'key'));
  assert.equal(g.stage, 'bust');
  run(g);
  assert.equal(bank(g, 0), '');
  g = setup('hook3');
  draw(g);
  assert.equal(g.stage, 'act', 'an empty stash has nothing to hook');
});

test('cannon and sword', () => {
  let g = setup('cannon3', { banks: ['', 'key7 key4', 'chest5'] });
  draw(g);
  assert.equal(G.options(g).length, 2);
  G.pick(g, 'a', at(g, 1, 'key'));
  assert.deepEqual([bank(g, 1), g.sea.includes(C('key7')), g.stage], ['key4', true, 'act']);
  g = setup('sword3', { banks: ['key2', 'key7 chest5'] });
  draw(g);
  assert.deepEqual(G.options(g), [at(g, 1, 'chest')], 'not a suit they have');
  G.pick(g, 'a', at(g, 1, 'chest'));
  assert.equal(row(g), 'sword3 chest5');
  g = setup('sword3', { banks: ['key2', 'key7'] });
  draw(g);
  assert.equal(g.stage, 'act');
});

test('map and spyglass', () => {
  let g = setup('map3', { sea: 'key2 chest2 hook2 anchor2 mermaid4' });
  draw(g);
  assert.equal(g.ask.cards.length, 3);
  const card = g.ask.cards[0];
  assert.ok(!G.pick(g, 'a', { card: g.sea.find(c => !g.ask.cards.includes(c)) }));
  G.pick(g, 'a', { card });
  run(g);
  assert.ok(g.row[1].c === card && !g.sea.includes(card));
  g = setup('map3', { sea: '' });
  assert.equal(draw(g).stage, 'act');
  g = setup('spyglass3 key5');
  draw(g);
  assert.deepEqual([g.peek, g.stage, G.canStash(g)], [1, 'act', true]);
  assert.equal(row(draw(g)), 'spyglass3 key5');
  assert.equal(g.peek, 0);
});

test('kraken', () => {
  let g = setup('kraken3 key3 chest3');
  draw(g);
  assert.ok(!G.canStash(g) && !G.stash(g, 'a'));
  draw(g);
  assert.ok(!G.canStash(g));
  assert.ok(G.canStash(draw(g)));
  g = setup('kraken3 hook3', { banks: ['mermaid9', ''] });
  draw(g, 2);
  G.pick(g, 'a', at(g, 0, 'mermaid'));
  assert.ok(G.canStash(run(g)), 'the hooked card counts');
  g = setup('kraken3 key3', { rest: 0 });
  draw(g, 2);
  assert.equal(g.phase, 'over', 'an empty deck ends it');
  assert.equal(bank(g, 0), 'key3 kraken3');
});

test('key and chest', () => {
  let g = setup('key3 chest3 mermaid5');
  draw(g, 3);
  G.stash(g, 'a');
  run(g);
  assert.deepEqual([G.countOf(g.seats[0]), g.sea.length], [6, 7]);
  g = setup('key3 chest3 anchor5 key4');
  draw(g, 4);
  assert.equal(bank(g, 0), 'chest3 key3', 'no bonus when an anchor saves them');
  g = setup('key3 chest3', { sea: 'hook2' });
  draw(g, 2);
  G.stash(g, 'a');
  run(g);
  assert.equal(bank(g, 0), 'chest3 hook2 key3', 'no more than there is');
});

test('captains', () => {
  const with1 = (c, deck, more = {}) => setup(deck, { captains: [c, null], ...more }), with2 = (c, deck, more = {}) => setup(deck, { captains: [null, c], ...more });
  let g = with1('legend', 'key3', { banks: ['mermaid9 mermaid5', ''] });
  assert.equal(G.scoreOf(g.seats[0]), 14);
  g = draw(with1('sweetheart', 'mermaid5 mermaid6 key3'), 3);
  assert.deepEqual([bank(g, 0), row(g)], ['mermaid5 mermaid6', 'key3']);
  g = draw(with1('tamer', 'kraken5'));
  assert.ok(G.canStash(g) && G.stash(g, 'a'), 'may stop with an empty haul');
  run(g);
  assert.deepEqual([bank(g, 0), g.turn], ['kraken5', 1]);
  g = draw(with1('goldnose', 'key3 chest3'), 2);
  G.stash(g, 'a');
  assert.equal(G.countOf(run(g).seats[0]), 6);
  g = draw(with1('pickpocket', 'key3 chest3', { banks: ['', 'hook3 hook4 map5'] }), 2);
  G.stash(g, 'a');
  run(g);
  assert.deepEqual(G.options(g), [{ seat: 1 }]);
  G.pick(g, 'a', { seat: 1 });
  run(g);
  assert.deepEqual([G.countOf(g.seats[0]), G.countOf(g.seats[1]), g.turn], [4, 1, 1]);
  g = draw(with1('chartmaster', 'map3'));
  assert.equal(g.ask.cards.length, 10);
  g = draw(with1('broadside', 'cannon3', { banks: ['', 'key7 key4'] }));
  G.pick(g, 'a', at(g, 1, 'key'));
  assert.equal(bank(g, 1), '');
  g = draw(with1('magpie', 'cannon3', { banks: ['', 'key7 key4'] }));
  G.pick(g, 'a', at(g, 1, 'key'));
  assert.deepEqual([bank(g, 0), bank(g, 1)], ['key7', 'key4']);
  g = draw(with2('powder', 'cannon3', { banks: ['chest5', 'key7'] }));
  assert.deepEqual(G.options(g), [at(g, 0, 'chest')]);
  G.pick(g, 'a', at(g, 0, 'chest'));
  assert.deepEqual([bank(g, 0), g.stage], ['', 'act']);
  g = draw(with1('eagle', 'spyglass3'));
  assert.equal(g.peek, 3);
  g = draw(with1('duelist', 'sword3', { banks: ['key2', 'key7'] }));
  assert.equal(G.options(g).length, 1);
  g = draw(with2('guard', 'sword3', { banks: ['', 'key7 kraken4'] }));
  assert.deepEqual(G.options(g), [at(g, 1, 'kraken')]);
  g = draw(with1('pincher', 'chest3 hook3', { banks: ['mermaid9', ''] }), 2);
  G.pick(g, 'a', at(g, 0, 'mermaid'));
  run(g);
  g.deck.push(C('chest4'));
  draw(g);
  assert.equal(bank(g, 0), 'hook3 mermaid9');
  g = draw(with1('twohooks', 'hook3', { banks: ['mermaid9 key4 chest5', ''] }));
  G.pick(g, 'a', at(g, 0, 'mermaid'));
  assert.equal(run(g).stage, 'ask');
  G.pick(g, 'a', at(g, 0, 'key'));
  assert.deepEqual([row(run(g)), g.stage], ['hook3 mermaid9 key4', 'act']);
  g = draw(with1('harbor', 'key3 anchor3 chest3 mermaid5 spyglass5 key4'), 6);
  assert.equal(bank(g, 0), 'anchor3 chest3 key3 mermaid5');
  g = draw(with1('harbor', 'key3 anchor3 key4'), 3);
  assert.equal(bank(g, 0), 'anchor3 key3', 'the card that did it is lost');
  g = draw(with2('bait', 'kraken5'));
  assert.equal(g.need, 4);
  g = with2('davy', 'key3 anchor3 key4');
  g.seats[1].target = 0;
  draw(g, 3);
  assert.deepEqual([bank(g, 0), bank(g, 1)], ['key3', 'anchor3 key4']);
});

test('choosing captains', () => {
  const g = G.newGame(['a', 'b', 'c'], 0, 1, { captains: true });
  assert.equal(new Set(g.seats.flatMap(s => s.offer)).size, 6);
  assert.ok(!G.draw(g, 'a') && !G.choose(g, 'a', g.seats[1].offer[0]));
  g.seats[0].offer[0] = 'davy';
  assert.ok(!G.choose(g, 'a', 'davy') && !G.choose(g, 'a', 'davy', 0) && G.choose(g, 'a', 'davy', 2));
  assert.ok(!G.choose(g, 'a', g.seats[0].offer[1]), 'only once');
  G.choose(g, 'b', g.seats[1].offer[0], 0);
  assert.equal(g.phase, 'captains');
  G.choose(g, 'c', g.seats[2].offer[1], 0);
  assert.equal(g.phase, 'play');
});

test('ending and ties', () => {
  const end = banks => { const g = setup('key3', { banks, rest: 0 }); draw(g); return g; };
  assert.deepEqual(end(['', 'mermaid9']).winners, [1]);
  assert.deepEqual(end(['', 'chest3']).winners, [0, 1]);
  assert.deepEqual(end(['', 'chest3 chest2']).winners, [1]);
});

// ---- The room --------------------------------------------------------------
const K = i => 'key-0123456789abcdef-' + i, BOTS = { think, pickCaptain, newMind, STYLES };
function table(n, extra = {}) {
  const box = {}, jobs = new Set();
  const room = new Room({
    send: (k, m) => { (box[k] ??= []).push(structuredClone(m)); }, save: d => { box.saved = JSON.stringify(d); },
    later: fn => { jobs.add(fn); return () => jobs.delete(fn); }, bots: BOTS, ...extra,
  });
  for (let i = 0; i < n; i++) assert.equal(room.join(K(i), { name: 'P' + i, create: i === 0, debug: true }), null);
  const tick = () => { const [f] = jobs; jobs.delete(f); f(); };
  const say = (i, m) => room.message(K(i), { no: room.game?.no, step: room.step, ...m });
  return { room, box, jobs, tick, say, last: i => box[K(i)].filter(m => m.t === 'state').at(-1) };
}
const captains = X => X.room.game.seats.forEach((s, i) => { if (s.offer && !s.captain) X.say(i, { t: 'captain', ...pickCaptain(X.room.game, i, PRESETS[5]) }); });

test('full games between people, for 2 to 6 players', () => {
  for (let r = 0; r < 30; r++) {
    const n = 2 + r % 5, X = table(n);
    X.say(0, { t: 'captains', on: r % 2 === 0 });
    X.say(0, { t: 'start' });
    captains(X);
    const g = X.room.game;
    assert.equal(g.phase, 'play');
    for (let steps = 0; g.phase !== 'over'; steps++) {
      assert.ok(steps < 3000, 'ends');
      if (!G.waitsForPlayer(g)) { assert.equal(X.jobs.size, 1); X.tick(); continue; }
      assert.equal(X.jobs.size, 0);
      for (let i = 0; i < n; i++) {
        const view = X.last(i).game;
        assert.deepEqual([view.deck, view.peeked, view.peek], [g.deck.length, g.peek, i === g.turn && g.peek ? g.deck.slice(-g.peek).reverse() : []], 'only the player with the spyglass sees the next cards');
      }
      const { move } = think(g, PRESETS[1 + rnd(5)]), before = X.room.step;
      X.say(g.turn, move);
      assert.notEqual(X.room.step, before, 'accepted');
      const cards = all(g);
      assert.ok(cards.length === 60 * G.decksFor(n) && new Set(cards).size === cards.length, 'no card is lost');
    }
    assert.ok(g.winners.length && g.scores.length === n && !X.jobs.size);
  }
});

test('bots play by themselves and stay fair', () => {
  for (const level of [1, 3, 5]) for (const n of [2, 6]) {
    const X = table(1);
    for (let i = 1; i < n; i++) X.say(0, { t: 'bot' });
    X.say(0, { t: 'level', level });
    X.say(0, { t: 'start' });
    captains(X);
    const g = X.room.game;
    for (let steps = 0; g.phase !== 'over'; steps++) {
      assert.ok(steps < 3000);
      if (G.waitsForPlayer(g) && g.phase === 'play' && g.turn === 0) X.say(0, think(g, PRESETS[3]).move);
      else X.tick();
    }
    assert.ok(new Set(X.room.players.filter(p => p.bot).map(p => p.style)).size >= Math.min(3, n - 1));
  }
  // Without a memory of a shown card, the order of the deck changes nothing.
  const g = setup('key3 mermaid5 chest3'); draw(g, 2);
  const one = think(g, PRESETS[5]).move.t;
  g.deck.reverse();
  assert.equal(think(g, PRESETS[5]).move.t, one);
  assert.deepEqual(Object.keys(CAPTAIN_WORTH).sort(), Object.keys(G.CAPTAINS).sort());
});

test('captains are chosen at once and stay hidden until everyone has one', () => {
  const X = table(3), { room } = X;
  X.say(0, { t: 'start' });
  const g = room.game, step = room.step;
  const other = i => ({ t: 'captain', captain: g.seats[i].offer.find(c => c !== 'davy'), step });
  X.say(0, other(0));
  X.say(1, other(1)); // same moment as the first
  const { seats } = X.last(2).game;
  assert.deepEqual(seats.map(s => [s.chose, s.captain, !!s.offer]), [[true, undefined, false], [true, undefined, false], [false, null, true]]);
  X.say(2, other(2));
  assert.ok(X.last(0).game.seats.every(s => s.captain));
});

test('traits: presets, custom mixes, and only the host may change them', () => {
  const X = table(2), { room } = X;
  assert.equal(levelOf(room.traits), 3);
  X.say(1, { t: 'level', level: 5 });
  assert.equal(levelOf(room.traits), 3);
  X.say(0, { t: 'level', level: 5 });
  X.say(0, { t: 'trait', key: 'pace', value: 5 });
  assert.equal(levelOf(room.traits), 5);
  X.say(0, { t: 'trait', key: 'habit', value: 40 });
  X.say(0, { t: 'trait', key: 'habit', value: 41 });
  assert.deepEqual([levelOf(room.traits), room.traits.habit], [null, 40]);
  for (const p of Object.values(PRESETS)) assert.deepEqual(Object.keys({ ...p, pace: 3 }).sort(), Object.keys(TRAITS).sort());
});

test('stale, foreign and paused messages change nothing', () => {
  const X = table(2), { room } = X;
  X.say(0, { t: 'captains', on: false });
  X.say(0, { t: 'first', id: 'p2' });
  X.say(1, { t: 'start' });
  assert.equal(room.game, null);
  X.say(0, { t: 'start' });
  const g = room.game, step = room.step;
  assert.equal(g.turn, 1);
  X.say(0, { t: 'draw' });
  X.say(1, { t: 'draw', step: step - 1 });
  X.say(1, { t: 'draw', no: 99 });
  X.say(1, { t: 'stash' });
  X.say(1, { t: 'pick', card: 3 });
  assert.equal(room.step, step);
  X.say(1, { t: 'draw' });
  assert.equal(X.jobs.size, 1);
  room.offline(K(0));
  assert.equal(X.jobs.size, 0, 'nothing moves while someone is away');
  room.join(K(0), { name: 'P0' });
  assert.equal(X.jobs.size, 1);
  const again = new Room({ send() {}, save() {}, later: () => () => {}, bots: BOTS }, JSON.parse(X.box.saved));
  assert.deepEqual([again.step, again.game.row], [room.step, g.row]);
});

test('rejoin, new players, host handover and return', () => {
  const X = table(3), { room } = X;
  X.say(0, { t: 'start' });
  assert.equal(room.join(K(9), { name: 'New' }), 'playing');
  room.offline(K(0));
  assert.equal(room.host.id, 'p2');
  room.join(K(0), { name: 'P0' });
  assert.equal(room.host.id, 'p1');
  X.say(0, { t: 'lobby' });
  assert.deepEqual([room.game, X.jobs.size], [null, 0]);
  assert.ok(X.box[K(1)].some(m => m.t === 'notice' && m.code === 'ended'));
  for (let i = 0; i < 4; i++) X.say(0, { t: 'bot' });
  assert.equal(room.players.length, 6);
  assert.equal(room.join(K(5), { name: 'P5' }), null, 'takes a bot\u2019s seat');
  for (let i = 6; i < 8; i++) assert.equal(room.join(K(i), { name: 'P' + i }), null);
  assert.equal(room.join(K(8), { name: 'P8' }), 'full');
  room.offline(K(1)); room.offline(K(2));
  room.players.find(p => p.key === K(2)).leftAt -= 1000;
  assert.equal(room.join(K(8), { name: 'P8' }), null);
  assert.ok(!room.players.some(p => p.key === K(2)), 'longest away is replaced');
  assert.ok(room.logs.entries.length && !room.logs.entries.flatMap(e => e.lines).some(l => l.includes('P0')), 'logs hold no names');
});

test('debug log: a new entry after a game ends or a player leaves, not after a reload', () => {
  const X = table(3), { room } = X, count = () => room.logs.entries.length;
  X.say(0, { t: 'captains', on: false });
  X.say(0, { t: 'start' });
  room.offline(K(2));
  room.join(K(2), { name: 'P2' });
  assert.equal(count(), 1);
  const g = room.game;
  g.deck = [C('key3')];
  X.say(g.turn, { t: 'draw' });
  while (g.phase !== 'over') X.tick();
  assert.match(room.logs.entries[0].lines.at(-1), /over /);
  assert.equal(count(), 1, 'the finished game stays the newest until something happens');
  X.say(0, { t: 'start' });
  assert.equal(count(), 2);
  X.say(2, { t: 'leave' });
  room.offline(K(2));
  assert.match(room.logs.entries[1].lines.at(-1), /p3 left$/);
  assert.ok(room.paused && !X.jobs.size);
  room.join(K(2), { name: 'P2' });
  assert.equal(count(), 3);
  X.say(0, { t: 'lobby' });
  X.say(0, { t: 'start' });
  assert.equal(count(), 4);
});

test('names', () => {
  for (const a of FIRST) for (const b of SECOND) assert.equal(cleanName(a + b), a + b);
  assert.match(randomName(), /^[A-Za-z]{4,12}$/);
});
test('the page carries the current build tag', () => {
  assert.equal(readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8'), stamped(), 'run npm run stamp');
});
test('every language has the same texts and blanks', () => {
  assert.deepEqual(Object.keys(STRINGS), Object.keys(LANGUAGES));
  const shape = x => (typeof x === 'string' ? (x.match(/\{\w+\}/g) ?? []).sort().join() : Array.isArray(x) ? x.map(shape) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])));
  for (const s of Object.values(STRINGS)) assert.deepEqual(shape(s), shape(STRINGS.en));
  for (const x of CHANGES.flatMap(c => c.items)) {
    for (const tag of Object.keys(LANGUAGES)) assert.ok(x[tag], x.en + ' ' + tag);
    assert.match(x.build, /^[0-9a-f]{7}$/, x.en + ': run `npm run stamp`');
  }
  assert.deepEqual(Object.keys(STRINGS.en.captain), Object.keys(G.CAPTAINS));
  assert.deepEqual(Object.keys(STRINGS.en.suit), G.SUITS);
  assert.deepEqual(Object.keys(STRINGS.en.trait), Object.keys(TRAITS));
  const app = readFileSync(new URL('../docs/app.js', import.meta.url), 'utf8');
  for (const [, key] of app.matchAll(/\bt\('(\w+)'/g)) if (!key.endsWith('_')) assert.ok(key in STRINGS.en, key);
});

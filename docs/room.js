// The referee: one Room per game code, run by the Cloudflare Durable Object.
import { newGame, choose, draw, stash, pick, next, waitsForPlayer, countOf, MIN_PLAYERS, MAX_PLAYERS } from './game.js';
import { DebugLog } from './debuglog.js';
import { PACE, PRESETS, levelOf, validTrait } from './traits.js';
import { randomName } from './names.js';

// How long each step stays on screen before the next: a drawn card, a bust, cards going home.
export const DRAWN_MS = 750, BUST_MS = 2200, STASH_MS = 900, DRY_MS = 900;
// Bonus cards fly one after another, this far apart.
export const BONUS_GAP_MS = 200, BONUS_MS = 1100;
export const stepMs = g => (g.stage === 'bust' ? BUST_MS : g.stage === 'stashed' ? STASH_MS : g.stage === 'bonus' ? BONUS_MS + g.last.cards.length * BONUS_GAP_MS : g.stage === 'act' ? DRY_MS : DRAWN_MS);

export const NAME_MAX = 12;
// English letters and digits only.
export const cleanName = s => (typeof s === 'string' ? s.replace(/[^A-Za-z0-9]/g, '').slice(0, NAME_MAX) : '');
const cleanAvatar = s =>
  typeof s === 'string' && s.length < 40000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '';

export class Room {
  // send(key, message) delivers to one player; save(data) persists the room.
  // bots = { think, pickCaptain, newMind, STYLES } plays the bots; without it there are none. later(fn, ms) is an optional timer that returns a cancel function.
  constructor({ send, save, later, bots }, data) {
    this.send = send;
    this.save = save;
    this.bots = bots;
    this.later = later ?? ((fn, ms) => { const id = setTimeout(fn, ms); return () => clearTimeout(id); });
    this.players = data?.players ?? []; // key is private to its owner; id is public. Bots have no key and are always online
    this.owner = data?.owner ?? null; // who created the room
    this.game = data?.game ?? null;
    this.nextId = data?.nextId ?? 1;
    this.nextNo = data?.nextNo ?? 1;
    this.first = data?.first ?? null; // who started the last game
    this.pick = data?.pick ?? null; // player id the host chose to go first, or null for random
    this.captains = data?.captains ?? true; // whether everyone gets a captain
    this.traits = data?.traits ?? { ...PRESETS[3], pace: PACE }; // how the bots play
    this.minds = data?.minds ?? {}; // what each bot carries through a game
    this.debug = data?.debug ?? false;
    this.logs = new DebugLog(() => this.summary(), data?.logs);
    this.steps = data?.steps ?? 1;
    this.schedule(); // carry on with a step that a restart interrupted
  }

  toJSON() {
    const { players, owner, game, nextId, nextNo, first, pick, captains, traits, minds, debug, step: steps } = this;
    return { players, owner, game, nextId, nextNo, first, pick, captains, traits, minds, debug, steps, logs: this.logs.toJSON() };
  }

  // Debug mode only. Players appear as p1, p2... and never by name.
  log(text) {
    if (this.debug) this.logs.add(text);
  }
  // The first line of every log entry.
  summary() {
    const g = this.game, who = this.players.map(p => p.id + (p.bot ? ' bot' : p.online ? '' : ' offline')).join(', ');
    return `here: ${who}${g ? `; game ${g.phase}, turn ${g.seats[g.turn].id}, ${this.count()}` : '; no game'}`;
  }

  count() {
    const g = this.game;
    return `deck=${g.deck.length} sea=${g.sea.length} haul=${g.row.map(x => x.c).join('.') || '-'} stashes=${g.seats.map(countOf).join('/')}`;
  }

  // Returns an error code, or null when the player is in.
  join(key, msg) {
    if (typeof key !== 'string' || key.length < 16 || key.length > 64) return 'bad';
    let p = this.players.find(x => x.key === key);
    if (!p) {
      if (msg.create ? this.players.length : !this.players.length) return msg.create ? 'taken' : 'missing';
      if (this.game) return 'playing';
      if (this.players.length >= MAX_PLAYERS) { // whoever has been away longest makes room, then the newest bot
        const away = this.players.filter(x => !x.online).sort((a, b) => (a.leftAt ?? 0) - (b.leftAt ?? 0))[0] ?? this.players.findLast(x => x.bot);
        if (!away) return 'full';
        this.players = this.players.filter(x => x !== away);
        this.log(away.id + ' replaced');
      }
      p = { key, id: 'p' + this.nextId++ };
      if (msg.create) {
        this.owner = key;
        this.debug = msg.debug === true;
      }
      this.players.push(p);
      this.log(p.id + ' join');
    } else this.log(p.id + ' rejoin');
    p.online = true;
    delete p.leftAt;
    this.setProfile(p, msg);
    if (!this.cancel) this.schedule();
    this.push();
    this.sendAvatars();
    return null;
  }

  setProfile(p, msg) {
    p.name = cleanName(msg.name) || p.name || randomName();
    p.avatar = cleanAvatar(msg.avatar);
  }

  offline(key) {
    const p = this.players.find(x => x.key === key);
    if (!p || !p.online) return;
    p.online = false;
    p.leftAt = Date.now();
    this.log(p.id + ' offline');
    if (this.paused) this.schedule();
    this.push();
  }

  // Left on purpose, which ends the log entry. Losing the connection or reloading doesn't.
  left(p) {
    p.online = false;
    p.leftAt = Date.now();
    this.log(p.id + ' left');
    this.logs.end();
    if (this.paused) this.schedule();
  }

  // The owner while they are here. Otherwise whoever has been in the room longest:
  // players are kept in the order they joined.
  get host() {
    return this.people.find(p => p.key === this.owner) ?? this.people[0];
  }

  // The people who are here, without bots.
  get people() { return this.players.filter(p => p.online && !p.bot); }

  // Someone at the table has left, so nobody can move until they are back.
  get paused() {
    return !!this.game && this.game.phase !== 'over' && this.game.seats.some(s => !this.players.find(p => p.id === s.id)?.online);
  }

  message(key, msg) {
    const p = this.players.find(x => x.key === key);
    if (!p || !msg) return;
    const isHost = p === this.host, g = this.game;
    switch (msg.t) {
      case 'captain': // everyone chooses at once, so other players' choices do not make this one late
        if (!g || this.paused || msg.no !== g.no || !choose(g, p.id, msg.captain, msg.target)) return;
        this.log(`${p.id} captain ${msg.captain}`);
        this.moved();
        break;
      case 'draw':
      case 'stash':
      case 'pick':
        // no and step make sure that a late or repeated tap cannot act on a newer moment.
        if (!g || this.paused || msg.no !== g.no || msg.step !== this.step || !this.act(g, p.id, msg)) return;
        this.moved();
        break;
      case 'profile':
        this.setProfile(p, msg);
        this.sendAvatars();
        break;
      case 'start': {
        if (!isHost || (g && g.phase !== 'over')) return;
        const here = this.players.filter(x => x.online);
        if (here.length < MIN_PLAYERS) return;
        this.players = here;
        // From the room the host's choice counts. Rematches move on to the next player.
        const ids = here.map(x => x.id), chosen = ids.indexOf(this.pick), last = ids.indexOf(this.first);
        const start = g && last >= 0 ? (last + 1) % ids.length : !g && chosen >= 0 ? chosen : Math.floor(Math.random() * ids.length);
        this.first = ids[start];
        this.game = newGame(ids, start, this.nextNo++, { captains: this.captains });
        this.minds = Object.fromEntries(here.filter(x => x.bot).map(x => [x.id, this.bots.newMind(x.style)]));
        this.log(`start ${ids.join(' ')} first=${this.first} captains=${this.captains} bots=${here.filter(x => x.bot).map(x => x.id).join(' ') || 'none'} level=${levelOf(this.traits) ?? JSON.stringify(this.traits)}`);
        this.moved();
        break;
      }
      case 'first':
        if (!isHost || g || (msg.id !== null && !this.players.some(x => x.id === msg.id))) return;
        this.pick = msg.id;
        break;
      case 'captains':
        if (!isHost || g || typeof msg.on !== 'boolean') return;
        this.captains = msg.on;
        break;
      case 'bot': {
        if (!isHost || g || !this.bots || this.players.length >= MAX_PLAYERS) return;
        let name;
        do name = randomName(); while (this.players.some(x => x.name === name));
        const all = Object.keys(this.bots.STYLES), free = all.filter(s => !this.players.some(x => x.style === s)), styles = free.length ? free : all; // different ones first
        this.players.push({ id: 'p' + this.nextId++, bot: true, style: styles[Math.floor(Math.random() * styles.length)], online: true, name, avatar: '' });
        this.log(this.players.at(-1).id + ' bot added');
        break;
      }
      case 'level':
        if (!isHost || g || !Object.hasOwn(PRESETS, msg.level)) return;
        this.traits = { ...this.traits, ...PRESETS[msg.level] };
        break;
      case 'trait':
        if (!isHost || g || !validTrait(msg.key, msg.value)) return;
        this.traits = { ...this.traits, [msg.key]: msg.value };
        break;
      case 'lobby':
        if (!isHost || !g) return;
        this.log(g.phase === 'over' ? 'back to room' : 'game ended by host');
        if (g.phase !== 'over') this.logs.end(); // a finished game has already ended its entry
        this.game = null;
        this.moved();
        for (const x of this.people) if (x !== p) this.send(x.key, { t: 'notice', code: g.phase === 'over' ? 'back' : 'ended', name: p.name });
        break;
      case 'kick': {
        const who = this.players.find(x => x.id === msg.id);
        if (!isHost || g || !who || who === p) return;
        this.players = this.players.filter(x => x !== who);
        if (!who.bot && who.key === this.owner) this.owner = p.key; // removed for good, so the room changes hands
        if (!who.bot) this.send(who.key, { t: 'error', code: 'removed' });
        this.log('removed ' + who.id);
        if (!who.bot && who.online) this.logs.end();
        break;
      }
      case 'leave':
        this.left(p);
        break;
      case 'note': // device details and errors reported by a player's browser
        if (typeof msg.text === 'string') this.log(`${p.id} ${msg.text.replace(/\s+/g, ' ').slice(0, 180)}`);
        return;
      case 'log':
        if (isHost && this.debug) this.send(key, { t: 'log', entries: this.logs.entries });
        return;
      default:
        return;
    }
    this.push();
  }

  act(g, id, msg) {
    const kind = g.ask?.kind, done = msg.t === 'draw' ? draw(g, id) : msg.t === 'stash' ? stash(g, id) : pick(g, id, msg);
    if (done) this.log(`${id} ${kind ?? msg.t}${g.last.card !== undefined ? ' ' + g.last.card : ''}${g.stage === 'bust' ? ' bust' : ''}; ${this.count()}`);
    return done;
  }

  // Changes with every step of every game.
  get step() { return this.steps ??= 1; }
  moved() {
    this.steps = this.step + 1;
    if (this.game?.phase === 'over') {
      this.log('over ' + this.game.scores.join('/'));
      this.logs.end();
    }
    this.schedule();
  }
  // Steps that play by themselves: a card shown for a moment, a bot's move.
  schedule() {
    this.cancel?.();
    this.cancel = null;
    const g = this.game;
    if (!g || g.phase === 'over' || this.paused) return;
    const [ms, go] = waitsForPlayer(g) ? this.botMove(g) ?? [] : [stepMs(g), () => next(g)];
    if (!go) return;
    this.cancel = this.later(() => {
      this.cancel = null;
      go();
      this.moved();
      this.push();
    }, ms);
  }

  botMove(g) {
    if (!this.bots) return null;
    const isBot = id => this.players.find(p => p.id === id)?.bot;
    if (g.phase === 'captains') {
      const at = g.seats.findIndex(s => !s.captain && isBot(s.id));
      return at < 0 ? null : [700, () => {
        const { id } = g.seats[at], c = this.bots.pickCaptain(g, at, this.traits);
        choose(g, id, c.captain, c.target);
        this.log(`${id} captain ${c.captain}`);
      }];
    }
    const { id } = g.seats[g.turn];
    if (!isBot(id)) return null;
    const { move, ms } = this.bots.think(g, this.traits, this.minds[id]);
    return [ms, () => { this.act(g, id, move); }];
  }

  push() {
    this.save(this.toJSON());
    const players = this.players.map(({ id, name, online, bot }) => ({ id, name, online, bot }));
    for (const p of this.people) {
      this.send(p.key, { t: 'state', you: p.id, host: this.host?.id, debug: this.debug, captains: this.captains, traits: this.traits, step: this.step, players, pick: this.players.some(x => x.id === this.pick) ? this.pick : null, game: this.game && this.view(p.id) });
    }
  }

  // What one player may know: how many cards the deck has. Those the spyglass shows go only to the
  // player who drew it; the others learn how many there are. Everything else lies open, except the
  // captains others are still choosing from.
  view(id) {
    const { deck, seats, ...game } = this.game, looking = game.peek > 0 && seats[game.turn].id === id;
    return { ...game, deck: deck.length, peeked: game.peek, peek: looking ? deck.slice(-game.peek).reverse() : [],
      seats: seats.map(({ offer, captain, target, ...s }) => {
        const open = game.phase !== 'captains' || s.id === id;
        return { ...s, chose: !!captain, ...(open ? { captain, target } : {}), ...(offer && s.id === id ? { offer } : {}) };
      }) };
  }

  // Pictures are bulky, so they travel only when someone joins or changes one.
  sendAvatars() {
    const avatars = Object.fromEntries(this.players.map(p => [p.id, p.avatar]));
    for (const p of this.people) this.send(p.key, { t: 'avatars', avatars });
  }
}

# Overboard

An online push-your-luck card game for 2 to 6 friends or bots, made by Nvertd with Claude. Draw one
more card, or stash your haul before it all goes overboard.

Play: https://nvertd.github.io/Overboard/

## Credit

An unofficial fan tribute to **Dead Man's Draw** by **Mayday Games**. Overboard is independent, with its
own artwork, wording and code, and is not affiliated with or endorsed by the makers of Dead Man's Draw. If
you enjoy it, please buy the original.

## How it is built

The page in `docs/` is served by GitHub Pages as it is, with no build step. A Cloudflare Worker with one
Durable Object per room shuffles the deck and checks every move.

| File | What it does |
|---|---|
| `docs/game.js` | Rules, captains and scores |
| `docs/room.js` | The referee: players, turns, timing |
| `docs/debuglog.js` | Debug mode's log, one entry per game. The same file in every game |
| `docs/net.js` | Connection to the server |
| `docs/addressbar.js` | Keeps the address bar shrunk on iPhones |
| `docs/app.js`, `docs/style.css` | Interface |
| `docs/art.js` | Drawings for the ten suits |
| `docs/strings.js` | All text |
| `docs/changes.js` | The change log behind the icon beside the build number. Add an entry with build `'new'` for changes players will notice |
| `docs/traits.js` | The bots' traits, and the five levels made from them |
| `worker/bot.js` | The bots: weighing risk, and their habits |
| `worker/index.js` | Cloudflare wrapper around `room.js` |
| `tools/self-play.js` | Bots playing each other, to compare levels and captains |

    npm install
    npm run dev      # play locally, one tab per player
    npm test
    npm run stamp    # after every change in docs/, sets the build tag

**Debug mode** (a switch when creating a room) records moves, connections and errors without names. The
host can save the log to `logs/` on the `debug-logs` branch.

# Overboard

An online push-your-luck card game for 2 to 6 friends or bots, made by Nvertd with Claude. Draw one
more card, or stash your haul before it all goes overboard.

Play: https://nvertd.github.io/Overboard/

## Credit

An unofficial fan tribute to **Dead Man's Draw** by **Mayday Games**. Overboard is independent, with its
own artwork, wording and code, and is not affiliated with or endorsed by the makers of Dead Man's Draw. If
you enjoy it, please buy the original.

## Now

- 2 to 6 players. Five or six use two decks.
- Ten suits with a power each, and 17 captains that give each player an ability. The host can turn captains off.
- Bots fill empty seats, at five levels. **Advanced** has a slider for each trait behind a level.
- In English, Traditional Chinese and Japanese.
- Rooms open by link, QR code or a 5-character code. There are no accounts. Whoever drops out returns to
  the same seat from the same browser, and play waits for them.
- Works on phones and computers, in dark or light mode.

## So far

Started on 23 December 2026, the newest of the games. Captain abilities on the table, player colors and a
leaderboard were added the same day, along with more room on phones.
Japanese followed on 27 December.

The icon beside the build number in the game opens the full change log.

## Next

Nothing is planned at the moment.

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

// All text lives here, one block per language. Every text change covers all of them; a test compares
// the blocks. To add a language, translate a block, and list it in LANGUAGES and matchLanguage below.
export const STRINGS = {
  en: {
    sep: ', ', title: 'Overboard', tagline: 'Draw one more card, or stash your haul before it all goes overboard.',
    madeBy: 'An unofficial fan tribute to Dead Man\u2019s Draw by Mayday Games.\nmade by {maker} with {claude}',
    fullScreen: 'Full screen', exitFull: 'Leave full screen',
    swipeUp: 'Swipe up', swipeWhy: 'Hides the address bar', language: 'Language',
    toLight: 'Switch to light mode', toDark: 'Switch to dark mode', allGames: 'All games', yourName: 'Your name', namePlaceholder: 'Name',
    nameRule: 'English letters and numbers, up to {n}', randomName: 'Random name', changePicture: 'Change picture', removePicture: 'Remove picture',
    createRoom: 'Create a room', roomCode: 'Room code', join: 'Join', joinRoom: 'Join room {code}', backTo: 'Back to room {code}', howTo: 'How to play', changeLog: 'Change log',
    rulesShort: 'Rules', settings: 'Settings', save: 'Save', cancel: 'Cancel', close: 'Close', profile: 'Your profile', editProfile: 'Edit your profile',
    copyLink: 'Copy invite link', clickCopy: 'Click to copy link', copyCode: 'Copy room code', codeCopied: 'Room code copied', copied: 'Link copied',
    qrLabel: 'QR code that opens the invite link for room {code}', random: 'Random', host: 'Host', offline: 'Offline', openSeat: 'Open seat',
    removePlayer: 'Remove {name}', start: 'Start game', waitHost: 'Waiting for {name} to start the game.', debug: 'Debug mode', debugWhat: 'What debug mode does',
    debugOn: 'Debug', getLog: 'Debug log', logIntro: 'Everything recorded in this room so far. It will be public once saved.', logAll: 'All', logLatest: 'Latest: {name}', logSave: 'Save to GitHub',
    logDownload: 'Download', logUpload: 'Open GitHub upload',
    logLong: 'This log is too long to hand over directly. Download it, then drop the file on the GitHub upload page.', waiting: 'Waiting for {names} to rejoin',
    waitTitle: 'Waiting for players to rejoin', waitText: 'Play resumes when everyone is back.', again: 'Play again', backToRoom: 'Back to room',
    seeBoard: 'See the table', result: 'Result', waitAgain: 'Waiting for the host to start again.', endGame: 'End game', endSure: 'End this game for everyone?',
    endText: 'Everyone goes back to the room, and this game is lost.', keepPlaying: 'Keep playing', notice_ended: '{name} ended the game',
    notice_back: '{name} brought everyone back to the room', leave: 'Leave', stay: 'Stay', leaveSure: 'Leave this room?',
    leaveText: 'You can come back from the home page for 10 minutes.', leaveLast: 'Nobody else is here, so you will need the room code to come back.',
    connecting: 'Connecting to the room\u2026', reconnecting: 'Connection lost. Reconnecting\u2026', stepServer: 'Reach the game server', stepJoin: 'Join the room',
    attempt: 'Attempt {n}', slow: 'This is taking longer than usual.',
    whyServer: 'Your browser can\u2019t reach the game server. Check your connection, or try another network.',
    whyRoom: 'The server answered, but the room didn\u2019t. Try reloading the page.', details: 'Connection details', connInfo: 'Connection info',
    connIntro: 'What this browser saw while connecting. If someone is stuck, send this and their report.', copyReport: 'Copy report', sendReport: 'Send to GitHub',
    reportCopied: 'Report copied', err_missing: 'There is no open room with that code. Check it with your host.',
    err_playing: 'That room is in the middle of a game. Ask the host to return to the room, then join.', err_removed: 'The host removed you from the room.',
    err_bad: 'Could not join. Reload and try again.', err_picture: 'That file could not be read as a picture. Try a JPG or PNG.',
    err_code: 'Room codes have 5 letters or numbers.',
    goesFirst: 'Who goes first', needPlayers: 'Invite a friend or add a bot to start.', err_full: 'That room already has 6 players.',
    debugInfo: 'Records moves, connections, errors and each player\u2019s browser, without names. Nothing is sent until the host saves the log to GitHub, where it is public.',
    reportNote: 'No names or network addresses are included. Sending needs a GitHub account, and the report will be public.',
    addBot: 'Add bot', botLevel: 'Bot difficulty', levelOf: '{n} of 5', custom: 'Custom', advanced: 'Advanced',
    trait: {
      memory: ['Memory', 'How well it counts the cards gone by'],
      odds: ['Judgment', 'How exactly it weighs the risk of a bust'],
      ahead: ['Foresight', 'How many cards ahead it thinks'],
      aim: ['Overview', 'How often it checks the whole table for the best target'],
      habit: ['Personality', 'How often habits beat good sense'],
      pace: ['Speed', 'How quickly it moves'],
    },
    percent: '{n}%',
    on: 'On', off: 'Off', captains: 'Captains', captainsInfo: 'Everyone gets a power for the whole game, chosen from two.',

    suit: {
      anchor: ['Anchor', 'If you bust, you keep every card drawn before it.'],
      hook: ['Hook', 'Play the top card of one of your own stacks.'],
      cannon: ['Cannon', 'Sink the top card of an opponent\u2019s stack.'],
      key: ['Key', 'Stash it with a chest for bonus cards.'],
      chest: ['Chest', 'Stash it with a key for as many bonus cards from the sea as you stash.'],
      map: ['Map', 'See 3 random cards from the sea and play one.'],
      spyglass: ['Spyglass', 'Only you see the next card. Then draw it or stash.'],
      sword: ['Sword', 'Steal the top card of a suit you don\u2019t have, and play it.'],
      kraken: ['Kraken', 'You must play 2 more cards before you can stash.'],
      mermaid: ['Mermaid', 'No power, but worth 4 to 9 points instead of 2 to 7.'],
    },
    captain: {
      legend: ['Sea Legend', 'Your mermaid scores 5 more.'],
      sweetheart: ['Sweetheart', 'Mermaids you draw go straight to your stash.'],
      pickpocket: ['Pickpocket', 'Your key and chest bonus comes from an opponent\u2019s stash.'],
      goldnose: ['Gold Nose', 'Your key and chest give twice the bonus.'],
      chartmaster: ['Chart Master', 'Your maps show the whole sea.'],
      broadside: ['Broadside', 'Your cannons sink the whole stack.'],
      magpie: ['Magpie', 'You keep the cards your cannons hit.'],
      powder: ['Wet Powder', 'Opponents who draw a cannon hit their own stash.'],
      eagle: ['Eagle Eye', 'Your spyglass shows 3 cards.'],
      duelist: ['Duelist', 'Your swords can steal suits you already have.'],
      guard: ['Iron Guard', 'Opponents\u2019 swords can only steal krakens.'],
      pincher: ['Penny Pincher', 'Your hooks, and the cards they play, survive a bust.'],
      twohooks: ['Two Hooks', 'Your hooks play 2 cards.'],
      harbor: ['Safe Harbor', 'Your anchor and the 2 cards after it survive a bust too.'],
      tamer: ['Kraken Tamer', 'Krakens you draw go straight to your stash.'],
      bait: ['Monster Bait', 'Opponents\u2019 krakens demand 4 cards.'],
      davy: ['Davy Jones', 'Choose an opponent. You get what they lose in a bust.'],
    },
    chooseCaptain: 'Choose your captain', chooseTarget: 'Whose busts do you want?', captainWait: 'Waiting for {names}', haunts: 'Waits for {name} to bust',
    card: '{suit} {n}', stackOf: '{suit} {n}, {count} in the stack', noStack: 'No {suit}', deck: 'Deck, {n} cards left', sea: 'The sea', seaCount: 'Sea {n}', points: '{n} points', cards: '{n} cards',
    haul: 'Haul', stash: 'Stash', drawCard: 'Draw a card',
    turnOf: '{name}\u2019s turn', yourTurn: 'Your turn',
    drawFirst: 'Tap the deck to draw', drawOrStash: 'Draw again, or stash your haul', mustDraw: ['', 'The kraken wants 1 more card', 'The kraken wants {n} more cards'], drawing: 'Drawing or stashing\u2026', spying: 'Knows what comes next\u2026',
    ask: { hook: 'Hook: play one of your top cards', cannon: 'Cannon: sink a top card', misfire: 'Wet powder: lose one of your own', sword: 'Sword: steal a top card', map: 'Map: play one of these', rob: 'Whose stash gives the bonus?' },
    asking: { hook: 'Choosing what to hook', cannon: 'Aiming the cannon', misfire: 'The cannon misfires', sword: 'Choosing what to steal', map: 'Reading the map', rob: 'Picking a pocket' },
    did: { bust: 'Overboard!', safe: 'Overboard, but some is saved', stash: 'Stashed', bonus: ['', '1 bonus card', '{n} bonus cards'], dry: 'The deck is empty' },
    youWin: 'You win', wins: '{name} wins', tie: 'Shared win: {names}', moreCards: 'Tied on points, but with more cards',
    rules: [
      ['Goal', 'Have the most points when the deck runs out. Only your highest card of each suit counts.'],
      ['Your turn', 'Tap the deck to draw a card into your haul. Its power happens at once. Then draw again, or stash the haul to keep it.'],
      ['Overboard', 'If a suit is already in your haul, everything goes into the sea and your turn ends. This also counts for cards you hook, steal or find on a map.'],
      ['Stacks', 'Stashed cards are stacked by suit, highest on top. Only top cards can be hit, stolen or hooked.'],
      ['Key and chest', 'The bonus only comes when you stash both together, not when an anchor saves them.'],
      ['Captains', 'If the host turns them on, everyone chooses one of two powers for the whole game. Hold or hover a captain or a card to read what it does.'],
      ['Ending', 'The turn that empties the deck is the last. A tie goes to whoever has more cards.'],
      ['5 or 6 players', 'Two decks are used together.'],
    ],
    powers: 'Powers',
  },
};

export const LANGUAGES = { en: 'English' };
const KEY = 'overboard:lang';
// Which of our languages suits a browser language such as en-GB.
export const matchLanguage = tag => (/^en\b/i.test(tag) ? 'en' : null);
let current = 'en';
export const language = () => current;
export function setLanguage(tag, keep = true) {
  if (!STRINGS[tag]) return;
  current = tag;
  if (globalThis.document) document.documentElement.lang = tag;
  if (keep) try { localStorage.setItem(KEY, tag); } catch {}
}
let saved;
try { saved = globalThis.localStorage?.getItem(KEY); } catch {}
// The player's own choice first, then the device's languages in order.
setLanguage(STRINGS[saved] ? saved : (globalThis.navigator?.languages ?? []).map(matchLanguage).find(Boolean) ?? 'en', false);

export const t = (key, vars = {}) => {
  const s = STRINGS[current][key] ?? STRINGS.en[key] ?? key;
  return typeof s === 'string' ? fill(s, vars) : s;
};
export const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);

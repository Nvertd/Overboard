// The page lives on GitHub Pages and talks to the Cloudflare Worker below.
// Anywhere else (npm run dev, or the Worker's own address) the page and the
// game server share one address.
export const WORKER_URL = location.hostname.endsWith('github.io') ? 'https://overboard.nvertd.workers.dev' : '';

// The page that lists all the games.
export const GAMES_URL = 'https://nvertd.github.io/Nvertd-Games/';

// Where connection reports and debug logs go. The player confirms each one on GitHub.
export const REPORT_REPO = 'Nvertd/Overboard';
export const LOG_BRANCH = 'debug-logs'; // separate branch, so saving a log never redeploys the site

// What players see in the change log, newest first. Small changes made close together share one
// entry, and the ones nobody would miss are left out. build is the one a change came with.
// Write 'new' for a new entry: `npm run stamp` fills in the build.
export const CHANGES = [
  {
    date: '2026-12-27',
    items: [
      { build: '45de545', en: 'Japanese', 'zh-Hant': '日文', ja: '日本語' },
    ],
  },
  {
    date: '2026-12-23',
    items: [
      { build: '6cc53ca', en: 'Playful cards on the home page', 'zh-Hant': '首頁的牌可以玩了', ja: 'ホーム画面のカードで遊べる' },
      { build: '4ca6d77', en: 'Player colors and a leaderboard', 'zh-Hant': '玩家專屬顏色和排行榜', ja: 'プレイヤーの色とランキング' },
      { build: '823f74e', en: 'More room on phones, clearer sea cards', 'zh-Hant': '手機牌桌更寬敞，海裡的牌更清楚', ja: 'スマホのテーブルを広く、海のカードを見やすく' },
      { build: 'db323bd', en: 'Captain abilities shown on the table', 'zh-Hant': '牌桌上直接顯示船長能力', ja: '船長の能力をテーブルに表示' },
      { build: 'a0f03b5', en: 'Traditional Chinese', 'zh-Hant': '繁體中文', ja: '繁体字中国語' },
      { build: '00a66b4', en: 'First version', 'zh-Hant': '第一個版本', ja: '最初のバージョン' },
    ],
  },
];

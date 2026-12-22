// Bilingual UI text for Lantern Bay Grand Prix. English is the default;
// press L or click the language button to switch to Chinese.
export const TEXT = {
  en: {
    title: 'LANTERN BAY', title2: 'GRAND PRIX',
    subtitle: '8 karts · 5 laps · one harbour at sunset',
    start: 'START RACE', again: 'RACE AGAIN',
    controls: 'Drive WASD / Arrows · Drift SHIFT · Item SPACE · Pause P · Sound M · Language L',
    controls2: 'Hold the mouse to steer toward the pointer. Find the dirt shortcut!',
    lap: 'LAP', pos: 'POS', time: 'TIME', best: 'BEST', speed: 'km/h',
    item: 'ITEM', empty: '—', you: 'YOU',
    go: 'GO!', lapMsg: n => `LAP ${n}`, finalLap: 'FINAL LAP!',
    finish: 'FINISH!', results: 'RESULTS', winner: 'You win the Lantern Bay Cup!',
    placed: p => `You finished ${p} of 8`, paused: 'PAUSED — P to resume',
    items: { chili: 'Turbo Chili', triple: 'Triple Chili', bubble: 'Bubble Shield',
             oil: 'Oil Slick', plane: 'Paper Plane' },
    itemHint: 'SPACE to use', shortcut: 'SHORTCUT?',
    standings: 'STANDINGS', langBtn: '中文',
  },
  zh: {
    title: '灯笼湾', title2: '大奖赛',
    subtitle: '8 辆卡丁车 · 5 圈 · 日落时的海港',
    start: '开始比赛', again: '再来一局',
    controls: '驾驶 WASD / 方向键 · 漂移 SHIFT · 道具 空格 · 暂停 P · 声音 M · 语言 L',
    controls2: '按住鼠标可朝指针方向转向。试试找找土路近道！',
    lap: '圈数', pos: '名次', time: '时间', best: '最快圈', speed: '公里/时',
    item: '道具', empty: '—', you: '你',
    go: '出发！', lapMsg: n => `第 ${n} 圈`, finalLap: '最后一圈！',
    finish: '完赛！', results: '比赛结果', winner: '你赢得了灯笼湾奖杯！',
    placed: p => `你获得第 ${p} 名（共 8 名）`, paused: '已暂停 — 按 P 继续',
    items: { chili: '涡轮辣椒', triple: '三连辣椒', bubble: '泡泡护盾',
             oil: '油渍', plane: '纸飞机' },
    itemHint: '按空格使用', shortcut: '近道？',
    standings: '实时排名', langBtn: 'EN',
  },
};
export let lang = 'en';
export function toggleLang() { lang = lang === 'en' ? 'zh' : 'en'; return lang; }
export function t() { return TEXT[lang]; }
export function fmtTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

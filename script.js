// ---------- hard mode (persists across a full reset, unlike normal progress) ----------
const HARDMODE_KEY = 'birthdayQuestHardMode';
window.hardMode = (() => {
  try { return localStorage.getItem(HARDMODE_KEY) === 'true'; } catch (e) { return false; }
})();

// ---------- New Game+ (unlocked once the quest is finished — remixed riddles, faster boss) ----------
// read synchronously, same as hardMode above, so every scene script's module-level constants
// (computed once at page parse time, before the player does anything) already see the right value
const NEWGAMEPLUS_KEY = 'birthdayQuestNewGamePlus';
const NGPLUS_ACHIEVEMENT_KEY = 'birthdayQuestNGPlusAchievement';
window.newGamePlus = (() => {
  try { return localStorage.getItem(NEWGAMEPLUS_KEY) === 'true'; } catch (e) { return false; }
})();
function hasNGPlusAchievement() {
  try { return localStorage.getItem(NGPLUS_ACHIEVEMENT_KEY) === 'true'; } catch (e) { return false; }
}

// ---------- playthrough timer ----------
window.questStartTime = window.questStartTime || Date.now();

// ---------- stars (3 parallax depths + occasional shooting stars) ----------
const starsEl = document.getElementById('stars');
const REDUCED_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const STAR_LAYERS = [
  { count: 46, size: 1, opacity: 0.45, shift: 6 },   // far: tiny, barely moves
  { count: 26, size: 2, opacity: 0.7,  shift: 14 },  // middle
  { count: 9,  size: 3, opacity: 0.95, shift: 28 },  // near: few, bright, moves most
];
const starLayerEls = STAR_LAYERS.map(function (cfg, li) {
  const layer = document.createElement('div');
  layer.className = 'star-layer star-layer-' + (li + 1);
  for (let i = 0; i < cfg.count; i++) {
    const st = document.createElement('div');
    st.className = 'star';
    st.style.left = Math.random() * 100 + '%';
    st.style.top = Math.random() * 88 + '%';
    st.style.width = st.style.height = cfg.size + 'px';
    st.style.setProperty('--star-op', cfg.opacity);
    st.style.animationDelay = (Math.random() * 4) + 's';
    st.style.animationDuration = (3 + Math.random() * 4) + 's';
    if (cfg.size >= 3) st.style.boxShadow = '0 0 6px 1px rgba(240,212,138,0.55)';
    layer.appendChild(st);
  }
  starsEl.appendChild(layer);
  return layer;
});

// subtle parallax: mouse on desktop, device tilt on phones — each layer moves by its own amount
if (!REDUCED_MOTION) {
  let tx = 0, ty = 0, cx = 0, cy = 0, rafOn = false;
  function parallaxFrame() {
    cx += (tx - cx) * 0.08;
    cy += (ty - cy) * 0.08;
    starLayerEls.forEach(function (layer, i) {
      const k = STAR_LAYERS[i].shift;
      layer.style.transform = 'translate3d(' + (cx * k).toFixed(2) + 'px,' + (cy * k).toFixed(2) + 'px,0)';
    });
    if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) requestAnimationFrame(parallaxFrame);
    else rafOn = false;
  }
  function kick() { if (!rafOn) { rafOn = true; requestAnimationFrame(parallaxFrame); } }
  document.addEventListener('mousemove', function (e) {
    tx = (e.clientX / window.innerWidth - 0.5) * -1;
    ty = (e.clientY / window.innerHeight - 0.5) * -1;
    kick();
  });
  window.addEventListener('deviceorientation', function (e) {
    if (e.gamma == null || e.beta == null) return;
    tx = Math.max(-1, Math.min(1, e.gamma / 30)) * -0.5;
    ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30)) * -0.5;
    kick();
  });

  // shooting stars: one every ~8-18 seconds
  function spawnShootingStar() {
    if (!document.hidden) {
      const el = document.createElement('div');
      el.className = 'shooting-star';
      el.style.left = (8 + Math.random() * 70) + '%';
      el.style.top = (4 + Math.random() * 38) + '%';
      el.style.setProperty('--dx', (220 + Math.random() * 160) + 'px');
      el.style.setProperty('--dy', (110 + Math.random() * 90) + 'px');
      starsEl.appendChild(el);
      setTimeout(function () { el.remove(); }, 1400);
    }
    setTimeout(spawnShootingStar, 8000 + Math.random() * 10000);
  }
  setTimeout(spawnShootingStar, 3500);
  window.spawnShootingStar = spawnShootingStar;
}

// ---------- embers (ambient particle field — color + density shift per zone via CSS, see .ember-gN rules) ----------
const emberField = document.getElementById('embers');
const EMBER_COUNT = 26;
for (let i = 0; i < EMBER_COUNT; i++) {
  const e = document.createElement('div');
  // three interleaved groups so a zone can thin the field out (hide a group) for a tenser feel,
  // or leave everything visible for a denser, dreamier one — all via CSS, no JS per-scene rebuild
  e.className = 'ember ember-g' + (i % 3);
  e.style.left = Math.random() * 100 + '%';
  e.style.animationDelay = (Math.random() * 9) + 's';
  e.style.setProperty('--drift', (Math.random() * 60 - 30) + 'px');
  emberField.appendChild(e);
}

// ---------- shared stats (filled in by mini-games, shown in the final report) ----------
window.questStats = {
  riddleWrongAnswers: 0,
  fateRerolls: 0,
  memoryMistakes: 0,
  hallMisses: 0,
  alchemyMistakes: 0,
  bossMisses: 0,
};

// ---------- inventory ----------
const ITEMS = {
  riddles: { icon: '📜', name: 'Древний свиток' },
  fate:    { icon: '🎲', name: 'Кость судьбы' },
  memory:  { icon: '🗝', name: 'Ключ памяти' },
  alchemy: { icon: '🧪', name: 'Флакон эликсира' },
  hall:    { icon: '💎', name: 'Осколок молнии' },
  boss:    { icon: '🦴', name: 'Клык поверженного стража' },
};

function renderInventory(justEarnedId) {
  const row = document.getElementById('inventoryRow');
  if (!row) return;
  row.innerHTML = '';

  Object.keys(ITEMS).forEach(id => {
    const idx = quests.findIndex(q => q.id === id);
    const earned = idx !== -1 && idx <= progress;
    const item = ITEMS[id];

    const slot = document.createElement('div');
    slot.className = 'inv-slot' + (earned ? ' filled' : '') + (id === justEarnedId ? ' pop' : '');
    slot.title = earned ? item.name : '???';
    slot.textContent = earned ? item.icon : '';
    row.appendChild(slot);
  });
}

// ---------- easter egg: 10 rapid clicks anywhere ----------
const EGG_JOKES = [
  { icon: '🥩', title: 'ГОВЯЖЬЯ ГОЛОВА НАЙДЕНА', desc: '+100 к настроению' },
  { icon: '🐉', title: 'Дракон впечатлён твоей настойчивостью', desc: 'Но сундук от этого быстрее не откроется' },
  { icon: '🎉', title: 'Тайный клик-квест пройден!', desc: 'Награда — твоя собственная гордость' },
];

let eggClickTimes = [];
document.addEventListener('click', () => {
  const now = Date.now();
  eggClickTimes.push(now);
  eggClickTimes = eggClickTimes.filter(t => now - t < 4000);
  if (eggClickTimes.length >= 10) {
    eggClickTimes = [];
    showEggToast(EGG_JOKES[Math.floor(Math.random() * EGG_JOKES.length)]);
  }
});

function showEggToast({ icon, title, desc }) {
  if (window.questAudio) window.questAudio.playAchievementChime();
  const toast = document.getElementById('eggToast');
  if (!toast) return;
  document.getElementById('eggIcon').textContent = icon;
  document.getElementById('eggTitle').textContent = title;
  document.getElementById('eggDesc').textContent = desc;
  toast.classList.add('show');
  clearTimeout(showEggToast._t);
  showEggToast._t = setTimeout(() => toast.classList.remove('show'), 3400);
}

// ---------- save / resume progress ----------
const SAVE_KEY = 'birthdayQuestSave';

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      progress,
      selectedHero: window.selectedHero || null,
      riddleDifficulty: window.riddleDifficulty || null,
      secretFound: !!window.secretFound,
      questStats: window.questStats,
    }));
  } catch (e) { /* localStorage unavailable — ignore */ }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function clearGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(HARDMODE_KEY);
    localStorage.removeItem(NEWGAMEPLUS_KEY);
  } catch (e) { /* ignore */ }
}

function startHardMode() {
  try {
    localStorage.setItem(HARDMODE_KEY, 'true');
    localStorage.removeItem(SAVE_KEY);
  } catch (e) { /* ignore */ }
  location.reload();
}
window.startHardMode = startHardMode;

function startNewGamePlus() {
  try {
    localStorage.setItem(NEWGAMEPLUS_KEY, 'true');
    localStorage.setItem(HARDMODE_KEY, 'true'); // NG+ always plays on the harder footing
    localStorage.removeItem(SAVE_KEY);
  } catch (e) { /* ignore */ }
  location.reload();
}
window.startNewGamePlus = startNewGamePlus;

window.saveGame = saveGame;

// ---------- confetti burst ----------
function spawnConfetti(count = 70) {
  const layer = document.getElementById('confettiLayer');
  if (!layer) return;
  const colors = ['#c8a24c', '#f0d48a', '#e1602e', '#e9e1cc'];

  for (let i = 0; i < count; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + '%';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDuration = (2.2 + Math.random() * 2) + 's';
    piece.style.animationDelay = (Math.random() * 0.4) + 's';
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    piece.style.width = (5 + Math.random() * 5) + 'px';
    piece.style.height = (10 + Math.random() * 8) + 'px';
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), 5000);
  }
}
window.spawnConfetti = spawnConfetti;

// ---------- money-reveal sparkle burst (distinct from the general confetti) ----------
function spawnMoneySparkles(count = 16) {
  const host = document.getElementById('finalItem');
  if (!host) return;
  let layer = document.getElementById('finalItemSparkle');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'finalItemSparkle';
    layer.className = 'final-item-sparkle';
    host.appendChild(layer);
  }
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    const angle = Math.random() * Math.PI * 2;
    const dist = 50 + Math.random() * 70;
    dot.style.setProperty('--sx', (Math.cos(angle) * dist) + 'px');
    dot.style.setProperty('--sy', (Math.sin(angle) * dist - 20) + 'px');
    dot.style.animationDelay = (Math.random() * 0.6) + 's';
    layer.appendChild(dot);
    setTimeout(() => dot.remove(), 2600);
  }
}
window.spawnMoneySparkles = spawnMoneySparkles;

// ---------- second easter egg layer: 5 clicks on the title ----------
let titleClickTimes = [];
document.addEventListener('DOMContentLoaded', () => {
  const title = document.querySelector('.title-main');
  if (!title) return;
  title.addEventListener('click', e => {
    e.stopPropagation();
    const now = Date.now();
    titleClickTimes.push(now);
    titleClickTimes = titleClickTimes.filter(t => now - t < 2500);
    if (titleClickTimes.length >= 5) {
      titleClickTimes = [];
      showEggToast({
        icon: '✨',
        title: 'СЕКРЕТ НАЙДЕН',
        desc: 'Название игры и правда светится. Или это просто золотая обводка.'
      });
    }
  });
});
const IDLE_LINES = [
  'Ну что, очко мамонта, играть будем? 😏',
  'Карта не убежит, но день рождения — да.',
  'Тс-с... кажется, где-то там ждёт сундук.',
  'Даже дракон уже заскучал, честно говоря.',
  'Может, глянешь на карту повнимательнее? Вдруг что-то заметишь.',
];

let idleTimer = null;
function resetIdleTimer() {
  clearTimeout(idleTimer);
  const mapScene = document.getElementById('scene-map');
  if (!mapScene || !mapScene.classList.contains('active')) return;
  idleTimer = setTimeout(showIdleHint, 22000 + Math.random() * 8000);
}
function showIdleHint() {
  const mapScene = document.getElementById('scene-map');
  if (!mapScene || !mapScene.classList.contains('active')) return;
  const hint = document.getElementById('mapHint');
  if (hint) hint.textContent = IDLE_LINES[Math.floor(Math.random() * IDLE_LINES.length)];
  resetIdleTimer();
}
document.addEventListener('click', resetIdleTimer);
document.addEventListener('keydown', resetIdleTimer);

// ---------- companion spirit ----------
const COMPANION_LINES = {
  'scene-riddles': [
    'Загадки любят тишину. Не тороплюсь тебя торопить.',
    'Тут главное — не спешить. Спешка любит путать ответы.'
  ],
  'scene-fate': [
    'О, кубики! Обожаю кубики.',
    'Судьба сегодня как будто в хорошем настроении. Как будто.'
  ],
  'scene-memory': [
    'Тсс. Смотри внимательно. Я подожду в сторонке.',
    'Руны не любят суету. И я тоже, если честно.'
  ],
  'scene-alchemy': [
    'Осторожно с котлом — у него характер.',
    'Помню, как сам однажды всё перепутал. Дважды.'
  ],
  'scene-hall': [
    'Готовься. Момент придёт быстрее, чем кажется.',
    'Не моргай. Впрочем... моргай, я присмотрю за тебя.'
  ],
  'scene-boss': [
    'Он крепнет от твоих промахов. Бей точно.',
    'Страж силён, но не терпелив. Это твой шанс.'
  ],
};

function showCompanion(text) {
  const bubble = document.getElementById('companionBubble');
  const textEl = document.getElementById('companionText');
  if (!bubble || !textEl) return;
  textEl.textContent = text;
  bubble.classList.add('show');
  clearTimeout(showCompanion._t);
  showCompanion._t = setTimeout(() => bubble.classList.remove('show'), 4200);
}

// tips given when the player actively asks the ghost for help (click), distinct from the
// automatic greeting lines above — these are about what to actually DO, not flavor
const HINT_LINES = {
  'scene-intro': ['Жми «Начать приключение», когда будешь готов(а).'],
  'scene-hero': ['Выбери класс и уровень сложности — оба нужны, чтобы продолжить.'],
  'scene-riddles': [
    'Не спеши — перечитай вопрос ещё раз, если что-то не сходится.',
    'Ошибёшься дважды — и я сама подскажу ответ.'
  ],
  'scene-fate': [
    'Просто жми и жди — рано или поздно судьба сдастся.',
    'Не 20? Жми «Перебросить», это бесплатно.'
  ],
  'scene-memory': [
    'Смотри на цвет и слушай тон — вместе запомнить легче.',
    'Ошибся — не страшно, я повторю последовательность заново.'
  ],
  'scene-alchemy': [
    'История попыток внизу — используй её, чтобы сузить варианты.',
    'Молния никогда не входит в рецепт. Прими это как факт.'
  ],
  'scene-hall': [
    'Лучше нажать чуть раньше, чем чуть позже.',
    'Пробел работает не хуже кнопки — что удобнее.'
  ],
  'scene-boss': [
    'Бей ту иконку, что горит сверху — не ошибись с целью.',
    'Промах лечит стража. Лучше подожди на долю секунды дольше, чем поспеши.'
  ],
  'scene-chest': ['Открой сердце — там письмо. Прочитай не торопясь.'],
  'scene-secret': ['Выбери любую реплику — тут нет правильного ответа.'],
};

function getCompanionHint() {
  const activeScene = document.querySelector('.scene.active');
  if (!activeScene) return 'Ищи путь вперёд.';
  const id = activeScene.id;

  if (id === 'scene-map') {
    const nextQuest = quests[progress + 1];
    if (!nextQuest) return 'Кажется, тут больше нечего искать. Странно.';
    if (nextQuest.id === 'chest') return 'Все испытания позади — жми на сундук!';
    return `Загляни в «${nextQuest.label}» — эта точка сейчас светится ярче остальных.`;
  }

  const hints = HINT_LINES[id];
  if (hints) return hints[Math.floor(Math.random() * hints.length)];
  return 'Тут нет неправильных шагов, кроме тех, что не сделаны.';
}

document.addEventListener('DOMContentLoaded', () => {
  const avatar = document.getElementById('companionAvatar');
  if (avatar) avatar.addEventListener('click', () => showCompanion(getCompanionHint()));
});

// ---------- scene switching ----------
const ZONE_SCENES = {
  riddles: 'riddles', fate: 'fate', memory: 'memory', alchemy: 'alchemy',
  hall: 'hall', boss: 'boss', secret: 'secret'
};

// ---------- chapter title cards — a brief cinematic beat when entering each real trial ----------
const CHAPTER_TITLES = {
  riddles: { num: 'Испытание I', title: 'Зал Загадок', sub: 'Разум решает то, чего не решает сила' },
  fate:    { num: 'Испытание II', title: 'Испытание Судьбы', sub: 'Кубик не ошибается — ошибается тот, кто боится бросить' },
  memory:  { num: 'Испытание III', title: 'Испытание Мудрости', sub: 'Руны говорят лишь однажды' },
  alchemy: { num: 'Испытание IV', title: 'Мастерская Зельевара', sub: 'Даже ошибка — часть рецепта' },
  hall:    { num: 'Испытание V', title: 'Финальный Зал', sub: 'Момент решает всё' },
  boss:    { num: 'Испытание VI', title: 'Логово Стража', sub: 'Последний рубеж перед сокровищницей' },
};

function showChapterCard(entry) {
  const card = document.getElementById('chapterCard');
  if (!card || !entry) return;
  document.getElementById('chapterCardNum').textContent = entry.num || '';
  document.getElementById('chapterCardTitle').textContent = entry.title || '';
  document.getElementById('chapterCardSub').textContent = entry.sub || '';

  card.classList.remove('show');
  void card.offsetWidth; // restart the entrance transition even if triggered again quickly
  card.classList.add('show');
  clearTimeout(showChapterCard._t);
  showChapterCard._t = setTimeout(() => card.classList.remove('show'), 2000);
}

function showScene(id) {
  document.querySelectorAll('.scene').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  if (window.questAudio && window.questAudio.playTransition) window.questAudio.playTransition();

  const zoneId = id.replace('scene-', '');
  if (window.questAudio && window.questAudio.setZoneAccent) {
    window.questAudio.setZoneAccent(ZONE_SCENES[zoneId] || 'default');
  }
  document.body.className = document.body.className.replace(/\bzone-\S+/g, '').trim();
  if (ZONE_SCENES[zoneId]) document.body.classList.add('zone-' + zoneId);

  const hasChapterCard = !!CHAPTER_TITLES[zoneId];
  if (hasChapterCard) showChapterCard(CHAPTER_TITLES[zoneId]);

  const lines = COMPANION_LINES[id];
  if (lines) {
    // wait out the chapter card's fullscreen moment first, so the greeting isn't hidden behind it
    setTimeout(() => showCompanion(lines[Math.floor(Math.random() * lines.length)]), hasChapterCard ? 2150 : 550);
  }
}

// ---------- first-run name card ----------
const NAMECARD_SEEN_KEY = 'birthdayQuestNameSeen';
function hasSeenNamecard() {
  try { return localStorage.getItem(NAMECARD_SEEN_KEY) === 'true'; } catch (e) { return true; }
}
function markNamecardSeen() {
  try { localStorage.setItem(NAMECARD_SEEN_KEY, 'true'); } catch (e) { /* ignore */ }
}

function playNamecardThenContinue(next) {
  if (hasSeenNamecard()) { next(); return; }
  markNamecardSeen();
  showScene('scene-namecard');

  let advanced = false;
  const advance = () => {
    if (advanced) return;
    advanced = true;
    document.removeEventListener('click', advance);
    next();
  };
  // auto-advance once the reveal has had time to land, or let an impatient click skip it
  setTimeout(advance, 3400);
  setTimeout(() => document.addEventListener('click', advance), 400);
}

const minLoadingTime = new Promise(resolve => setTimeout(resolve, 3200));
const fontsReady = (document.fonts && document.fonts.ready)
  ? Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 4000))])
  : Promise.resolve();

Promise.all([minLoadingTime, fontsReady]).then(() => {
  const saved = loadGame();
  playNamecardThenContinue(() => {
    if (saved && saved.progress > 0) {
      progress = saved.progress;
      window.selectedHero = saved.selectedHero;
      window.riddleDifficulty = saved.riddleDifficulty;
      window.secretFound = saved.secretFound;
      if (saved.questStats) window.questStats = saved.questStats;

      const label = document.getElementById('heroClassLabel');
      if (label && saved.selectedHero) label.textContent = ` — ${saved.selectedHero}`;

      const ngBadge = document.getElementById('ngPlusBadge');
      if (ngBadge) ngBadge.style.display = window.newGamePlus ? 'inline-block' : 'none';

      if (window.questAudio) window.questAudio.start();
      showScene('scene-map');
      buildMap();
      setTimeout(() => showAchievement({ icon: '💾', title: 'С возвращением!', desc: 'Прогресс восстановлен' }), 500);
    } else {
      showScene('scene-intro');
    }
  });
});

document.getElementById('startBtn').addEventListener('click', () => {
  if (window.questAudio) window.questAudio.start();
  showScene('scene-hero');
});

// ---------- hero select ----------
let selectedHero = null;
let selectedDifficulty = null;

document.addEventListener('DOMContentLoaded', () => {
  const options = document.querySelectorAll('.hero-option');
  const diffOptions = document.querySelectorAll('#startDifficultyOptions .difficulty-btn');
  const confirmBtn = document.getElementById('heroConfirmBtn');

  function refreshConfirmState() {
    confirmBtn.disabled = !(selectedHero && selectedDifficulty);
  }

  // arriving here via the "Пройти на харде" / "New Game+" replay buttons — honor that choice automatically
  if (window.hardMode) {
    const hardBtn = document.querySelector('#startDifficultyOptions [data-difficulty="hard"]');
    if (hardBtn) {
      hardBtn.classList.add('selected');
      selectedDifficulty = 'hard';
    }
  }
  // New Game+ locks the difficulty to hard — no point offering the easy path back
  if (window.newGamePlus) {
    const easyBtn = document.querySelector('#startDifficultyOptions [data-difficulty="easy"]');
    if (easyBtn) easyBtn.disabled = true;
  }

  options.forEach(opt => {
    opt.addEventListener('click', () => {
      options.forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedHero = opt.dataset.class;
      refreshConfirmState();
    });
  });

  diffOptions.forEach(opt => {
    opt.addEventListener('click', () => {
      diffOptions.forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedDifficulty = opt.dataset.difficulty;
      refreshConfirmState();
    });
  });

  if (confirmBtn) {
    confirmBtn.addEventListener('click', () => {
      if (!selectedHero || !selectedDifficulty) return;
      window.selectedHero = selectedHero;
      window.hardMode = window.newGamePlus ? true : (selectedDifficulty === 'hard');
      try { localStorage.setItem(HARDMODE_KEY, window.hardMode ? 'true' : 'false'); } catch (e) { /* ignore */ }

      const label = document.getElementById('heroClassLabel');
      if (label) label.textContent = ` — ${selectedHero}`;
      const hardBadge = document.getElementById('hardModeBadge');
      if (hardBadge) hardBadge.style.display = window.hardMode ? 'inline-block' : 'none';
      const ngBadge = document.getElementById('ngPlusBadge');
      if (ngBadge) ngBadge.style.display = window.newGamePlus ? 'inline-block' : 'none';

      showScene('scene-map');
      buildMap();
      saveGame();
    });
  }
});

// ---------- map data ----------
const quests = [
  { id: 'guild',   icon: '🏕', label: 'Гильдия героев',       x: 200, y: 730 },
  { id: 'riddles', icon: '🧩', label: 'Зал загадок',          x: 95,  y: 639 },
  { id: 'fate',    icon: '🎲', label: 'Испытание судьбы',     x: 305, y: 547 },
  { id: 'memory',  icon: '🧠', label: 'Испытание мудрости',   x: 95,  y: 456 },
  { id: 'alchemy', icon: '🧪', label: 'Мастерская зелий',     x: 305, y: 364 },
  { id: 'hall',    icon: '🏰', label: 'Финальный зал',        x: 95,  y: 273 },
  { id: 'boss',    icon: '👹', label: 'Логово стража',        x: 305, y: 181 },
  { id: 'chest',   icon: '<svg class="chest-svg" viewBox="0 0 64 56" width="1em" height="0.875em" aria-label="сундук" role="img"><path d="M6 22 Q6 6 32 6 Q58 6 58 22 Z" fill="#8b4a1f" stroke="#3b1d0a" stroke-width="2"/><path d="M14 22 Q14 9 20 7.5 M50 22 Q50 9 44 7.5" fill="none" stroke="#e2b04a" stroke-width="4"/><rect x="6" y="22" width="52" height="30" rx="2" fill="#a0582a" stroke="#3b1d0a" stroke-width="2"/><path d="M6 30 H58 M6 44 H58" stroke="#6e3a17" stroke-width="1.5"/><rect x="12" y="22" width="6" height="30" fill="#e2b04a" stroke="#7a5a1a" stroke-width="1"/><rect x="46" y="22" width="6" height="30" fill="#e2b04a" stroke="#7a5a1a" stroke-width="1"/><rect x="4" y="20" width="56" height="5" rx="1.5" fill="#e2b04a" stroke="#7a5a1a" stroke-width="1"/><rect x="26" y="20" width="12" height="15" rx="2" fill="#f0d48a" stroke="#7a5a1a" stroke-width="1.2"/><circle cx="32" cy="27" r="2" fill="#3b1d0a"/><rect x="31" y="27" width="2" height="5" fill="#3b1d0a"/></svg>', label: 'Легендарный артефакт', x: 200, y: 90  },
];

// number of the middle challenges completed so far
let progress = 0;

function stateFor(i) {
  if (i === 0) return 'done';
  if (i <= progress) return 'done';
  if (i === progress + 1) return 'current';
  return 'locked';
}

function buildPath(upTo) {
  let d = `M ${quests[0].x} ${quests[0].y}`;
  for (let i = 1; i <= upTo && i < quests.length; i++) {
    const prev = quests[i - 1], cur = quests[i];
    const midY = (prev.y + cur.y) / 2;
    d += ` C ${prev.x} ${midY}, ${cur.x} ${midY}, ${cur.x} ${cur.y}`;
  }
  return d;
}

function buildMap() {
  const svg = document.getElementById('mapSvg');
  svg.innerHTML = '';

  // full dashed trail
  const trailBase = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  trailBase.setAttribute('d', buildPath(quests.length - 1));
  trailBase.setAttribute('class', 'trail');
  svg.appendChild(trailBase);

  // lit portion up to current progress
  const litIndex = Math.max(1, progress + 1);
  const trailLit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  trailLit.setAttribute('d', buildPath(litIndex));
  trailLit.setAttribute('class', 'trail lit');
  svg.appendChild(trailLit);

  quests.forEach((q, i) => {
    const st = stateFor(i);
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'node ' + st);
    g.setAttribute('transform', `translate(${q.x},${q.y})`);

    const radius = (i === 0 || i === quests.length - 1) ? 30 : 26;

    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    ring.setAttribute('class', 'ring');
    ring.setAttribute('r', radius);
    g.appendChild(ring);

    if (q.icon.charAt(0) === '<') {
      // drawn icon (the treasure chest): nest it as its own small svg, centred in the ring
      const holder = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      holder.innerHTML = q.icon.replace('width="1em" height="0.875em"', 'x="-20" y="-18" width="40" height="35"');
      g.appendChild(holder);
    } else {
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      icon.setAttribute('class', 'icon');
      icon.textContent = q.icon;
      g.appendChild(icon);
    }

    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('class', 'label');
    label.setAttribute('y', radius + 18);
    label.textContent = q.label;
    g.appendChild(label);

    if (st !== 'locked') {
      g.addEventListener('click', () => onNodeClick(q, i, st));
    }

    svg.appendChild(g);
  });

  // hidden secret spot — barely visible, rewards curious clicking
  const secretSpot = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  secretSpot.setAttribute('x', 350);
  secretSpot.setAttribute('y', 775);
  secretSpot.setAttribute('class', 'secret-spot');
  secretSpot.textContent = '🍄';
  secretSpot.addEventListener('click', () => {
    if (window.questHandlers.secret) window.questHandlers.secret();
  });
  svg.appendChild(secretSpot);

  document.getElementById('progressTag').textContent = `${progress} / ${quests.length - 2} испытаний`;
  const hardBadge = document.getElementById('hardModeBadge');
  if (hardBadge) hardBadge.style.display = window.hardMode ? 'inline-block' : 'none';

  const vignette = document.getElementById('vignette');
  if (vignette) {
    const total = quests.length - 2;
    vignette.style.opacity = String(Math.min(0.75, (progress / total) * 0.75));
  }

  renderInventory();
  resetIdleTimer();
}

function onNodeClick(q, i, st) {
  const hint = document.getElementById('mapHint');
  const handler = window.questHandlers && window.questHandlers[q.id];

  if (st === 'done') {
    if (q.id === 'chest') {
      hint.textContent = 'Сундук уже открыт — но заглянуть внутрь ещё раз можно.';
    } else {
      hint.textContent = `«${q.label}» уже пройдено — играешь просто ради удовольствия, прогресс не изменится.`;
    }
    if (handler) handler();
    return;
  }

  if (handler) {
    handler();
  } else {
    // placeholder for mini-games not built yet
    hint.textContent = `Открывается «${q.label}»... (эта мини-игра появится на следующем этапе)`;
  }
}

// ---------- shared helpers used by mini-games in scenes/*.js ----------

// Call this from a mini-game when the player wins, e.g. completeQuest('riddles', {title:'Острый ум', desc:'Загадка разгадана', icon:'🏆'})
function completeQuest(id, achievement) {
  const idx = quests.findIndex(q => q.id === id);
  if (idx === -1) return;
  if (idx === progress + 1) progress = idx;

  showScene('scene-map');
  buildMap();
  renderInventory(id);
  saveGame();

  if (achievement) showAchievement(achievement);
}

// ---------- achievement flavor lines (a short witty aside under each award) ----------
const ACHIEVEMENT_FLAVOR = {
  'Острый ум': 'Сфинкс уже записался к тебе на курсы.',
  'Баловень судьбы': 'Кубик выпал и сам удивился.',
  'Память дракона': 'Дракон бы тоже хотел помнить, где спрятал золото.',
  'Зельевар': 'Котёл просит рецепт и автограф.',
  'Молниеносный': 'Быстрее, чем исчезает последний кусок торта.',
  'Победитель стража': 'Страж уже ищет, на кого списать поражение.',
  'Дотошный искатель': 'Где-то есть гриб, и ты его найдёшь.',
  'Легенда New Game+': 'Дважды герой: второй раз для коллекции.',
  'С возвращением!': 'Сохранение ждало тебя, как верный пёс.'
};
function flavorFor(title) { return ACHIEVEMENT_FLAVOR[title] || ''; }

function showAchievement({ icon = '🏆', title = '', desc = '' } = {}) {
  if (window.questAudio) window.questAudio.playAchievementChime();

  const toast = document.getElementById('achievementToast');
  const backdrop = document.getElementById('achievementBackdrop');
  document.getElementById('achievementIcon').textContent = icon;
  document.getElementById('achievementTitle').textContent = title;
  document.getElementById('achievementDesc').textContent = desc;
  let flavorEl = document.getElementById('achievementFlavor');
  if (!flavorEl) {
    flavorEl = document.createElement('div');
    flavorEl.id = 'achievementFlavor';
    flavorEl.className = 'achievement-flavor';
    document.getElementById('achievementDesc').insertAdjacentElement('afterend', flavorEl);
  }
  flavorEl.textContent = flavorFor(title);
  flavorEl.style.display = flavorEl.textContent ? '' : 'none';

  toast.classList.add('show');
  if (backdrop) backdrop.classList.add('show');
  clearTimeout(showAchievement._t);
  showAchievement._t = setTimeout(() => {
    toast.classList.remove('show');
    if (backdrop) backdrop.classList.remove('show');
  }, 3400);
}

// ---------- screen shake — was referenced from boss.js/fate.js/chest.js but never actually
// implemented anywhere, so those calls were silent no-ops. Implemented properly here.
function triggerShake(big) {
  document.body.classList.remove('shake-screen', 'shake-screen-big');
  void document.body.offsetWidth; // restart the animation even if called twice in a row
  document.body.classList.add(big ? 'shake-screen-big' : 'shake-screen');
}
window.triggerShake = triggerShake;

// registry that mini-game files (scenes/*.js) fill in, e.g. window.questHandlers.riddles = startRiddleQuest;
window.confirmLeaveChallenge = function () {
  return confirm('Точно хочешь вернуться на карту? Прогресс испытания не сохранится.');
};

// ---------- hidden dev panel (type "dev" anywhere — no modifier keys, so browsers never intercept it) ----------
// SKIPPABLE_QUESTS: mini-game scene ids that skipCurrentChallenge() knows how to instantly-complete
const SKIPPABLE_QUESTS = ['riddles', 'fate', 'memory', 'alchemy', 'hall', 'boss'];

function skipCurrentChallenge() {
  const active = document.querySelector('.scene.active');
  if (!active) return;
  const key = active.id.replace('scene-', '');
  if (!SKIPPABLE_QUESTS.includes(key)) return; // nothing to skip on map/letter/achievements/etc.
  completeQuest(key, { icon: '⏭️', title: 'Испытание пропущено', desc: 'Режим тестировщика' });
}
window.skipCurrentChallenge = skipCurrentChallenge;

let devKeyBuffer = '';
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // ignore actual shortcuts entirely
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return; // don't hijack riddle-answer typing
  devKeyBuffer = (devKeyBuffer + e.key.toLowerCase()).slice(-4);
  if (devKeyBuffer.endsWith('dev')) {
    const panel = document.getElementById('devPanel');
    if (panel) panel.classList.toggle('show');
    devKeyBuffer = '';
  } else if (devKeyBuffer.endsWith('skip')) {
    skipCurrentChallenge();
    devKeyBuffer = '';
  }
});

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.dev-jump').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.scene;
      const key = target.replace('scene-', '');
      if (target === 'scene-map') {
        showScene('scene-map');
        buildMap();
      } else if (window.questHandlers && window.questHandlers[key]) {
        window.questHandlers[key]();
      } else {
        showScene(target);
      }
    });
  });
  const skipBtn = document.getElementById('devSkipBtn');
  if (skipBtn) skipBtn.addEventListener('click', skipCurrentChallenge);
});

window.questHandlers = window.questHandlers || {};
window.showScene = showScene;
window.completeQuest = completeQuest;
window.showAchievement = showAchievement;

// ---------- achievements gallery ----------
const ACHIEVEMENTS = {
  riddles: { icon: '🏆', title: 'Острый ум',       desc: 'Все загадки Зала разгаданы' },
  fate:    { icon: '🎲', title: 'Баловень судьбы',  desc: 'Кубик выпал критическим успехом' },
  memory:  { icon: '🧠', title: 'Память дракона',   desc: 'Все шесть рун запомнены без ошибок' },
  alchemy: { icon: '🧪', title: 'Зельевар',         desc: 'Верный рецепт эликсира найден' },
  hall:    { icon: '⚡', title: 'Молниеносный',      desc: 'Пять точных попаданий подряд' },
  boss:    { icon: '👹', title: 'Победитель стража', desc: 'Страж повержен в Логове' },
};

function buildAchievementsList() {
  const list = document.getElementById('achievementsList');
  list.innerHTML = '';

  Object.keys(ACHIEVEMENTS).forEach(id => {
    const idx = quests.findIndex(q => q.id === id);
    const unlocked = idx !== -1 && idx <= progress;
    const data = ACHIEVEMENTS[id];

    const item = document.createElement('div');
    item.className = 'achievement-item ' + (unlocked ? 'unlocked' : 'locked');

    item.innerHTML = `
      <div class="a-icon">${unlocked ? data.icon : '❔'}</div>
      <div>
        <div class="a-title">${unlocked ? data.title : '???'}</div>
        <div class="a-desc">${unlocked ? data.desc : 'Пройди испытание, чтобы узнать награду'}</div>
        ${unlocked ? '<div class="a-flavor">' + flavorFor(data.title) + '</div>' : ''}
      </div>
    `;
    list.appendChild(item);
  });

  // secret bonus achievement, unlocked independently of the main quest chain
  const secretUnlocked = !!window.secretFound;
  const secretItem = document.createElement('div');
  secretItem.className = 'achievement-item ' + (secretUnlocked ? 'unlocked' : 'locked');
  secretItem.innerHTML = `
    <div class="a-icon">${secretUnlocked ? '🍄' : '❔'}</div>
    <div>
      <div class="a-title">${secretUnlocked ? 'Дотошный искатель' : '???'}</div>
      <div class="a-desc">${secretUnlocked ? 'Нашёл то, что не было отмечено на карте' : 'Где-то на карте спрятано что-то незаметное...'}</div>
        ${secretUnlocked ? '<div class="a-flavor">' + flavorFor('Дотошный искатель') + '</div>' : ''}
    </div>
  `;
  list.appendChild(secretItem);

  // New Game+ bonus achievement — a permanent trophy, independent of the active save/reset cycle
  const ngUnlocked = hasNGPlusAchievement();
  const ngItem = document.createElement('div');
  ngItem.className = 'achievement-item ' + (ngUnlocked ? 'unlocked' : 'locked');
  ngItem.innerHTML = `
    <div class="a-icon">${ngUnlocked ? '🌟' : '❔'}</div>
    <div>
      <div class="a-title">${ngUnlocked ? 'Легенда New Game+' : '???'}</div>
      <div class="a-desc">${ngUnlocked ? 'Прошёл(а) весь квест заново, в куда более суровом режиме' : 'Однажды дойдя до конца, можно начать всё сначала...'}</div>
        ${ngUnlocked ? '<div class="a-flavor">' + flavorFor('Легенда New Game+') + '</div>' : ''}
    </div>
  `;
  list.appendChild(ngItem);
}

// ---------- mastery rank (S/A/B/C) — a final grade on the end screen, based on total mistakes ----------
// hero epithet earned alongside the rank — a little wordplay on his name
const HERO_TITLES = { S: 'Несокрушимый', A: 'Стойкий', B: 'Настырный', C: 'Непотопляемый' };

function computeMasteryRank() {
  const s = window.questStats || {};
  const total = (s.riddleWrongAnswers || 0) + (s.fateRerolls || 0) + (s.memoryMistakes || 0)
    + (s.alchemyMistakes || 0) + (s.hallMisses || 0) + (s.bossMisses || 0);
  let letter, caption;
  if (total === 0) { letter = 'S'; caption = 'безупречное прохождение'; }
  else if (total <= 3) { letter = 'A'; caption = 'уверенная рука искателя'; }
  else if (total <= 7) { letter = 'B'; caption = 'достойное приключение'; }
  else { letter = 'C'; caption = 'главное — не как, а что в итоге'; }
  return { letter, caption, title: HERO_TITLES[letter] };
}
window.computeMasteryRank = computeMasteryRank;

// ---------- personal record between playthroughs — remembered across resets/NG+, on purpose ----------
const LAST_RUN_KEY = 'birthdayQuestLastRun';
const RANK_ORDER = { S: 4, A: 3, B: 2, C: 1 };

function loadLastRun() {
  try {
    const raw = localStorage.getItem(LAST_RUN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
function saveLastRun(run) {
  try { localStorage.setItem(LAST_RUN_KEY, JSON.stringify(run)); } catch (e) { /* ignore */ }
}
function buildRunCompare(current, previous) {
  if (!previous) return '';
  const parts = [];
  const timeDiff = previous.totalSec - current.totalSec; // positive = this run was faster

  if (Math.abs(timeDiff) >= 3) {
    parts.push(timeDiff > 0
      ? `На ${timeDiff} сек быстрее прошлого забега!`
      : `На ${Math.abs(timeDiff)} сек медленнее прошлого раза — но кого это волнует.`);
  }

  const prevScore = RANK_ORDER[previous.rank] || 0;
  const curScore = RANK_ORDER[current.rank] || 0;
  if (curScore > prevScore) {
    parts.push(`Ранг вырос с ${previous.rank} до ${current.rank}!`);
  } else if (curScore < prevScore) {
    parts.push(`Ранг в этот раз ${current.rank} (был ${previous.rank}) — бывает и так.`);
  } else if (parts.length === 0) {
    parts.push(`Ранг снова ${current.rank} — стабильность на высоте.`);
  }

  return parts.join(' ');
}
window.loadLastRun = loadLastRun;
window.saveLastRun = saveLastRun;
window.buildRunCompare = buildRunCompare;

// ---------- time-of-day mood — a subtle color tint, purely cosmetic, no gameplay effect ----------
(() => {
  const hour = new Date().getHours();
  let timeClass = 'time-day';
  if (hour >= 22 || hour < 6) timeClass = 'time-night';
  else if (hour >= 17) timeClass = 'time-evening';
  document.body.classList.add(timeClass);
})();

document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('achievementsBtn');
  const leave = document.getElementById('achievementsLeave');
  if (btn) btn.addEventListener('click', () => {
    buildAchievementsList();
    showScene('scene-achievements');
  });
  if (leave) leave.addEventListener('click', () => showScene('scene-map'));

  const resetBtn = document.getElementById('resetProgressBtn');
  if (resetBtn) resetBtn.addEventListener('click', () => {
    if (confirm('Сбросить весь прогресс и начать заново?')) {
      clearGame();
      location.reload();
    }
  });

  const hardModeBtn = document.getElementById('hardModeBtn');
  if (hardModeBtn) hardModeBtn.addEventListener('click', () => {
    if (confirm('Начать всё заново в режиме "Для настоящих искателей"? Прогресс обнулится.')) {
      startHardMode();
    }
  });

  const ngPlusBtn = document.getElementById('ngPlusBtn');
  if (ngPlusBtn) ngPlusBtn.addEventListener('click', () => {
    if (confirm('Начать New Game+? Загадки станут другими, страж — быстрее и злее, прогресс обнулится.')) {
      startNewGamePlus();
    }
  });

  // ---------- end credits ----------
  const creditsOverlay = document.getElementById('creditsOverlay');
  const creditsScroll = document.getElementById('creditsScroll');
  const creditsBtn = document.getElementById('creditsBtn');
  const creditsClose = document.getElementById('creditsClose');

  function showCredits() {
    if (!creditsOverlay) return;
    creditsOverlay.classList.add('show');
    if (creditsScroll) {
      creditsScroll.classList.remove('run');
      void creditsScroll.offsetWidth; // restart the scroll animation from the top every time
      creditsScroll.classList.add('run');
    }
    if (window.questAudio && window.questAudio.playTransition) window.questAudio.playTransition();
  }
  function hideCredits() {
    if (creditsOverlay) creditsOverlay.classList.remove('show');
  }
  window.showCredits = showCredits;

  if (creditsBtn) creditsBtn.addEventListener('click', showCredits);
  if (creditsClose) creditsClose.addEventListener('click', hideCredits);
  if (creditsOverlay) creditsOverlay.addEventListener('click', e => {
    if (e.target === creditsOverlay) hideCredits(); // click on the dark backdrop itself
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && creditsOverlay && creditsOverlay.classList.contains('show')) hideCredits();
  });
});

// ---------- click sound — a light tactile click on every button/interactive tap ----------
document.addEventListener('click', e => {
  const target = e.target.closest('button, .node, .hero-option, .difficulty-btn, .ingredient, .rune, .boss-target');
  if (target && window.questAudio && window.questAudio.playClick) window.questAudio.playClick();
});

// ---------- cursor sparks: a soft golden trail of embers following the mouse (desktop only) ----------
(function () {
  if (!window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const finePointer = matchMedia('(pointer:fine)').matches; // the trail is for mouse only; bursts work on touch too
  const cv = document.createElement('canvas');
  cv.id = 'cursorSparks';
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;';
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const parts = [];
  const COLORS = ['255,224,150', '240,196,110', '255,246,210', '255,170,90'];
  let lastX = null, lastY = null, running = false;
  function spawn(x, y, n) {
    for (let i = 0; i < n; i++) {
      if (parts.length > 140) parts.shift();
      parts.push({
        x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 0.9, vy: (Math.random() - 0.5) * 0.9 + 0.25,
        r: 0.5 + Math.random() * 0.9, life: 1, decay: 0.03 + Math.random() * 0.025, k: 0.4,
        c: COLORS[(Math.random() * COLORS.length) | 0], star: Math.random() < 0.07
      });
    }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }
  function tick() {
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.012; p.life -= p.decay;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      const a = p.life * (p.k || 1);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
      g.addColorStop(0, 'rgba(' + p.c + ',' + (0.9 * a) + ')');
      g.addColorStop(1, 'rgba(' + p.c + ',0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2); ctx.fill();
      if (p.star) {
        ctx.strokeStyle = 'rgba(255,248,220,' + (0.8 * a) + ')';
        ctx.lineWidth = 0.7;
        const s = p.r * 3.2 * a;
        ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y);
        ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x, p.y + s); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    if (parts.length) requestAnimationFrame(tick); else running = false;
  }
  // several quick clicks/taps in a row: a soft burst of sparks radiating from the spot
  function burst(x, y) {
    const n = 34;
    for (let i = 0; i < n; i++) {
      if (parts.length > 220) parts.shift();
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      const sp = 1.6 + Math.random() * 2.6;
      parts.push({
        x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 0.6,
        r: 1 + Math.random() * 2, life: 1, decay: 0.014 + Math.random() * 0.012,
        c: COLORS[(Math.random() * COLORS.length) | 0], star: Math.random() < 0.35
      });
    }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }
  let clickTimes = [];
  function onClick(e) {
    const now = Date.now();
    clickTimes = clickTimes.filter(t => now - t < 1000);
    clickTimes.push(now);
    if (clickTimes.length >= 4) { clickTimes = []; burst(e.clientX, e.clientY); }
  }
  function onMove(e) {
    const x = e.clientX, y = e.clientY;
    if (lastX === null) { lastX = x; lastY = y; return; }
    const dist = Math.hypot(x - lastX, y - lastY);
    if (dist < 12) return;
    spawn(x, y, dist > 40 ? 2 : 1);
    lastX = x; lastY = y;
  }
  function init() {
    document.body.appendChild(cv);
    resize();
    addEventListener('resize', resize);
    if (finePointer) addEventListener('mousemove', onMove, { passive: true });
    addEventListener('click', onClick, { passive: true });
    document.addEventListener('mouseleave', () => { lastX = null; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// ---------- hero perk tooltip: hover or tap the class name in the top-left corner ----------
(function () {
  const PERKS = {
    'Воин':     ['⚔️', 'Бьёт сильнее: удар по стражу снимает 20% вместо 16%.', 'В «Финальном зале» на один раунд меньше.'],
    'Маг':      ['🔮', 'В «Зале загадок» подсказка открывается уже после первой ошибки, а не после второй.'],
    'Плут':     ['🗡️', 'В «Испытании судьбы» удача приходит быстрее: гарантированный успех уже после 2 перебросов.'],
    'Бард':     ['🎻', 'В «Испытании мудрости» последовательность рун короче: максимум 5 рун вместо 6 (на харде 8).'],
    'Следопыт': ['🏹', 'В «Финальном зале» зона попадания шире, легче попасть в нужный момент.']
  };
  function init() {
    const label = document.getElementById('heroClassLabel');
    if (!label) return;
    const tip = document.createElement('div');
    tip.className = 'hero-perk-tip';
    tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    label.classList.add('hero-perk-trigger');
    label.setAttribute('tabindex', '0');
    let pinned = false;
    function fill() {
      const p = PERKS[window.selectedHero];
      if (!p) return false;
      tip.innerHTML = '<div class="hpt-title">' + p[0] + ' ' + window.selectedHero + '</div>'
        + p.slice(1).map(t => '<div class="hpt-line">' + t + '</div>').join('');
      const r = label.getBoundingClientRect();
      tip.style.left = Math.max(8, r.left) + 'px';
      tip.style.top = (r.bottom + 8) + 'px';
      return true;
    }
    function show() { if (fill()) tip.classList.add('show'); }
    function hide() { if (!pinned) tip.classList.remove('show'); }
    label.addEventListener('mouseenter', show);
    label.addEventListener('mouseleave', hide);
    label.addEventListener('focus', show);
    label.addEventListener('blur', () => { pinned = false; hide(); });
    label.addEventListener('click', e => {
      e.stopPropagation();
      pinned = !pinned;
      if (pinned) show(); else tip.classList.remove('show');
    });
    document.addEventListener('click', () => { if (pinned) { pinned = false; tip.classList.remove('show'); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

(function () {
  window.questStats = window.questStats || { riddleWrongAnswers: 0, fateRerolls: 0, memoryMistakes: 0, hallMisses: 0, alchemyMistakes: 0, bossMisses: 0 };

  const ICON_POOL = ['🔥', '❄️', '⚡', '🍃', '🛡️', '✨'];
  const MAX_HP = 100;

  // Воин ("meets danger head-on") hits harder; hard mode (and New Game+ on top of it) toughens
  // the strike back down a notch and speeds the guard up further
  const HIT_DAMAGE = (window.selectedHero === 'Воин' ? 20 : 16) - (window.hardMode ? 4 : 0) - (window.newGamePlus ? 2 : 0);
  const MISS_PENALTY = window.newGamePlus ? 14 : (window.hardMode ? 12 : 9);
  const TIME_BASE = window.newGamePlus ? 1050 : (window.hardMode ? 1300 : 1600);
  const TIME_FLOOR = window.newGamePlus ? 620 : (window.hardMode ? 750 : 900);
  const TIME_STEP = 45;

  let hp = MAX_HP;
  let round = 0;
  let target = null;
  let lastTarget = null;
  let lastIdx = -1;
  let timerId = null;
  let awaitingClick = false;
  let finished = false;
  let phase2 = false; // New Game+ only — the guard visibly changes once past half health

  const els = {};

  // --- the guard's voice: warm and teasing, it's a birthday gift from Поля for Ctoik ---
  const BOSS_LINES = {
    intro: [
      'О, именинник пришёл! Поля предупреждала, что ты придёшь. Ну давай, Ctoik, покажи, на что способен 25-й уровень.',
      'Я Страж этого сундука. Вообще-то я страшный. Но сегодня у тебя день рождения, так что только чуть-чуть.',
      'Ctoik! Поля сказала быть строгим. Я постараюсь. Честно.'
    ],
    miss: [
      'Мимо! Даже торт ты режешь точнее.',
      'Хе-хе, а Поля бы попала.',
      'Это была разминка, да? Я так и понял.',
      'Спасибо за щедрость, я подлечился!',
      'Не спеши. Ну ладно, спеши, но не мимо.'
    ],
    timeout: [
      'Эй, не засыпай! Именинникам можно, но не в бою.',
      'Время вышло! Я даже зевнуть успел.',
      'Ты там загадываешь желание? Свеча в другой комнате!'
    ],
    hit: [
      'Ай! Больно… и обидно, и немного красиво.',
      'Эй, потише, я старый Страж!',
      'Ого, вот это замах! Поля гордилась бы.',
      'Ещё удар, и я попрошу кусочек торта.',
      'Так, это было метко. Записываю.'
    ],
    phase2: [
      'Всё, шутки кончились! Теперь я быстрее. Но всё равно добрый.',
      'Вторая фаза! Держись, именинник, я только разогрелся.'
    ],
    defeat: [
      'Сдаюсь, сдаюсь! Ты победил. Сундук твой. С днём рождения, Ctoik!'
    ]
  };
  let lastLine = '';
  let speechTimer = null;
  function pickLine(kind) {
    const pool = BOSS_LINES[kind];
    let line = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && line === lastLine) line = pool[(pool.indexOf(line) + 1) % pool.length];
    lastLine = line;
    return line;
  }
  function say(kind, sticky) {
    if (!els.speech) return;
    clearTimeout(speechTimer);
    els.speech.textContent = pickLine(kind);
    els.speech.classList.remove('show');
    void els.speech.offsetWidth;
    els.speech.classList.add('show');
    if (!sticky) speechTimer = setTimeout(function () { els.speech.classList.remove('show'); }, 2600);
  }

  function cacheEls() {
    els.figure = document.getElementById('bossFigure');
    els.hpFill = document.getElementById('bossHpFill');
    els.hpPercent = document.getElementById('bossHpPercent');
    els.floatLayer = document.getElementById('bossFloatLayer');
    els.prompt = document.getElementById('bossPrompt');
    els.targetRow = document.getElementById('bossTargetRow');
    els.result = document.getElementById('bossResult');
    els.leave = document.getElementById('bossLeave');
    els.flavor = document.getElementById('bossFlavor');
    els.speech = document.getElementById('bossSpeech');
    if (!els.speech && els.prompt && els.prompt.parentNode) {
      els.speech = document.createElement('div');
      els.speech.id = 'bossSpeech';
      els.speech.className = 'boss-speech';
      els.prompt.parentNode.insertBefore(els.speech, els.prompt);
    }
  }

  function resetScene() {
    hp = MAX_HP;
    round = 0;
    finished = false;
    phase2 = false;
    awaitingClick = false;
    clearTimeout(timerId);
    els.figure.className = 'boss-figure';
    els.figure.textContent = '👹';
    els.floatLayer.innerHTML = '';
    els.result.className = 'fate-result';
    els.result.textContent = '';
    els.flavor.textContent = window.newGamePlus
      ? 'Страж помнит своё поражение и теперь бьёт злее — времени на раздумья почти не осталось.'
      : (window.selectedHero === 'Воин'
        ? 'Страж будет крепнуть от каждой твоей ошибки. Воинский удар пробивает его прочнее обычного.'
        : 'Страж будет крепнуть от каждой твоей ошибки. Бей точно и быстро.');
    updateHpBar();
    // let the player read the guard's greeting (and sit through the chapter card) before round 1
    els.prompt.textContent = 'Готовься...';
    els.targetRow.innerHTML = '';
    say('intro', true);
    timerId = setTimeout(nextRound, 2600);
  }

  function updateHpBar() {
    const pct = Math.max(0, Math.min(100, hp));
    els.hpFill.style.width = pct + '%';
    els.hpPercent.textContent = Math.round(pct) + '%';
  }

  function timeForRound() {
    // phase 2 (New Game+ only, past half health) shaves a little more time off — the guard
    // is visibly more dangerous now, not just cosmetically different
    const floor = phase2 ? Math.max(420, TIME_FLOOR - 150) : TIME_FLOOR;
    const base = phase2 ? TIME_BASE - 150 : TIME_BASE;
    return Math.max(floor, base - round * TIME_STEP);
  }

  function maybeTriggerPhase2() {
    if (!window.newGamePlus || phase2 || finished) return;
    if (hp > MAX_HP / 2) return;
    phase2 = true;
    els.figure.classList.add('phase2');
    void els.figure.offsetWidth;
    els.figure.classList.add('phase2-shift');
    els.figure.textContent = '👺';
    els.flavor.textContent = 'Страж отбрасывает личину — вторая фаза. Теперь он бьёт без предупреждения.';
    say('phase2');
    if (window.triggerShake) window.triggerShake();
    if (window.questAudio && window.questAudio.playBossGrowl) window.questAudio.playBossGrowl();
  }

  function nextRound() {
    if (finished) return;
    round++;
    awaitingClick = true;

    // 3 buttons, fair shuffle, and the strike never lands on the same icon or spot twice in a row
    const pool = [...ICON_POOL];
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const shuffled = pool.slice(0, 3);
    let idx;
    do { idx = Math.floor(Math.random() * 3); } while (shuffled.length > 1 && (shuffled[idx] === lastTarget || idx === lastIdx) && Math.random() < 0.85);
    target = shuffled[idx];
    lastTarget = target; lastIdx = idx;

    els.prompt.innerHTML = `Ударь: <span style="font-size:22px">${target}</span>`;
    els.targetRow.innerHTML = '';
    shuffled.forEach(icon => {
      const btn = document.createElement('button');
      btn.className = 'boss-target';
      btn.type = 'button';
      btn.textContent = icon;
      btn.addEventListener('click', () => handlePick(icon, btn));
      els.targetRow.appendChild(btn);
    });

    clearTimeout(timerId);
    timerId = setTimeout(handleTimeout, timeForRound());
  }

  function lockButtons() {
    els.targetRow.querySelectorAll('.boss-target').forEach(b => (b.disabled = true));
  }

  function floatNumber(text, cls) {
    const el = document.createElement('div');
    el.className = 'boss-float ' + cls;
    el.textContent = text;
    el.style.left = (44 + Math.random() * 12) + '%';
    els.floatLayer.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  function handlePick(icon, btn) {
    if (!awaitingClick || finished) return;
    awaitingClick = false;
    clearTimeout(timerId);
    lockButtons();

    if (icon === target) {
      btn.classList.add('correct-flash');
      hit();
    } else {
      btn.classList.add('wrong-flash');
      miss('miss');
    }
  }

  function handleTimeout() {
    if (!awaitingClick || finished) return;
    awaitingClick = false;
    lockButtons();
    els.prompt.textContent = 'Не успел!';
    miss('timeout');
  }

  function hit() {
    hp = Math.max(0, hp - HIT_DAMAGE);
    updateHpBar();
    if (window.questAudio) window.questAudio.playBossHit();
    els.figure.classList.remove('hit', 'heal');
    void els.figure.offsetWidth;
    els.figure.classList.add('hit');
    floatNumber('-' + HIT_DAMAGE + '%', 'dmg');
    if (hp > 0) say('hit');
    maybeTriggerPhase2();

    if (hp <= 0) {
      // a brief cinematic freeze-frame on the killing blow, before the defeat sequence plays
      finished = true; // stop any further input immediately, the fight is already decided
      document.body.classList.add('boss-slowmo');
      setTimeout(() => {
        document.body.classList.remove('boss-slowmo');
        defeat();
      }, 550);
      return;
    }
    setTimeout(nextRound, 550);
  }

  function miss(kind) {
    say(kind || 'miss');
    window.questStats.bossMisses = (window.questStats.bossMisses || 0) + 1;
    hp = Math.min(MAX_HP, hp + MISS_PENALTY);
    updateHpBar();
    if (window.questAudio) window.questAudio.playBossGrowl();
    els.figure.classList.remove('hit', 'heal');
    void els.figure.offsetWidth;
    els.figure.classList.add('heal');
    floatNumber('+' + MISS_PENALTY + '%', 'heal');

    setTimeout(nextRound, 650);
  }

  function defeat() {
    finished = true;
    clearTimeout(timerId);
    els.figure.classList.add('defeated');
    els.prompt.textContent = '';
    els.targetRow.innerHTML = '';
    els.result.classList.add('show');
    els.result.textContent = 'СТРАЖ ПОВЕРЖЕН';
    els.flavor.textContent = 'Его мощь рассыпается в прах. Путь к сокровищнице свободен.';
    say('defeat', true);
    if (window.questAudio) window.questAudio.playBossDefeat();
    if (window.triggerShake) window.triggerShake(true);

    setTimeout(() => {
      window.completeQuest('boss', {
        icon: '👹',
        title: 'Победитель стража',
        desc: 'Страж повержен в Логове'
      });
    }, 1500);
  }

  function startBossQuest() {
    cacheEls();
    resetScene();
    window.showScene('scene-boss');
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheEls();
    els.leave.addEventListener('click', () => {
      if (!window.confirmLeaveChallenge || window.confirmLeaveChallenge()) {
        finished = true;
        clearTimeout(timerId);
        window.showScene('scene-map');
      }
    });
  });

  window.questHandlers = window.questHandlers || {};
  window.questHandlers.boss = startBossQuest;
})();

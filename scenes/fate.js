(function () {
  window.questStats = window.questStats || { riddleWrongAnswers: 0, fateRerolls: 0, memoryMistakes: 0, hallMisses: 0 };

  const els = {};
  let rollInterval = null;
  let rolling = false;
  let attemptCount = 0;
  // Плут ("always finds a shortcut") makes fate kinder; hard mode makes it stingier
  const PITY_LIMIT = window.selectedHero === 'Плут' ? 2 : (window.hardMode ? 6 : 4);

  const missPhrases = {
    low: [ // 1-6
      'Кубик явно не в настроении сегодня.',
      'Даже кости иногда бастуют.',
      'Ну... бывает и хуже. Наверное.'
    ],
    mid: [ // 7-13
      'Неплохо, но легенды делаются не так.',
      'Судьба пожала плечами.',
      'Крепкий середнячок. Скучновато для дня рождения.'
    ],
    high: [ // 14-19
      'Так близко! Судьба явно дразнится.',
      'Ещё чуть-чуть — и звон золота был бы слышен.',
      'Почти. Кубик решил потянуть интригу.'
    ]
  };

  function pickMiss(value) {
    const bucket = value <= 6 ? 'low' : value <= 13 ? 'mid' : 'high';
    const arr = missPhrases[bucket];
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function cacheEls() {
    els.die = document.getElementById('d20');
    els.face = document.getElementById('d20Face');
    els.shadow = document.getElementById('diceShadow');
    els.result = document.getElementById('fateResult');
    els.flavor = document.getElementById('fateFlavor');
    els.rollBtn = document.getElementById('rollBtn');
    els.leave = document.getElementById('fateLeave');
  }

  function resetScene() {
    rolling = false;
    attemptCount = 0;
    clearInterval(rollInterval);
    els.die.className = 'd20';
    els.face.textContent = '?';
    els.shadow.style.transform = 'none';
    els.shadow.style.opacity = '1';
    els.result.className = 'fate-result';
    els.result.textContent = '';
    els.flavor.textContent = window.selectedHero === 'Плут'
      ? 'Брось кубик. Плутовская удача сегодня особенно щедра — судьба сдастся быстрее обычного.'
      : 'Брось кубик. Судьба сегодня к тебе благосклонна — но она любит драму.';
    els.rollBtn.textContent = 'Бросить кубик';
    els.rollBtn.disabled = false;
    els.rollBtn.style.display = 'inline-block';
  }

  function roll() {
    if (rolling) return;
    rolling = true;
    attemptCount++;
    els.rollBtn.disabled = true;
    els.result.className = 'fate-result';
    els.flavor.textContent = 'Кубик летит...';

    els.die.className = 'd20 rolling';
    els.shadow.style.transform = 'scale(0.6)';
    els.shadow.style.opacity = '0.4';

    let ticks = 0;
    const maxTicks = 18;

    rollInterval = setInterval(() => {
      ticks++;
      els.face.textContent = 1 + Math.floor(Math.random() * 20);
      if (window.questAudio) window.questAudio.playDiceTick();

      if (ticks >= maxTicks) {
        clearInterval(rollInterval);
        const value = attemptCount >= PITY_LIMIT ? 20 : 1 + Math.floor(Math.random() * 20);
        land(value);
      }
    }, 85);
  }

  function land(value) {
    els.die.className = 'd20 landing';
    els.face.textContent = String(value);
    els.shadow.style.transform = 'scale(1)';
    els.shadow.style.opacity = '1';
    if (window.questAudio) window.questAudio.playDiceLand();

    setTimeout(() => {
      if (value === 20) {
        celebrate();
      } else {
        missResult(value);
      }
    }, 550);
  }

  function missResult(value) {
    rolling = false;
    window.questStats.fateRerolls++;
    els.result.textContent = `Выпало: ${value}`;
    els.result.classList.add('show');
    els.flavor.textContent = pickMiss(value) + ' Перебрось — вдруг повезёт?';
    els.rollBtn.textContent = 'Перебросить';
    els.rollBtn.disabled = false;
  }

  function celebrate() {
    els.die.classList.add('critical');
    els.result.textContent = 'CRITICAL SUCCESS';
    els.result.classList.add('show');
    els.flavor.textContent = 'Даже кости этого мира знают: сегодня твой день.';
    els.rollBtn.textContent = 'Готово!';
    els.rollBtn.disabled = true;
    els.rollBtn.style.display = 'none';
    if (window.triggerShake) window.triggerShake();

    setTimeout(() => {
      window.completeQuest('fate', {
        icon: '🎲',
        title: 'Баловень судьбы',
        desc: 'Кубик выпал критическим успехом'
      });
    }, 1400);
  }

  function startFateQuest() {
    cacheEls();
    resetScene();
    window.showScene('scene-fate');
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheEls();
    els.rollBtn.addEventListener('click', roll);
    els.leave.addEventListener('click', () => {
      if (!window.confirmLeaveChallenge || window.confirmLeaveChallenge()) {
        clearInterval(rollInterval);
        window.showScene('scene-map');
      }
    });
  });

  window.questHandlers = window.questHandlers || {};
  window.questHandlers.fate = startFateQuest;
})();

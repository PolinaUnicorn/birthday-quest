(function () {
  window.questStats = window.questStats || { riddleWrongAnswers: 0, fateRerolls: 0, memoryMistakes: 0, hallMisses: 0, alchemyMistakes: 0 };

  const BASE_ROUNDS = [
    { width: 24, speed: 58 }, // % per second
    { width: 19, speed: 74 },
    { width: 15, speed: 92 },
    { width: 11, speed: 112 },
    { width: 8,  speed: 135 }
  ];

  // Следопыт ("notices what others miss") gets a more forgiving golden zone
  const widthBonus = window.selectedHero === 'Следопыт' ? 4 : 0;
  let ROUNDS = BASE_ROUNDS.map(r => ({ width: r.width + widthBonus, speed: r.speed }));

  // Воин ("meets danger head-on") needs one fewer catch to prove it
  if (window.selectedHero === 'Воин') ROUNDS = ROUNDS.slice(0, 4);

  // hard mode tacks on one more, nastier round
  if (window.hardMode) ROUNDS = ROUNDS.concat([{ width: 6, speed: 150 }]);

  let round = 0;
  let pos = 0;
  let dir = 1;
  let speed = ROUNDS[0].speed;
  let zoneStart = 0;
  let zoneWidth = ROUNDS[0].width;
  let running = false;
  let rafId = null;
  let lastTs = null;

  const els = {};

  function cacheEls() {
    els.track = document.getElementById('reactionTrack');
    els.zone = document.getElementById('reactionZone');
    els.pointer = document.getElementById('reactionPointer');
    els.flavor = document.getElementById('hallFlavor');
    els.progress = document.getElementById('hallProgress');
    els.result = document.getElementById('hallResult');
    els.catchBtn = document.getElementById('hallCatchBtn');
    els.leave = document.getElementById('hallLeave');
  }

  function newZone() {
    zoneWidth = ROUNDS[round].width;
    speed = ROUNDS[round].speed;
    zoneStart = 4 + Math.random() * (96 - zoneWidth - 4);
    els.zone.style.left = zoneStart + '%';
    els.zone.style.width = zoneWidth + '%';
  }

  function resetScene() {
    round = 0;
    pos = 0;
    dir = 1;
    running = true;
    lastTs = null;
    els.progress.textContent = `Попытка ${round + 1} / ${ROUNDS.length}`;
    els.flavor.textContent = window.selectedHero === 'Воин'
      ? `Последний барьер перед сокровищницей. Воинская выдержка — нужно всего ${ROUNDS.length} попадания вместо пяти.`
      : window.selectedHero === 'Следопыт'
      ? 'Последний барьер перед сокровищницей. Взгляд следопыта делает золотую зону шире обычного.'
      : 'Последний барьер перед сокровищницей. Поймай момент, когда бегунок войдёт в золотую зону.';
    els.result.className = 'fate-result';
    els.result.textContent = '';
    els.pointer.classList.remove('hit');
    els.catchBtn.disabled = false;
    newZone();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function tick(ts) {
    if (!running) return;
    if (lastTs === null) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;

    pos += dir * speed * dt;
    if (pos >= 100) { pos = 100; dir = -1; }
    if (pos <= 0) { pos = 0; dir = 1; }

    els.pointer.style.left = pos + '%';
    rafId = requestAnimationFrame(tick);
  }

  function attemptCatch() {
    if (!running) return;
    const inZone = pos >= zoneStart && pos <= zoneStart + zoneWidth;

    if (inZone) {
      running = false;
      cancelAnimationFrame(rafId);
      if (window.questAudio) window.questAudio.playHallHit();
      els.pointer.classList.add('hit');
      els.catchBtn.disabled = true;
      els.result.classList.add('show');
      els.result.textContent = 'ПОЙМАНО!';

      round++;
      if (round >= ROUNDS.length) {
        els.flavor.textContent = 'Пять из пяти. Реакция героя достойна легенд.';
        setTimeout(() => {
          window.completeQuest('hall', {
            icon: '⚡',
            title: 'Молниеносный',
            desc: 'Пять точных попаданий подряд'
          });
        }, 1200);
      } else {
        els.flavor.textContent = 'Есть! Зона сужается — соберись.';
        setTimeout(() => {
          els.result.classList.remove('show');
          els.pointer.classList.remove('hit');
          els.progress.textContent = `Попытка ${round + 1} / ${ROUNDS.length}`;
          pos = 0; dir = 1; lastTs = null;
          running = true;
          els.catchBtn.disabled = false;
          newZone();
          rafId = requestAnimationFrame(tick);
        }, 1000);
      }
    } else {
      window.questStats.hallMisses++;
      els.result.classList.add('show');
      els.result.textContent = 'Мимо!';
      els.flavor.textContent = 'Не в этот раз — глаз не моргнул вовремя. Пробуй снова.';
      setTimeout(() => els.result.classList.remove('show'), 700);
    }
  }

  function startHallQuest() {
    cacheEls();
    resetScene();
    window.showScene('scene-hall');
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheEls();
    els.catchBtn.addEventListener('click', attemptCatch);
    document.addEventListener('keydown', e => {
      if (e.code === 'Space' && document.getElementById('scene-hall').classList.contains('active')) {
        e.preventDefault();
        attemptCatch();
      }
    });
    els.leave.addEventListener('click', () => {
      if (!window.confirmLeaveChallenge || window.confirmLeaveChallenge()) {
        running = false;
        cancelAnimationFrame(rafId);
        window.showScene('scene-map');
      }
    });
  });

  window.questHandlers = window.questHandlers || {};
  window.questHandlers.hall = startHallQuest;
})();

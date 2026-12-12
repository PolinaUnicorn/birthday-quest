(function () {
  window.questStats = window.questStats || { riddleWrongAnswers: 0, fateRerolls: 0, memoryMistakes: 0, hallMisses: 0 };

  const RUNES = ['fire', 'ice', 'lightning', 'nature'];
  // Бард ("turns failure into a good story") gets a shorter trial; hard mode extends it
  const MAX_LEVEL = window.selectedHero === 'Бард' ? 5 : (window.hardMode ? 8 : 6);
  const FLASH_MS = 550;
  const GAP_MS = 250;

  let sequence = [];
  let playerIndex = 0;
  let accepting = false;

  const els = {};
  const runeEls = {};

  function cacheEls() {
    els.grid = document.getElementById('runeGrid');
    els.progress = document.getElementById('memoryProgress');
    els.flavor = document.getElementById('memoryFlavor');
    els.result = document.getElementById('memoryResult');
    els.startBtn = document.getElementById('memoryStart');
    els.leave = document.getElementById('memoryLeave');

    RUNES.forEach(r => {
      runeEls[r] = els.grid.querySelector(`[data-rune="${r}"]`);
    });
  }

  // ---------- optional real photos in place of the elemental emoji ----------
  // drop files named photos/memory-1.jpg (or .jpeg/.png/.webp) through memory-4.<ext> next to
  // index.html and they're picked up automatically, in the order the runes appear in the grid
  // (fire, ice, lightning, nature). Nothing to configure — if a file is missing or fails to
  // load, that tile just quietly keeps its emoji, so the game works fine with zero photos too.
  const PHOTO_EXTS = ['jpg', 'jpeg', 'png', 'webp'];

  function tryLoadPhoto(imgEl, slot, extIdx) {
    if (extIdx >= PHOTO_EXTS.length) return; // no matching file found — keep the emoji fallback
    imgEl.onload = () => imgEl.closest('.rune').classList.add('has-photo');
    imgEl.onerror = () => tryLoadPhoto(imgEl, slot, extIdx + 1);
    imgEl.src = `photos/memory-${slot}.${PHOTO_EXTS[extIdx]}`;
  }

  function loadRunePhotos() {
    RUNES.forEach((rune, i) => {
      const img = runeEls[rune] && runeEls[rune].querySelector('.rune-photo');
      if (img && !img.dataset.attempted) {
        img.dataset.attempted = 'true';
        tryLoadPhoto(img, i + 1, 0);
      }
    });
  }

  function resetScene() {
    sequence = [];
    playerIndex = 0;
    accepting = false;
    els.progress.textContent = `Уровень 1 / ${MAX_LEVEL}`;
    els.flavor.textContent = window.selectedHero === 'Бард'
      ? 'Смотри внимательно. Бардовская выдержка сокращает это испытание на одну руну.'
      : 'Смотри внимательно. Руны говорят один раз.';
    els.result.className = 'fate-result';
    els.result.textContent = '';
    els.startBtn.textContent = 'Смотреть руны';
    els.startBtn.style.display = 'inline-block';
    RUNES.forEach(r => {
      runeEls[r].disabled = true;
      runeEls[r].classList.remove('active', 'correct', 'shake');
    });
  }

  function flashRune(rune, ms) {
    return new Promise(resolve => {
      const el = runeEls[rune];
      el.classList.add('active');
      if (window.questAudio) window.questAudio.playRuneTone(rune);
      setTimeout(() => {
        el.classList.remove('active');
        setTimeout(resolve, GAP_MS);
      }, ms);
    });
  }

  async function playSequence() {
    accepting = false;
    playerIndex = 0;
    RUNES.forEach(r => (runeEls[r].disabled = true));
    els.startBtn.style.display = 'none';
    els.result.textContent = '';
    els.flavor.textContent = 'Смотри...';
    els.progress.textContent = `Уровень ${sequence.length} / ${MAX_LEVEL}`;

    await new Promise(r => setTimeout(r, 400));
    for (const rune of sequence) {
      await flashRune(rune, FLASH_MS);
    }

    els.flavor.textContent = 'Теперь повтори.';
    accepting = true;
    RUNES.forEach(r => (runeEls[r].disabled = false));
  }

  function addRune() {
    sequence.push(RUNES[Math.floor(Math.random() * RUNES.length)]);
  }

  function handleRuneClick(rune) {
    if (!accepting) return;
    const el = runeEls[rune];
    el.classList.add('active');
    if (window.questAudio) window.questAudio.playRuneTone(rune);
    setTimeout(() => el.classList.remove('active'), 200);

    if (rune === sequence[playerIndex]) {
      el.classList.add('correct');
      setTimeout(() => el.classList.remove('correct'), 300);
      playerIndex++;

      if (playerIndex === sequence.length) {
        accepting = false;
        RUNES.forEach(r => (runeEls[r].disabled = true));

        if (sequence.length >= MAX_LEVEL) {
          success();
        } else {
          els.flavor.textContent = 'Верно! Следующая руна пробуждается...';
          setTimeout(() => {
            addRune();
            playSequence();
          }, 900);
        }
      }
    } else {
      accepting = false;
      window.questStats.memoryMistakes++;
      RUNES.forEach(r => (runeEls[r].disabled = true));
      el.classList.add('shake');
      setTimeout(() => el.classList.remove('shake'), 400);

      els.flavor.textContent = 'Руны сбились с ритма... смотри ещё раз.';
      els.result.textContent = '';
      els.startBtn.textContent = 'Смотреть ещё раз';
      els.startBtn.style.display = 'inline-block';
    }
  }

  function success() {
    els.result.classList.add('show');
    els.result.textContent = 'ПАМЯТЬ ДРАКОНА ПРОБУЖДЕНА';
    els.flavor.textContent = 'Шесть рун покорились тебе. Ни одна не забыта.';

    setTimeout(() => {
      window.completeQuest('memory', {
        icon: '🧠',
        title: 'Память дракона',
        desc: 'Все шесть рун запомнены без ошибок'
      });
    }, 1400);
  }

  function startMemoryQuest() {
    cacheEls();
    resetScene();
    window.showScene('scene-memory');
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheEls();
    loadRunePhotos();
    RUNES.forEach(r => {
      runeEls[r].addEventListener('click', () => handleRuneClick(r));
    });
    els.startBtn.addEventListener('click', () => {
      if (sequence.length === 0) addRune();
      playSequence();
    });
    els.leave.addEventListener('click', () => {
      if (window.confirmLeaveChallenge && window.confirmLeaveChallenge()) window.showScene('scene-map');
    });
  });

  window.questHandlers = window.questHandlers || {};
  window.questHandlers.memory = startMemoryQuest;
})();

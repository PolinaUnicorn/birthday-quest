(function () {
  // fill this in with a link (photo album, video message, anything) to show a QR code at the very end.
  // leave empty to hide the QR block entirely.
  const SURPRISE_URL = '';

  const els = {};

  const MYSTERY_LINES = [
    { text: 'Этот артефакт не увеличивает силу.' },
    { text: 'Не имеет заранее заданной формы.' },
    { text: 'Не диктует, на что его потратить.' },
    { text: 'Но открывает ровно те двери, которые выберешь ты сам.', emphasis: true }
  ];

  // \n\n marks a paragraph break — rendered via CSS white-space:pre-line, no <br> tags needed,
  // which keeps the typewriter reveal a plain substring instead of HTML-tag bookkeeping
  const LETTER_TEXT = [
    'Если ты читаешь это письмо, значит ты уже прошёл все испытания. Честно говоря... я ни секунды не сомневалась, что ты справишься. ❤️',
    'За эти 25 лет ты собрал гораздо больше, чем опыт или достижения. Ты собрал вокруг себя людей, с которыми хочется смеяться, играть, придумывать новые миры и проживать самые разные истории. И я очень счастлива быть частью этих историй.',
    'Спасибо тебе за заботу, за поддержку, за все наши разговоры, за дурацкие шутки, за вечера, которые становятся особенными просто потому, что мы проводим их вместе.',
    'Я хочу, чтобы впереди у нас было ещё очень много приключений. Новых путешествий. Новых побед. И самых обычных уютных вечеров, которые потом становятся любимыми воспоминаниями.',
    'Этот подарок — не вещь, а свобода выбора. Трать его на то, что по-настоящему хочется именно тебе — без всяких «надо» и «а вдруг не подойдёт». Пусть он тоже станет частью историй, которые мы будем вспоминать с улыбкой.',
    'С днём рождения, мой любимый муж. Спасибо, что проходишь эту игру под названием жизнь вместе со мной. ❤️ Я люблю тебя.'
  ].join('\n\n');

  let typeTimer = null;

  function typeLetter() {
    const el = els.letterText;
    if (!el) return;
    clearTimeout(typeTimer);
    el.textContent = '';
    el.classList.add('typing');
    if (els.letterSkipHint) els.letterSkipHint.classList.add('show');

    let i = 0;
    function tick() {
      i++;
      el.textContent = LETTER_TEXT.slice(0, i);
      if (i >= LETTER_TEXT.length) {
        finishTyping();
        return;
      }
      const ch = LETTER_TEXT[i - 1];
      let delay = 16 + Math.random() * 14;
      if (ch === '.' || ch === '!') delay += 260;
      else if (ch === ',' || ch === '—') delay += 90;
      else if (ch === '\n') delay += 200;
      typeTimer = setTimeout(tick, delay);
    }
    tick();
  }

  function finishTyping() {
    clearTimeout(typeTimer);
    if (els.letterText) {
      els.letterText.textContent = LETTER_TEXT;
      els.letterText.classList.remove('typing');
    }
    if (els.letterSkipHint) els.letterSkipHint.classList.remove('show');
  }

  function cacheEls() {
    els.stageLocks = document.getElementById('chestStageLocks');
    els.stageCandle = document.getElementById('chestStageCandle');
    els.stageLetter = document.getElementById('chestStageLetter');
    els.stageReveal = document.getElementById('chestStageReveal');
    els.lockRow = document.getElementById('lockRow');
    els.openHeartBtn = document.getElementById('openHeartBtn');
    els.continueOpenBtn = document.getElementById('continueOpenBtn');
    els.chestIconOpen = document.getElementById('chestIconOpen');
    els.mysteryLines = document.getElementById('mysteryLines');
    els.finalItem = document.getElementById('finalItem');
    els.candleFlame = document.getElementById('candleFlame');
    els.candleSmoke = document.getElementById('candleSmoke');
    els.candleMeterFill = document.getElementById('candleMeterFill');
    els.blowCandleBtn = document.getElementById('blowCandleBtn');
    els.letterText = document.getElementById('letterText');
    els.letterSkipHint = document.getElementById('letterSkipHint');
  }

  function showStage(stage) {
    els.stageLocks.style.display = stage === 'locks' ? 'block' : 'none';
    els.stageCandle.style.display = stage === 'candle' ? 'block' : 'none';
    els.stageLetter.style.display = stage === 'letter' ? 'block' : 'none';
    els.stageReveal.style.display = stage === 'reveal' ? 'flex' : 'none';
  }

  // ---------- candle blow interaction — hold to build breath, release early and it resets ----------
  const CANDLE_BLOW_MS = 1600;
  let candleBlowStart = null;
  let candleBlowRaf = null;
  let candleBlownOut = false;

  function resetCandle() {
    candleBlownOut = false;
    candleBlowStart = null;
    if (els.candleFlame) els.candleFlame.classList.remove('out');
    if (els.candleSmoke) els.candleSmoke.innerHTML = '';
    if (els.candleMeterFill) els.candleMeterFill.style.width = '0%';
    if (els.blowCandleBtn) els.blowCandleBtn.textContent = 'Задуть свечу (зажми)';
  }

  function candleBlowTick() {
    if (candleBlownOut || candleBlowStart === null) return;
    const elapsed = Date.now() - candleBlowStart;
    const pct = Math.min(100, (elapsed / CANDLE_BLOW_MS) * 100);
    if (els.candleMeterFill) els.candleMeterFill.style.width = pct + '%';

    if (elapsed >= CANDLE_BLOW_MS) {
      candleBlownOut = true;
      if (window.questAudio && window.questAudio.playTransition) window.questAudio.playTransition();
      if (els.candleFlame) els.candleFlame.classList.add('out');
      spawnCandleSmoke();
      if (els.blowCandleBtn) els.blowCandleBtn.textContent = 'Свеча погасла ✨';
      setTimeout(() => {
        showStage('letter');
        typeLetter();
      }, 1400);
      return;
    }
    candleBlowRaf = requestAnimationFrame(candleBlowTick);
  }

  function startCandleBlow() {
    if (candleBlownOut) return;
    candleBlowStart = Date.now();
    cancelAnimationFrame(candleBlowRaf);
    candleBlowRaf = requestAnimationFrame(candleBlowTick);
  }

  function stopCandleBlow() {
    if (candleBlownOut) return;
    candleBlowStart = null;
    cancelAnimationFrame(candleBlowRaf);
    if (els.candleMeterFill) els.candleMeterFill.style.width = '0%';
  }

  function spawnCandleSmoke() {
    if (!els.candleSmoke) return;
    for (let i = 0; i < 5; i++) {
      const s = document.createElement('span');
      s.className = 'smoke-wisp';
      s.style.left = (45 + Math.random() * 10) + '%';
      s.style.animationDelay = (i * 0.18) + 's';
      s.style.setProperty('--swx', (Math.random() * 30 - 15) + 'px');
      els.candleSmoke.appendChild(s);
    }
  }

  function renderLocks() {
    els.lockRow.innerHTML = '';
    // one broken lock per completed challenge — dynamic, so adding/removing quests never desyncs this
    const challengeCount = quests.length - 2; // exclude guild + chest themselves
    for (let i = 0; i < challengeCount; i++) {
      const s = document.createElement('span');
      s.className = 'broken';
      s.textContent = '🔓';
      els.lockRow.appendChild(s);
    }
    const last = document.createElement('span');
    last.textContent = '🔒';
    els.lockRow.appendChild(last);
  }

  function resetReveal() {
    els.chestIconOpen.className = 'chest-icon glowing';
    els.mysteryLines.innerHTML = '';
    els.mysteryLines.style.opacity = '';
    els.mysteryLines.style.maxHeight = '';
    els.mysteryLines.style.marginTop = '';
    els.mysteryLines.style.overflow = '';
    els.finalItem.classList.remove('show');
    els.finalItem.style.display = 'none';
    const report = document.getElementById('statsReport');
    if (report) { report.style.display = 'none'; report.innerHTML = ''; }
    const theEnd = document.getElementById('theEnd');
    if (theEnd) { theEnd.style.display = 'none'; theEnd.classList.remove('show'); }
    const qrBlock = document.getElementById('qrBlock');
    if (qrBlock) qrBlock.style.display = 'none';

    MYSTERY_LINES.forEach(line => {
      const p = document.createElement('p');
      p.className = 'mystery-line' + (line.emphasis ? ' emphasis' : '');
      p.textContent = line.text;
      els.mysteryLines.appendChild(p);
    });
  }

  let revealTimers = [];

  function scheduleReveal(fn, delay) {
    const id = setTimeout(fn, delay);
    revealTimers.push(id);
    return id;
  }

  function clearRevealTimers() {
    revealTimers.forEach(id => clearTimeout(id));
    revealTimers = [];
  }

  function playReveal() {
    resetReveal();
    showStage('reveal');
    clearRevealTimers();
    if (window.questAudio) window.questAudio.enterFinale();

    const lineEls = els.mysteryLines.querySelectorAll('.mystery-line');
    lineEls.forEach((el, i) => {
      scheduleReveal(() => el.classList.add('show'), 500 + i * 1300);
    });

    const burstDelay = 500 + lineEls.length * 1300 + 600;
    scheduleReveal(() => {
      els.chestIconOpen.classList.add('open');
      if (window.triggerShake) window.triggerShake();
      if (window.spawnConfetti) window.spawnConfetti();
    }, burstDelay);

    scheduleReveal(() => {
      // the mystery lines have done their job — collapse them so the reveal card
      // doesn't keep growing taller than it needs to be from here on
      els.mysteryLines.style.transition = 'opacity 0.5s ease, max-height 0.5s ease, margin 0.5s ease';
      els.mysteryLines.style.opacity = '0';
      els.mysteryLines.style.maxHeight = '0';
      els.mysteryLines.style.marginTop = '0';
      els.mysteryLines.style.overflow = 'hidden';

      // the box itself vanishes here — the money bag reveal below reads as it opening
      // and turning into the gift, rather than the two icons just sitting stacked together
      els.chestIconOpen.classList.add('gone');

      els.finalItem.style.display = 'block';
      requestAnimationFrame(() => els.finalItem.classList.add('show'));
      // a focused sparkle burst around the money reveal itself, distinct from the general confetti
      if (window.spawnMoneySparkles) {
        scheduleReveal(() => window.spawnMoneySparkles(18), 200);
        scheduleReveal(() => window.spawnMoneySparkles(10), 1400);
      }
      scheduleReveal(buildStatsReport, 900);
    }, burstDelay + 900);
  }

  function statLine(label, value, praise) {
    return `<div class="sr-line">${label}: <b>${value}</b> — <i>${praise}</i></div>`;
  }

  function buildStatsReport() {
    const s = window.questStats || {};
    const report = document.getElementById('statsReport');
    if (!report) return;

    const riddlePraise = s.riddleWrongAnswers === 0 ? 'ни одной ошибки, показуха' : s.riddleWrongAnswers <= 2 ? 'вполне достойно' : 'зато с характером';
    const fatePraise = s.fateRerolls === 0 ? 'кубик сдался с первого раза' : `судьба поломалась ${s.fateRerolls} раз(а), прежде чем сдаться`;
    const memoryPraise = s.memoryMistakes === 0 ? 'память дракона в деле' : 'руны немного попутались, бывает';
    const alchemyPraise = s.alchemyMistakes === 0 ? 'рецепт с первой попытки' : `зелье испортилось ${s.alchemyMistakes} раз(а), пока не вышло`;
    const hallPraise = s.hallMisses === 0 ? 'реакция снайпера' : `${s.hallMisses} промах(а) — зона того стоила`;
    const bossPraise = (s.bossMisses || 0) === 0 ? 'страж не успел и опомниться' : `страж окреп ${s.bossMisses} раз(а), но всё равно пал`;

    const rank = window.computeMasteryRank ? window.computeMasteryRank() : null;
    const rankHtml = rank ? `
      <div class="sr-rank">
        <span class="rank-letter">${rank.letter}</span>
        <span class="rank-caption">${rank.caption}</span>
        ${rank.title ? `<span class="rank-title">Новый титул: Ctoik ${rank.title}</span>` : ''}
      </div>
    ` : '';

    report.innerHTML = `
      <div class="sr-title">Отчёт о прохождении</div>
      ${rankHtml}
      ${statLine('Неверных ответов в загадках', s.riddleWrongAnswers || 0, riddlePraise)}
      ${statLine('Переброшено кубиков', s.fateRerolls || 0, fatePraise)}
      ${statLine('Ошибок в рунах', s.memoryMistakes || 0, memoryPraise)}
      ${statLine('Испорчено зелий', s.alchemyMistakes || 0, alchemyPraise)}
      ${statLine('Промахов в реакции', s.hallMisses || 0, hallPraise)}
      ${statLine('Промахов в битве со стражем', s.bossMisses || 0, bossPraise)}
    `;
    report.style.display = 'block';

    // New Game+ bonus achievement — first time only, but harmless to re-set on replays
    if (window.newGamePlus) {
      try { localStorage.setItem('birthdayQuestNGPlusAchievement', 'true'); } catch (e) { /* ignore */ }
      scheduleReveal(() => {
        if (window.showAchievement) {
          window.showAchievement({ icon: '🌟', title: 'Легенда New Game+', desc: 'Второе прохождение — ещё суровее первого' });
        }
      }, 2600);
    }

    scheduleReveal(() => {
      const theEnd = document.getElementById('theEnd');
      const timerEl = document.getElementById('theEndTimer');
      let totalSec = null;
      if (timerEl && window.questStartTime) {
        totalSec = Math.max(1, Math.round((Date.now() - window.questStartTime) / 1000));
        const mins = Math.floor(totalSec / 60);
        const secs = totalSec % 60;
        timerEl.textContent = `Путь искателя занял ${mins} мин ${secs} сек`;
      }

      // personal record — compare this run against the last completed one, then remember this one
      const compareEl = document.getElementById('runCompare');
      if (compareEl && totalSec !== null && window.computeMasteryRank) {
        const rank = window.computeMasteryRank();
        const currentRun = { totalSec, rank: rank.letter };
        const lastRun = window.loadLastRun ? window.loadLastRun() : null;
        if (lastRun) {
          const text = window.buildRunCompare(currentRun, lastRun);
          compareEl.textContent = text;
          compareEl.style.display = text ? 'block' : 'none';
        } else {
          compareEl.style.display = 'none';
        }
        if (window.saveLastRun) window.saveLastRun(currentRun);
      }

      const hardBtn = document.getElementById('hardModeBtn');
      if (hardBtn) hardBtn.style.display = window.hardMode ? 'none' : 'inline-block';
      const ngBtn = document.getElementById('ngPlusBtn');
      if (ngBtn) ngBtn.style.display = window.newGamePlus ? 'none' : 'inline-block';

      if (SURPRISE_URL) {
        const qrBlock = document.getElementById('qrBlock');
        const qrImg = document.getElementById('qrImg');
        if (qrBlock && qrImg) {
          qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(SURPRISE_URL)}`;
          qrBlock.style.display = 'block';
        }
      }

      if (theEnd) {
        theEnd.style.display = 'block';
        requestAnimationFrame(() => theEnd.classList.add('show'));
      }
      if (window.questAudio) window.questAudio.playOutro();
    }, 2200);
  }

  function startChestQuest() {
    cacheEls();
    renderLocks();
    resetCandle();
    showStage('locks');
    window.showScene('scene-chest');
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheEls();
    els.openHeartBtn.addEventListener('click', () => {
      resetCandle();
      showStage('candle');
    });
    // "Перечитать письмо" from the final screen: show the full letter, then come straight back
    let rereading = false;
    els.continueOpenBtn.addEventListener('click', () => {
      if (rereading) {
        rereading = false;
        els.continueOpenBtn.textContent = 'Продолжить';
        showStage('reveal');
        return;
      }
      playReveal();
    });
    const mapBtn = document.getElementById('backToMapBtn');
    if (mapBtn) mapBtn.addEventListener('click', () => {
      rereading = false;
      els.continueOpenBtn.textContent = 'Продолжить';
      window.showScene('scene-map');
    });
    const rereadBtn = document.getElementById('rereadLetterBtn');
    if (rereadBtn) rereadBtn.addEventListener('click', () => {
      rereading = true;
      showStage('letter');
      finishTyping();
      els.continueOpenBtn.textContent = 'Вернуться к финалу';
      window.scrollTo(0, 0);
      const sc = document.getElementById('scene-chest');
      if (sc) sc.scrollTop = 0;
    });

    if (els.blowCandleBtn) {
      els.blowCandleBtn.addEventListener('mousedown', startCandleBlow);
      els.blowCandleBtn.addEventListener('touchstart', e => { e.preventDefault(); startCandleBlow(); }, { passive: false });
      ['mouseup', 'mouseleave', 'touchend', 'touchcancel'].forEach(evt => {
        els.blowCandleBtn.addEventListener(evt, stopCandleBlow);
      });
    }

    // click the letter itself to finish typing instantly, for anyone too impatient to wait
    if (els.letterText) {
      els.letterText.addEventListener('click', () => {
        if (els.letterText.classList.contains('typing')) finishTyping();
      });
    }
  });

  window.questHandlers = window.questHandlers || {};
  window.questHandlers.chest = startChestQuest;
})();

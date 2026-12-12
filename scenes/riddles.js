(function () {
  window.questStats = window.questStats || { riddleWrongAnswers: 0, fateRerolls: 0, memoryMistakes: 0, hallMisses: 0, alchemyMistakes: 0 };

  const RIDDLE_SETS = {
    easy: [
      {
        question: 'Сколько граней у d20 — кубика, что решает судьбу героя?',
        answers: ['20', 'двадцать'],
        hint: 'Посчитай грани икосаэдра.'
      },
      {
        question: 'Сколько лет сегодня исполняется герою этой истории?',
        answers: ['25', 'двадцать пять'],
        hint: 'Загляни в приглашение на это приключение.'
      },
      {
        question: 'Как называется бросок кубика, который сразу приносит триумф?',
        answers: ['критический успех', 'крит', 'критикал'],
        hint: 'Это то, что случится с тобой в Испытании судьбы.'
      }
    ],
    hard: [
      {
        question: 'Мне исполняется 25. Через сколько лет мой возраст станет ровно вдвое больше, чем был пять лет назад?',
        answers: ['15', 'пятнадцать'],
        hint: 'Пять лет назад герою было 20. Найди x, при котором 25 + x = 40.'
      },
      {
        question: 'У меня нет лёгких, но мне нужен воздух. У меня нет рта, но вода меня убивает. Кто я?',
        answers: ['огонь', 'пламя'],
        hint: 'Подумай, что живёт в очаге и гаснет от одного ведра воды.'
      },
      {
        question: 'Три сундука подписаны: «Золото», «Серебро», «Золото и серебро». Все таблички перепутаны — ни одна не соответствует содержимому. Открыв всего один сундук и вынув одну монету, ты можешь безошибочно подписать все три. Какой сундук открыть?',
        answers: ['золото и серебро', 'смешанный', 'сундук золото и серебро'],
        hint: 'Открой тот, что подписан как смешанный — раз табличка врёт, там лежит что-то одно.'
      },
      {
        question: 'У меня есть стрелки, но нет рук. Есть лицо, но нет глаз. Что я?',
        answers: ['часы'],
        hint: 'Она отсчитывает секунды до твоего дня рождения.'
      }
    ],
    // New Game+ exclusive set — for the ones who came back for round two
    ngplus: [
      {
        question: 'Если в первом прохождении было 25 лет, а теперь снова 25 — сколько лет прошло на самом деле?',
        answers: ['0', 'ноль', 'нисколько'],
        hint: 'New Game+ — это не машина времени, это просто повторный забег.'
      },
      {
        question: 'Чем больше из меня берёшь, тем больше я становлюсь. Что я?',
        answers: ['яма'],
        hint: 'Копают лопатой, а не читают.'
      },
      {
        question: 'Страж уже пал один раз. Что теперь мешает ему сдаться быстрее?',
        answers: ['гордость', 'упрямство'],
        hint: 'Он помнит своё поражение — и не горит желанием его повторять.'
      },
      {
        question: 'Идут два искателя. Один говорит: «Позавчера мне было 24, а в следующем году исполнится 27». Такое возможно только если сегодня определённое число. Какого месяца и числа день рождения у искателя?',
        answers: ['31 декабря', '31.12', 'тридцать первое декабря'],
        // strict matcher: only real spellings of "31 декабря" count (see isDec31 below)
        match: function (raw) { return isDec31(raw); },
        hint: 'Речь ведётся сегодня, 1 января, а день рождения — 31 декабря.'
      }
    ]
  };

  let riddles = [];
  let current = 0;
  let attempts = 0;

  const els = {};

  function cacheEls() {
    els.stageDifficulty = document.getElementById('riddleStageDifficulty');
    els.stageQuestions = document.getElementById('riddleStageQuestions');
    els.diffEasy = document.getElementById('diffEasy');
    els.diffHard = document.getElementById('diffHard');
    els.question = document.getElementById('riddleQuestion');
    els.progress = document.getElementById('riddleProgress');
    els.input = document.getElementById('riddleInput');
    els.feedback = document.getElementById('riddleFeedback');
    els.submit = document.getElementById('riddleSubmit');
    els.leave = document.getElementById('riddleLeave');
  }

  // accepts only spellings of 31 December: "31 декабря", "31.12", "31/12", "31 12",
  // "31-го декабря", "тридцать первое декабря" ... — nothing else (no "1 января", no "новый год")
  function isDec31(raw) {
    var s = String(raw).toLowerCase().replace(/ё/g, 'е').replace(/[«»"'!?,;:()]/g, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/^(это|ответ|день рождения|др)\s+/, '').replace(/\.$/, '').trim();
    if (/^0?31\s*[.\/\-\s]\s*0?12$/.test(s)) return true;
    if (/^31(\s*-?\s*го)?\s+(декабр(я|ь)|дек)$/.test(s)) return true;
    if (/^(декабр(я|ь))\s+31$/.test(s)) return true;
    if (/^тридцать\s+перв(ое|ого|ый)\s+декабр(я|ь)$/.test(s)) return true;
    return false;
  }

  function normalize(str) {
    return str.trim().toLowerCase().replace(/[.,!?ё]/g, m => (m === 'ё' ? 'е' : ''));
  }

  function chooseDifficulty(level) {
    riddles = RIDDLE_SETS[level];
    current = 0;
    els.stageDifficulty.style.display = 'none';
    els.stageQuestions.style.display = 'block';
    renderQuestion();
  }

  function renderQuestion() {
    attempts = 0;
    const r = riddles[current];
    els.question.textContent = r.question;
    els.progress.textContent = `Загадка ${current + 1} / ${riddles.length}`
      + (window.selectedHero === 'Маг' ? ' · подсказки мага приходят быстрее' : '');
    els.feedback.textContent = '';
    els.feedback.className = 'riddle-feedback';
    els.input.value = '';
    els.input.classList.remove('wrong');
    els.input.focus();
  }

  function checkAnswer() {
    const r = riddles[current];
    const guess = normalize(els.input.value);
    if (!guess) return;

    const correct = (typeof r.match === 'function')
      ? r.match(els.input.value)
      : r.answers.some(a => {
        const na = normalize(a);
        return guess === na || guess.includes(na);
      });

    if (correct) {
      els.feedback.textContent = 'Верно! Руна на замке вспыхивает золотом.';
      els.feedback.className = 'riddle-feedback correct';
      els.submit.disabled = true;

      setTimeout(() => {
        els.submit.disabled = false;
        current++;
        if (current >= riddles.length) {
          current = 0;
          window.completeQuest('riddles', {
            icon: '🏆',
            title: 'Острый ум',
            desc: 'Все загадки Зала разгаданы'
          });
        } else {
          renderQuestion();
        }
      }, 900);

    } else {
      attempts++;
      window.questStats.riddleWrongAnswers++;
      els.input.classList.remove('wrong');
      void els.input.offsetWidth;
      els.input.classList.add('wrong');

      els.feedback.className = 'riddle-feedback';
      // Маг ("solves riddles before finishing reading them") gets the hint a beat sooner
      const hintThreshold = window.selectedHero === 'Маг' ? 1 : 2;
      els.feedback.textContent = attempts >= hintThreshold
        ? `Подсказка: ${r.hint}`
        : 'Не то... подумай ещё раз.';
    }
  }

  function startRiddleQuest() {
    cacheEls();
    // difficulty is now chosen once, at the very start of the game — honor that choice here.
    // New Game+ swaps in a whole new riddle set, regardless of the underlying hard-mode flag
    chooseDifficulty(window.newGamePlus ? 'ngplus' : (window.hardMode ? 'hard' : 'easy'));
    window.showScene('scene-riddles');
    // the scene is hidden until showScene() runs, so focus has to happen after it
    setTimeout(function () { if (els.input) els.input.focus({ preventScroll: true }); }, 450);
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheEls();
    els.diffEasy.addEventListener('click', () => chooseDifficulty('easy'));
    els.diffHard.addEventListener('click', () => chooseDifficulty('hard'));
    els.submit.addEventListener('click', checkAnswer);
    els.input.addEventListener('keydown', e => {
      if (e.key === 'Enter') checkAnswer();
    });
    els.leave.addEventListener('click', () => {
      if (window.confirmLeaveChallenge && window.confirmLeaveChallenge()) window.showScene('scene-map');
    });
  });

  window.questHandlers = window.questHandlers || {};
  window.questHandlers.riddles = startRiddleQuest;
})();

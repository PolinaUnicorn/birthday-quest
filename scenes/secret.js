(function () {
  const REPLIES = [
    '«Любопытство, значит. Что ж, честный ответ. Уважаю», — дух подмигивает и растворяется в воздухе.',
    '«О, коллекционер! Тогда у меня для тебя нет других секретов — этот был последний. Но ты молодец, что искал».',
    '«Я? Мелкий дух, приставленный следить, чтобы искатели не скучали. Ты уже слышал(а) меня — я шептал(а) пару слов перед каждым испытанием. Просто обычно не показываюсь. До встречи, герой».'
  ];

  function cacheEls() {
    return {
      choices: document.getElementById('secretChoices'),
      reply: document.getElementById('secretReply'),
      leave: document.getElementById('secretLeave'),
    };
  }

  function startSecretQuest() {
    const els = cacheEls();
    els.choices.style.display = 'flex';
    els.reply.style.display = 'none';
    els.reply.textContent = '';

    window.showScene('scene-secret');

    if (!window.secretFound) {
      window.secretFound = true;
      setTimeout(() => {
        if (window.showAchievement) {
          window.showAchievement({
            icon: '🍄',
            title: 'Дотошный искатель',
            desc: 'Нашёл то, что не было отмечено на карте'
          });
        }
        if (window.saveGame) window.saveGame();
      }, 500);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const els = cacheEls();

    document.querySelectorAll('.secret-choice').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.choice);
        els.choices.style.display = 'none';
        els.reply.textContent = REPLIES[idx] || REPLIES[0];
        els.reply.style.display = 'block';
      });
    });

    if (els.leave) els.leave.addEventListener('click', () => window.showScene('scene-map'));
  });

  window.questHandlers = window.questHandlers || {};
  window.questHandlers.secret = startSecretQuest;
})();

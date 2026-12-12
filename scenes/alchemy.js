(function () {
  window.questStats = window.questStats || { riddleWrongAnswers: 0, fateRerolls: 0, memoryMistakes: 0, hallMisses: 0, alchemyMistakes: 0 };

  const ICONS = { spark: '🔥', drop: '💧', leaf: '🌿', spore: '🍄', bolt: '⚡' };
  // secret order — "bolt" is a decoy that never belongs in the final recipe.
  // deliberately NOT the same left-to-right order the ingredient buttons are shown in below,
  // so the puzzle can't be solved by just clicking the row in order
  const CORRECT_ORDER = ['leaf', 'spore', 'spark', 'drop'];
  const SLOT_COUNT = CORRECT_ORDER.length;

  let chosen = [];
  const els = {};

  function cacheEls() {
    els.slots = document.querySelectorAll('#cauldronRow .cauldron-slot');
    els.ingredients = document.querySelectorAll('#ingredientRow .ingredient');
    els.result = document.getElementById('alchemyResult');
    els.attempts = document.getElementById('alchemyAttempts');
    els.reset = document.getElementById('alchemyReset');
    els.leave = document.getElementById('alchemyLeave');
  }

  function renderSlots() {
    els.slots.forEach((slot, i) => {
      const id = chosen[i];
      slot.textContent = id ? ICONS[id] : '';
      slot.classList.toggle('filled', !!id);
      slot.classList.remove('fizzle');
    });
    els.ingredients.forEach(btn => {
      btn.disabled = chosen.includes(btn.dataset.id);
    });
  }

  function resetAttempt() {
    chosen = [];
    els.result.textContent = '';
    els.result.className = 'fate-result';
    renderSlots();
  }

  function resetGame() {
    resetAttempt();
    els.attempts.innerHTML = '';
  }

  function logAttempt(matches) {
    const row = document.createElement('div');
    row.className = 'alchemy-attempt-row';
    row.innerHTML = `
      <span class="aa-icons">${chosen.map(id => ICONS[id]).join(' ')}</span>
      <span class="aa-score">— ${matches}/${SLOT_COUNT} на своём месте</span>
    `;
    els.attempts.prepend(row);
  }

  function fizzle(matches) {
    if (window.questStats) window.questStats.alchemyMistakes++;
    logAttempt(matches);
    els.slots.forEach(slot => slot.classList.add('fizzle'));
    els.result.className = 'fate-result';
    els.result.textContent = matches === 0
      ? 'Ни один ингредиент не на своём месте. Совсем другой рецепт.'
      : `Близко: ${matches} из ${SLOT_COUNT} легли верно. Пробуй снова.`;
    setTimeout(resetAttempt, 1100);
  }

  function success() {
    logAttempt(SLOT_COUNT);
    els.result.classList.add('show');
    els.result.textContent = 'Все четыре легли точно — зелье вспыхивает мягким зелёным светом!';
    els.ingredients.forEach(btn => (btn.disabled = true));

    setTimeout(() => {
      window.completeQuest('alchemy', {
        icon: '🧪',
        title: 'Зельевар',
        desc: 'Верный рецепт эликсира найден'
      });
    }, 1300);
  }

  function pickIngredient(id) {
    if (chosen.length >= SLOT_COUNT || chosen.includes(id)) return;
    chosen.push(id);
    renderSlots();

    if (chosen.length === SLOT_COUNT) {
      const matches = chosen.filter((v, i) => v === CORRECT_ORDER[i]).length;
      setTimeout(() => (matches === SLOT_COUNT ? success() : fizzle(matches)), 450);
    }
  }

  function startAlchemyQuest() {
    cacheEls();
    resetGame();
    window.showScene('scene-alchemy');
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheEls();
    els.ingredients.forEach(btn => {
      btn.addEventListener('click', () => pickIngredient(btn.dataset.id));
    });
    els.reset.addEventListener('click', resetGame);
    els.leave.addEventListener('click', () => {
      if (window.confirmLeaveChallenge && window.confirmLeaveChallenge()) window.showScene('scene-map');
    });
  });

  window.questHandlers = window.questHandlers || {};
  window.questHandlers.alchemy = startAlchemyQuest;
})();

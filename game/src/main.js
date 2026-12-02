// Word Casefiles — entry point. Reads ?shot= to stage a screenshot scene, otherwise
// starts on the case-select screen. Wires physical + on-screen keyboard, tools, case
// cards and overlay buttons through one delegated handler, then re-renders.

import { createGame, selectCase, toSelect, submitGuess, typeLetter, backspace, useHint, useReveal, useShuffle } from './game.js';
import { renderAll } from './render.js';
import { stageShot } from './shots.js';

const game = createGame();
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) stageShot(shot, game);
renderAll(game);
window.__game = game;
window.__ready = true;

function act() {
  renderAll(game);
}

document.getElementById('app').addEventListener('click', (event) => {
  const key = event.target.closest('[data-key]');
  if (key) {
    const k = key.getAttribute('data-key');
    if (k === 'ENTER') submitGuess(game);
    else if (k === 'BACK') backspace(game);
    else typeLetter(game, k);
    act();
    return;
  }
  const tool = event.target.closest('[data-tool]');
  if (tool) {
    const t = tool.getAttribute('data-tool');
    if (t === 'hint') useHint(game);
    else if (t === 'reveal') useReveal(game);
    else if (t === 'shuffle') useShuffle(game);
    act();
    return;
  }
  const card = event.target.closest('[data-case]');
  if (card) {
    selectCase(game, Number(card.getAttribute('data-case')));
    act();
    return;
  }
  const action = event.target.closest('[data-action]');
  if (action) {
    const a = action.getAttribute('data-action');
    if (a === 'howto') game.howto = true;
    else if (a === 'close-howto') game.howto = false;
    else if (a === 'next-case') selectCase(game, (game.caseIndex + 1) % 5);
    else if (a === 'case-files') toSelect(game);
    act();
  }
});

document.addEventListener('keydown', (event) => {
  if (game.screen !== 'play' || game.howto) return;
  if (event.key === 'Enter') {
    submitGuess(game);
    act();
  } else if (event.key === 'Backspace') {
    backspace(game);
    act();
  } else if (/^[a-zA-Z]$/.test(event.key)) {
    typeLetter(game, event.key);
    act();
  }
});

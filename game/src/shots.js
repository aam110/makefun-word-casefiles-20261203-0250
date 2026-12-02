// Word Casefiles — screenshot staging. Each shot drives the REAL game forward with
// scripted guesses from the word list, so every frame is what a short game really
// looks like, and the same seed always gives the same frame. No randomness anywhere.

import { selectCase, submitGuess, typeLetter } from './game.js';

/** Type a whole word through the real input path, then submit it. */
function playWord(game, word) {
  for (const letter of word) typeLetter(game, letter);
  submitGuess(game);
}

/**
 * Set the game to the named scene and return nothing. Names: cover | start | level2 | win.
 * Any other name is the cover scene.
 */
export function stageShot(name, game) {
  if (name === 'start') {
    game.screen = 'select';
    game.howto = true;
    return;
  }
  if (name === 'level2') {
    selectCase(game, 1);
    playWord(game, 'CLOUD');
    playWord(game, 'LIONS');
    playWord(game, 'LOFTY');
    playWord(game, 'LAKES');
    playWord(game, 'LINEN');
    return;
  }
  if (name === 'win') {
    selectCase(game, 0);
    playWord(game, 'CRANE');
    playWord(game, 'BRAVE');
    playWord(game, 'BREAD');
    playWord(game, 'DRAFT');
    playWord(game, 'DOUGH');
    playWord(game, 'HORSE');
    playWord(game, 'HEDGE');
    playWord(game, 'HONEY');
    return;
  }
  // cover: case 1 mid-chain — two words cracked, the third half-guessed.
  selectCase(game, 0);
  playWord(game, 'CRANE');
  playWord(game, 'BRAVE');
  playWord(game, 'BREAD');
  playWord(game, 'DRAFT');
  playWord(game, 'DOUGH');
  playWord(game, 'HORSE');
  playWord(game, 'HEDGE');
}

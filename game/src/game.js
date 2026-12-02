// Word Casefiles — game state and rules. Pure logic, no DOM here.
// One case is a chain of 3 hidden five-letter words. Each cracked word writes the
// next line of the case story, and the next word starts with the last letter of the
// word just cracked. Six guesses per word, green / yellow / grey letter feedback.

import { CASES, GUESS_WORDS } from './words.js';

export const WORD_LEN = 5;
export const MAX_GUESSES = 6;
export const TOOL_START = { hint: 3, reveal: 2, shuffle: 2 };

export function createGame() {
  return {
    screen: 'select', // select | play | results
    caseIndex: 0,
    wordIndex: 0,
    guesses: [], // { word, marks } for the current word
    solved: [], // solved words of the current case, in order
    hintSlots: [], // { pos, letter } locked into the current input row
    tools: { ...TOOL_START },
    toolsUsed: 0,
    score: 0,
    streak: 0,
    casesSolved: 0,
    medals: {}, // case id -> 'GOLD' | 'SILVER' | 'BRONZE'
    ghost: {}, // case id -> 'S' | 'A' | 'B' | 'C'
    caseDone: {}, // case id -> true once closed (solved or failed)
    guessesUsed: 0, // total guesses in the current case
    keyState: {}, // letter -> best mark so far
    current: '', // typed letters for the current guess, in unlocked-slot order
    cursor: 0, // row position the next keystroke goes to (walks locked slots too)
    message: '',
    howto: false,
    results: null, // { won, medal, ghost, score, breakdown } when a case closes
    keyboardShuffled: false,
  };
}

export function currentCase(game) {
  return CASES[game.caseIndex];
}

export function currentWord(game) {
  return currentCase(game).words[game.wordIndex];
}

export function storyRevealed(game) {
  return game.solved.length;
}

/** Green / yellow / grey marks for a guess against the target, with duplicate handling. */
export function evaluate(guess, target) {
  const marks = Array(WORD_LEN).fill('grey');
  const left = {};
  for (let i = 0; i < WORD_LEN; i++) {
    if (guess[i] === target[i]) marks[i] = 'green';
    else left[target[i]] = (left[target[i]] || 0) + 1;
  }
  for (let i = 0; i < WORD_LEN; i++) {
    if (marks[i] !== 'green' && left[guess[i]] > 0) {
      marks[i] = 'yellow';
      left[guess[i]] -= 1;
    }
  }
  return marks;
}

function markRank(mark) {
  return mark === 'green' ? 2 : mark === 'yellow' ? 1 : 0;
}

function noteKey(game, word, marks) {
  for (let i = 0; i < WORD_LEN; i++) {
    const letter = word[i];
    const had = game.keyState[letter];
    if (had === undefined || markRank(marks[i]) > markRank(had)) game.keyState[letter] = marks[i];
  }
}

function medalFor(totalGuesses) {
  if (totalGuesses <= 8) return 'GOLD';
  if (totalGuesses <= 11) return 'SILVER';
  return 'BRONZE';
}

function ghostFor(totalGuesses, toolsUsed) {
  if (toolsUsed === 0 && totalGuesses <= 8) return 'S';
  if (totalGuesses <= 11) return 'A';
  if (totalGuesses <= 14) return 'B';
  return 'C';
}

function closeCase(game, won) {
  const c = currentCase(game);
  const medal = won ? medalFor(game.guessesUsed) : 'NONE';
  const ghost = won ? ghostFor(game.guessesUsed, game.toolsUsed) : 'F';
  if (won) {
    game.medals[c.id] = medal;
    game.ghost[c.id] = ghost;
    game.casesSolved += 1;
    game.streak += 1;
  } else {
    game.streak = 0;
  }
  game.caseDone[c.id] = true;
  const breakdown = c.words.map((w, i) => ({
    word: w,
    solved: i < game.solved.length,
  }));
  game.results = {
    won,
    medal,
    ghost,
    score: game.score,
    caseName: c.name,
    culprit: c.culprit,
    breakdown,
    guessesUsed: game.guessesUsed,
    toolsUsed: game.toolsUsed,
  };
  game.screen = 'results';
}

export function selectCase(game, index) {
  game.caseIndex = index;
  game.wordIndex = 0;
  game.guesses = [];
  game.solved = [];
  game.hintSlots = [];
  game.tools = { ...TOOL_START };
  game.toolsUsed = 0;
  game.guessesUsed = 0;
  game.keyState = {};
  game.current = '';
  game.cursor = 0;
  game.message = '';
  game.howto = false;
  game.results = null;
  game.keyboardShuffled = false;
  game.screen = 'play';
}

export function toSelect(game) {
  game.screen = 'select';
  game.message = '';
  game.howto = false;
  game.results = null;
}

export function submitGuess(game) {
  // The guess is the composed input row: hint-locked letters plus what the player
  // typed into the remaining slots. (A hint pins a letter, so the typed word alone
  // is shorter than the row — submitting the raw typed text would lose the hint.)
  const word = currentRowLetters(game).join('').toUpperCase();
  if (game.screen !== 'play') return false;
  // An empty cell makes the joined word shorter than five letters, so the
  // length check alone catches an unfinished row.
  if (word.length !== WORD_LEN) {
    game.message = 'NOT ENOUGH LETTERS';
    return false;
  }
  if (!GUESS_WORDS.has(word)) {
    game.message = 'NOT IN WORD LIST';
    return false;
  }
  const target = currentWord(game);
  const marks = evaluate(word, target);
  game.guesses.push({ word, marks });
  game.guessesUsed += 1;
  noteKey(game, word, marks);
  game.current = '';
  game.cursor = 0;
  game.hintSlots = [];
  game.message = '';
  if (marks.every((m) => m === 'green')) {
    game.solved.push(word);
    game.score += 100 + 25 * (MAX_GUESSES - game.guesses.length);
    if (game.wordIndex === 2) {
      closeCase(game, true);
    } else {
      game.wordIndex += 1;
      game.guesses = [];
    }
  } else if (game.guesses.length >= MAX_GUESSES) {
    closeCase(game, false);
  }
  return true;
}

export function typeLetter(game, letter) {
  if (game.screen !== 'play') return;
  if (game.cursor >= WORD_LEN) return;
  const upper = letter.toUpperCase();
  const locked = new Map(game.hintSlots.map((s) => [s.pos, s.letter]));
  // The cursor walks every row position in order. At a hint-locked position the
  // typed letter is only consumed when it IS the locked letter (the player types
  // the whole word and the pinned letter is skipped past); a mismatch is ignored.
  if (locked.has(game.cursor)) {
    if (upper === locked.get(game.cursor)) game.cursor += 1;
    return;
  }
  game.current += upper;
  game.cursor += 1;
}

export function backspace(game) {
  if (game.screen !== 'play') return;
  if (game.current.length === 0) return;
  const locked = new Set(game.hintSlots.map((s) => s.pos));
  const free = [];
  for (let pos = 0; pos < WORD_LEN; pos++) if (!locked.has(pos)) free.push(pos);
  game.current = game.current.slice(0, -1);
  // The cursor goes back to the slot the popped letter occupied.
  game.cursor = free[game.current.length];
}

export function currentRowLetters(game) {
  // The input row: hint-locked letters first, then what the player typed.
  const row = Array(WORD_LEN).fill('');
  for (const slot of game.hintSlots) row[slot.pos] = slot.letter;
  let at = 0;
  for (let i = 0; i < WORD_LEN && at < game.current.length; i++) {
    if (row[i] === '') {
      row[i] = game.current[at];
      at += 1;
    }
  }
  return row;
}

export function useHint(game) {
  if (game.screen !== 'play' || game.tools.hint <= 0) return false;
  const target = currentWord(game);
  const filled = new Set(game.hintSlots.map((s) => s.pos));
  for (let pos = 0; pos < WORD_LEN; pos++) {
    if (filled.has(pos)) continue;
    const already = game.guesses.some((g) => g.marks[pos] === 'green');
    if (already) continue;
    game.hintSlots.push({ pos, letter: target[pos] });
    game.tools.hint -= 1;
    game.toolsUsed += 1;
    // The pin changes the row, so the typed letters are cleared: the player
    // retypes the whole word and the pinned letter is skipped past.
    game.current = '';
    game.cursor = 0;
    game.message = 'HINT: one letter pinned in place — retype your guess';
    return true;
  }
  game.message = 'NOTHING LEFT TO HINT';
  return false;
}

export function useReveal(game) {
  if (game.screen !== 'play' || game.tools.reveal <= 0) return false;
  const target = currentWord(game);
  game.tools.reveal -= 1;
  game.toolsUsed += 1;
  game.guesses.push({ word: target, marks: Array(WORD_LEN).fill('green') });
  game.guessesUsed += 1;
  noteKey(game, target, Array(WORD_LEN).fill('green'));
  game.current = '';
  game.cursor = 0;
  game.hintSlots = [];
  game.solved.push(target);
  game.score += 50;
  game.message = 'REVEALED — no bonus for a free word';
  if (game.wordIndex === 2) closeCase(game, true);
  else {
    game.wordIndex += 1;
    game.guesses = [];
  }
  return true;
}

export function useShuffle(game) {
  if (game.screen !== 'play' || game.tools.shuffle <= 0) return false;
  game.tools.shuffle -= 1;
  game.toolsUsed += 1;
  game.keyboardShuffled = !game.keyboardShuffled;
  game.message = 'KEYBOARD SHUFFLED';
  return true;
}

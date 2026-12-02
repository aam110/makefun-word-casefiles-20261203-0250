// Word Casefiles — DOM rendering. One renderAll(game) rebuilds the whole desk from
// state: header, board (banner, story strip, chain diagram, guess grid, keyboard,
// legend), side panel (case file, suspects, clue board, tools, tries, score, cases),
// and the overlays (how-to, case select, results). No network, no outside refs.

import { CASES } from './words.js';
import { WORD_LEN, MAX_GUESSES, currentCase, currentWord, currentRowLetters } from './game.js';

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function tileClass(mark, filled) {
  if (mark) return `tile ${mark}`;
  return filled ? 'tile filled' : 'tile';
}

function gridHtml(game) {
  const rows = [];
  for (let r = 0; r < MAX_GUESSES; r++) {
    const done = game.guesses[r];
    let cells = '';
    if (done) {
      for (let i = 0; i < WORD_LEN; i++) {
        cells += `<span class="${tileClass(done.marks[i], true)}">${done.word[i]}</span>`;
      }
    } else if (r === game.guesses.length && game.screen === 'play') {
      const letters = currentRowLetters(game);
      for (let i = 0; i < WORD_LEN; i++) {
        const locked = game.hintSlots.some((s) => s.pos === i);
        cells += `<span class="${locked ? 'tile hint' : tileClass(null, letters[i] !== '')}">${letters[i]}</span>`;
      }
    } else {
      for (let i = 0; i < WORD_LEN; i++) cells += '<span class="tile"></span>';
    }
    rows.push(`<div class="grid-row">${cells}</div>`);
  }
  return `<div class="grid">${rows.join('')}</div>`;
}

function keyboardHtml(game) {
  let rows = KEY_ROWS;
  if (game.keyboardShuffled) rows = [KEY_ROWS[2], KEY_ROWS[0], KEY_ROWS[1]];
  return `<div class="keyboard">${rows
    .map(
      (row) =>
        `<div class="key-row">${row
          .map((key) => {
            const mark = key.length === 1 ? game.keyState[key] : null;
            const wide = key === 'ENTER' || key === 'BACK' ? ' wide' : '';
            const label = key === 'BACK' ? 'DEL' : key;
            return `<button class="key${mark ? ` ${mark}` : ''}${wide}" data-key="${key}">${label}</button>`;
          })
          .join('')}</div>`,
    )
    .join('')}</div>`;
}

function chainHtml(game) {
  const c = currentCase(game);
  return `<div class="chain">${c.words
    .map((w, i) => {
      const state = i < game.solved.length ? 'done' : i === game.wordIndex ? 'now' : 'next';
      const shown = state === 'done' ? w : state === 'now' ? `${w[0]}????` : '?????';
      const arrow = i < 2 ? '<span class="arrow">-&gt;</span>' : '';
      return `<span class="chain-word ${state}">${shown}</span>${arrow}`;
    })
    .join('')}</div>`;
}

function storyHtml(game) {
  const c = currentCase(game);
  return `<div class="story">${c.story
    .map((line, i) => {
      const open = i < game.solved.length;
      return `<div class="story-line ${open ? 'open' : 'shut'}"><span class="story-no">${i + 1}.</span> ${
        open ? esc(line) : '????????????????????????????????'
      }</div>`;
    })
    .join('')}</div>`;
}

function panelHtml(game) {
  const c = currentCase(game);
  const solvedNames = game.solved;
  const suspects = c.suspects
    .map((name) => {
      const done = game.screen === 'results' && game.results && game.results.won;
      const isCulprit = name === c.culprit;
      const cls = done && isCulprit ? 'suspect culprit' : 'suspect';
      const tag = done && isCulprit ? ' — CULPRIT' : '';
      return `<div class="${cls}"><span class="initial">${esc(name[0])}</span> ${esc(name)}${tag}</div>`;
    })
    .join('');
  const clues = c.words
    .map((w, i) => {
      const open = i < solvedNames.length;
      return `<div class="clue ${open ? 'open' : ''}"><span class="clue-word">${open ? w : '?????'}</span><span class="clue-line">${
        open ? esc(c.story[i]) : 'clue not yet cracked'
      }</span></div>`;
    })
    .join('');
  const tries = Array.from({ length: MAX_GUESSES }, (_, i) => `<span class="dot ${i < game.guesses.length ? 'used' : ''}"></span>`).join('');
  const medalList = Object.entries(game.medals)
    .map(([id, m]) => `CASE ${id}: ${m}`)
    .join(' · ');
  const caseList = CASES.map((k) => {
    const status = game.caseDone[k.id] ? (game.medals[k.id] ? `★ ${game.medals[k.id]}` : '✗ UNSOLVED') : 'OPEN';
    const here = k.id === c.id ? ' here' : '';
    return `<button class="case-chip${here}" data-case="${k.id - 1}">${k.id}. ${esc(k.name)} — ${status}</button>`;
  }).join('');
  return `<aside class="panel">
    <section class="box casefile">
      <h2>CASE FILE ${c.id} / 5</h2>
      <div class="case-name">${esc(c.name)}</div>
      <div class="case-crime">Crime: ${esc(c.crime)}</div>
      <div class="case-clue">Clue: ${esc(c.clue)}</div>
    </section>
    <section class="box suspects">
      <h2>SUSPECTS — 3 NAMES</h2>
      ${suspects}
    </section>
    <section class="box clueboard">
      <h2>CLUE BOARD — PINNED WORDS</h2>
      ${clues}
    </section>
    <section class="box tools">
      <h2>DETECTIVE TOOLS</h2>
      <div class="tool-row">
        <button class="tool" data-tool="hint">HINT ×${game.tools.hint}</button>
        <button class="tool" data-tool="reveal">REVEAL ×${game.tools.reveal}</button>
        <button class="tool" data-tool="shuffle">SHUFFLE ×${game.tools.shuffle}</button>
      </div>
      <div class="note">NOTE: tools are limited — spend them wisely.</div>
    </section>
    <section class="box tries">
      <h2>TRIES — ${game.guesses.length} OF ${MAX_GUESSES} USED</h2>
      <div class="dots">${tries}</div>
      <div class="note">NOTE: 6 guesses per word. Fail a word, lose the case.</div>
    </section>
    <section class="box scorebox">
      <h2>SCORE ${game.score} · STREAK ${game.streak} · CASES ${game.casesSolved}/5</h2>
      <div class="medals">${medalList === '' ? 'No medals yet — crack a case to earn one.' : esc(medalList)}</div>
    </section>
    <section class="box cases">
      <h2>ALL CASES — PICK ONE</h2>
      <div class="case-list">${caseList}</div>
    </section>
  </aside>`;
}

function legendHtml() {
  return `<div class="legend"><span class="lg green"></span> right letter, right place <span class="lg yellow"></span> right letter, wrong place <span class="lg grey"></span> not in the word</div>`;
}

function boardHtml(game) {
  const c = currentCase(game);
  const target = currentWord(game);
  return `<main class="board">
    <div class="banner">CASE ${c.id} — ${esc(c.name).toUpperCase()} <span class="banner-sub">word ${game.wordIndex + 1} of 3 · starts with ${target[0]}</span></div>
    <div class="note">NOTE: crack a word, reveal a story line.</div>
    ${storyHtml(game)}
    <div class="note">NOTE: CHAIN RULE — the next word starts with the last letter of the word you just cracked.</div>
    ${chainHtml(game)}
    <div class="note">NOTE: 6 guesses per word — green, yellow and grey tell you what fits.</div>
    ${gridHtml(game)}
    ${keyboardHtml(game)}
    ${legendHtml()}
    <div class="message">${esc(game.message)}</div>
  </main>`;
}

function selectHtml(game) {
  const cards = CASES.map((k) => {
    const status = game.caseDone[k.id] ? (game.medals[k.id] ? `SOLVED ★ ${game.medals[k.id]} — GHOST ${game.ghost[k.id]}` : 'UNSOLVED ✗') : 'OPEN — 3 words to crack';
    return `<button class="case-card" data-case="${k.id - 1}">
      <span class="card-no">CASE ${k.id}</span>
      <span class="card-name">${esc(k.name)}</span>
      <span class="card-crime">${esc(k.crime)}</span>
      <span class="card-words">${k.words.join(' → ')}</span>
      <span class="card-status">${status}</span>
    </button>`;
  }).join('');
  return `<main class="board select-board">
    <div class="banner">WORD CASEFILES <span class="banner-sub">5 cases · 15 words · 1 mystery</span></div>
    <div class="select-intro">Pick a case. Crack its 3 chained words. Each cracked word writes the next line of the story — and names the culprit.</div>
    <div class="case-cards">${cards}</div>
    <div class="select-tools"><button class="tool big" data-action="howto">HOW TO PLAY</button></div>
  </main>`;
}

function howtoHtml() {
  return `<div class="overlay" data-overlay="howto">
    <div class="card howto-card">
      <h2>HOW TO PLAY — WORD CASEFILES</h2>
      <ol>
        <li><b>The twist:</b> each case hides 3 five-letter words in a CHAIN. The next word starts with the last letter of the word you just cracked.</li>
        <li><b>Guess:</b> type a 5-letter word (keyboard or on-screen keys), press ENTER. You get 6 guesses per word.</li>
        <li><b>Feedback:</b> green = right letter, right place. Yellow = right letter, wrong place. Grey = not in the word.</li>
        <li><b>Story:</b> every cracked word writes the next line of the case story. Crack all 3 to name the culprit and close the case.</li>
        <li><b>Tools:</b> HINT pins one letter in place (×3). REVEAL cracks the word for you (×2, no bonus). SHUFFLE re-deals the keyboard (×2).</li>
        <li><b>Medals:</b> GOLD ≤ 8 guesses, SILVER ≤ 11, BRONZE after. GHOST S means no tools used and ≤ 8 guesses.</li>
      </ol>
      <button class="tool big" data-action="close-howto">CLOSE — BACK TO THE CASE</button>
    </div>
  </div>`;
}

function resultsHtml(game) {
  const r = game.results;
  const stamp = r.won ? 'SOLVED' : 'UNSOLVED';
  const rows = r.breakdown.map((b) => `<div class="break-row"><span class="break-word">${b.solved ? b.word : '?????'}</span><span>${b.solved ? 'cracked' : 'not cracked'}</span></div>`).join('');
  return `<div class="overlay" data-overlay="results">
    <div class="card results-card">
      <div class="stamp ${r.won ? 'win' : 'lose'}">${stamp}</div>
      <h2>${esc(r.caseName)}</h2>
      <div class="culprit">${r.won ? `Culprit: ${esc(r.culprit)}` : 'The culprit walked free this time.'}</div>
      <div class="medal-line">MEDAL: ${r.medal} · GHOST RATING: ${r.ghost}</div>
      <div class="score-line">SCORE ${r.score} · ${r.guessesUsed} guesses · ${r.toolsUsed} tools used</div>
      <div class="breakdown">${rows}</div>
      <div class="result-actions">
        <button class="tool big" data-action="next-case">NEXT CASE</button>
        <button class="tool big" data-action="case-files">CASE FILES</button>
      </div>
    </div>
  </div>`;
}

export function renderAll(game) {
  const root = document.getElementById('app');
  const header = `<header class="top">
    <span class="title">WORD CASEFILES</span>
    <span class="tagline">5 cases · 15 words · 1 mystery</span>
    <span class="top-score">SCORE ${game.score} · STREAK ${game.streak}</span>
  </header>`;
  let body = '';
  if (game.screen === 'select') {
    body = `<div class="desk">${selectHtml(game)}${panelHtml(game)}</div>`;
  } else {
    body = `<div class="desk">${boardHtml(game)}${panelHtml(game)}</div>`;
  }
  let overlays = '';
  if (game.howto) overlays += howtoHtml();
  if (game.screen === 'results' && game.results) overlays += resultsHtml(game);
  root.innerHTML = header + body + overlays;
}

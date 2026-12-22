import { tictactoeGame } from './games/tictactoe.js';
import { snakeGame } from './games/snake.js';
import { flappyGame } from './games/flappy.js';
import { marioGame } from './games/mario.js';

const GAMES = [
  { id: 'tictactoe', name: 'Cờ ca rô (X/O)', desc: 'Chơi 2 người hoặc đấu máy cơ bản.', module: tictactoeGame },
  { id: 'snake', name: 'Rắn săn mồi', desc: 'Mũi tên / WASD để ăn mồi.', module: snakeGame },
  { id: 'flappy', name: 'Flappy Bird', desc: 'Space hoặc Click để bay qua ống.', module: flappyGame },
  { id: 'mario', name: 'Mini Mario', desc: 'A/D hoặc Trái/Phải chạy, Space nhảy.', module: marioGame },
];

const gridEl = document.getElementById('game-grid');
const modalEl = document.getElementById('game-modal');
const stageEl = document.getElementById('game-stage');
const titleEl = document.getElementById('active-game-title');
const scoreEl = document.getElementById('active-score');
const closeBtn = document.getElementById('close-game-btn');

let currentGame = null;
let currentId = null;

const getBest = (id) => Number(localStorage.getItem(`best_${id}`) || 0);
const setBest = (id, score) => {
  if (score > getBest(id)) localStorage.setItem(`best_${id}`, String(score));
};

function renderGrid() {
  gridEl.innerHTML = '';
  for (const g of GAMES) {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `
      <div>
        <h2>${g.name}</h2>
        <p>${g.desc}</p>
      </div>
      <div>
        <div class="meta">Kỷ lục: <span id="best-${g.id}">${getBest(g.id)}</span></div>
        <button type="button" style="width:100%;margin-top:8px;">Chơi ngay</button>
      </div>
    `;
    card.querySelector('button').addEventListener('click', () => openGame(g));
    gridEl.appendChild(card);
  }
}

function openGame(g) {
  closeGame();
  currentId = g.id;
  currentGame = g.module;
  titleEl.textContent = g.name;
  scoreEl.textContent = 'Điểm: 0';
  stageEl.innerHTML = '';
  modalEl.classList.remove('hidden');

  currentGame.mount(stageEl, (score) => {
    scoreEl.textContent = `Điểm: ${score}`;
    setBest(currentId, score);
    const bestNode = document.getElementById(`best-${currentId}`);
    if (bestNode) bestNode.textContent = String(getBest(currentId));
  });
}

function closeGame() {
  if (currentGame?.unmount) currentGame.unmount();
  currentGame = null;
  currentId = null;
  stageEl.innerHTML = '';
  modalEl.classList.add('hidden');
}

closeBtn.addEventListener('click', closeGame);
renderGrid();

const WINS = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6],
];

export const tictactoeGame = {
  mount(container, onScore) {
    let board = Array(9).fill('');
    let turn = 'X';
    let winsX = 0;
    let done = false;

    const wrap = document.createElement('div');
    const status = document.createElement('div');
    status.className = 'ttt-status';
    const grid = document.createElement('div');
    grid.className = 'ttt-board';
    const resetBtn = document.createElement('button');
    resetBtn.textContent = 'Ván mới';
    resetBtn.style.marginTop = '12px';
    resetBtn.style.width = '100%';

    const checkWinner = () => {
      for (const [a,b,c] of WINS) {
        if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
      }
      return board.every(Boolean) ? 'DRAW' : null;
    };

    const render = () => {
      status.textContent = done ? status.textContent : `Lượt của: ${turn}`;
      grid.innerHTML = '';
      board.forEach((val, idx) => {
        const btn = document.createElement('button');
        btn.className = 'ttt-cell';
        btn.textContent = val;
        btn.addEventListener('click', () => {
          if (done || board[idx]) return;
          board[idx] = turn;
          const res = checkWinner();
          if (res === 'X' || res === 'O') {
            done = true;
            status.textContent = `${res} thắng!`;
            if (res === 'X') { winsX += 1; onScore(winsX); }
          } else if (res === 'DRAW') {
            done = true;
            status.textContent = 'Hòa!';
          } else {
            turn = turn === 'X' ? 'O' : 'X';
          }
          render();
        });
        grid.appendChild(btn);
      });
    };

    resetBtn.addEventListener('click', () => {
      board = Array(9).fill('');
      turn = 'X';
      done = false;
      render();
    });

    wrap.append(status, grid, resetBtn);
    container.appendChild(wrap);
    render();
  },
  unmount() {},
};

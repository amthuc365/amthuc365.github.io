export const snakeGame = {
  _timer: null,
  _onKey: null,
  mount(container, onScore) {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const size = 20;
    let snake = [{ x: 10, y: 10 }];
    let dir = { x: 1, y: 0 };
    let food = { x: 15, y: 10 };
    let score = 0;

    const spawnFood = () => {
      food = {
        x: Math.floor(Math.random() * (canvas.width / size)),
        y: Math.floor(Math.random() * (canvas.height / size)),
      };
    };

    this._onKey = (e) => {
      const k = e.key.toLowerCase();
      if ((k === 'arrowup' || k === 'w') && dir.y !== 1) dir = { x: 0, y: -1 };
      if ((k === 'arrowdown' || k === 's') && dir.y !== -1) dir = { x: 0, y: 1 };
      if ((k === 'arrowleft' || k === 'a') && dir.x !== 1) dir = { x: -1, y: 0 };
      if ((k === 'arrowright' || k === 'd') && dir.x !== -1) dir = { x: 1, y: 0 };
    };
    window.addEventListener('keydown', this._onKey);

    this._timer = setInterval(() => {
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      const hitWall = head.x < 0 || head.y < 0 || head.x >= 20 || head.y >= 20;
      const hitSelf = snake.some((s) => s.x === head.x && s.y === head.y);
      if (hitWall || hitSelf) {
        snake = [{ x: 10, y: 10 }];
        dir = { x: 1, y: 0 };
        score = 0;
        onScore(0);
        spawnFood();
        return;
      }

      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score += 1;
        onScore(score);
        spawnFood();
      } else {
        snake.pop();
      }

      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(food.x * size, food.y * size, size - 2, size - 2);
      ctx.fillStyle = '#22c55e';
      snake.forEach((s) => ctx.fillRect(s.x * size, s.y * size, size - 2, size - 2));
    }, 110);
  },
  unmount() {
    clearInterval(this._timer);
    if (this._onKey) window.removeEventListener('keydown', this._onKey);
  },
};

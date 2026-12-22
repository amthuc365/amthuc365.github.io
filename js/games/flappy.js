export const flappyGame = {
  _raf: null,
  _onKey: null,
  mount(container, onScore) {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 460;
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    let birdY = 200, vy = 0, score = 0;
    const pipes = [];
    let frame = 0;

    const flap = () => { vy = -6.8; };
    this._onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); flap(); } };
    canvas.addEventListener('pointerdown', flap);
    window.addEventListener('keydown', this._onKey);

    const reset = () => {
      birdY = 200; vy = 0; score = 0; pipes.length = 0; frame = 0;
      onScore(0);
    };

    const loop = () => {
      frame += 1;
      vy += 0.35;
      birdY += vy;

      if (frame % 95 === 0) {
        const gap = 125;
        const top = 50 + Math.random() * 210;
        pipes.push({ x: canvas.width, top, bottom: top + gap, passed: false });
      }

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#facc15';
      ctx.fillRect(70, birdY, 24, 24);

      for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i];
        p.x -= 2.6;
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(p.x, 0, 48, p.top);
        ctx.fillRect(p.x, p.bottom, 48, canvas.height - p.bottom);

        const hitX = 94 > p.x && 70 < p.x + 48;
        const hitY = birdY < p.top || birdY + 24 > p.bottom;
        if (hitX && hitY) { reset(); break; }

        if (!p.passed && p.x + 48 < 70) {
          p.passed = true;
          score += 1;
          onScore(score);
        }
        if (p.x < -60) pipes.splice(i, 1);
      }

      if (birdY < 0 || birdY + 24 > canvas.height) reset();
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  },
  unmount() {
    cancelAnimationFrame(this._raf);
    if (this._onKey) window.removeEventListener('keydown', this._onKey);
  },
};


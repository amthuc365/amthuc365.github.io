export const marioGame = {
  _raf: null,
  _keys: new Set(),
  _onDown: null,
  _onUp: null,
  mount(container, onScore) {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 380;
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const groundY = 320;
    let player = { x: 60, y: groundY - 36, w: 30, h: 36, vx: 0, vy: 0, grounded: true };
    let score = 0;
    let coins = [
      { x: 240, y: 240, taken: false },
      { x: 380, y: 190, taken: false },
      { x: 520, y: 250, taken: false },
    ];
    const platforms = [
      { x: 210, y: 275, w: 110, h: 16 },
      { x: 350, y: 225, w: 120, h: 16 },
    ];

    this._onDown = (e) => {
      if (['ArrowLeft','ArrowRight','Space','KeyA','KeyD'].includes(e.code)) e.preventDefault();
      this._keys.add(e.code);
    };
    this._onUp = (e) => this._keys.delete(e.code);
    window.addEventListener('keydown', this._onDown);
    window.addEventListener('keyup', this._onUp);

    const loop = () => {
      const left = this._keys.has('ArrowLeft') || this._keys.has('KeyA');
      const right = this._keys.has('ArrowRight') || this._keys.has('KeyD');
      const jump = this._keys.has('Space') || this._keys.has('ArrowUp') || this._keys.has('KeyW');

      player.vx = (right ? 1 : 0) - (left ? 1 : 0);
      player.x = Math.max(0, Math.min(canvas.width - player.w, player.x + player.vx * 4.2));

      if (jump && player.grounded) {
        player.vy = -11.5;
        player.grounded = false;
      }

      player.vy += 0.55;
      player.y += player.vy;
      player.grounded = false;

      for (const pl of platforms) {
        const withinX = player.x + player.w > pl.x && player.x < pl.x + pl.w;
        const landing = player.vy >= 0 && player.y + player.h >= pl.y && player.y + player.h <= pl.y + pl.h + 10;
        if (withinX && landing) {
          player.y = pl.y - player.h;
          player.vy = 0;
          player.grounded = true;
        }
      }

      if (player.y + player.h >= groundY) {
        player.y = groundY - player.h;
        player.vy = 0;
        player.grounded = true;
      }

      for (const c of coins) {
        if (!c.taken && Math.hypot(player.x + 15 - c.x, player.y + 18 - c.y) < 26) {
          c.taken = true;
          score += 10;
          onScore(score);
        }
      }
      if (coins.every((c) => c.taken)) {
        coins.forEach((c) => { c.taken = false; });
      }

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);

      ctx.fillStyle = '#64748b';
      for (const pl of platforms) ctx.fillRect(pl.x, pl.y, pl.w, pl.h);

      ctx.fillStyle = '#facc15';
      for (const c of coins) {
        if (!c.taken) {
          ctx.beginPath();
          ctx.arc(c.x, c.y, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(player.x, player.y, player.w, player.h);

      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  },
  unmount() {
    cancelAnimationFrame(this._raf);
    this._keys.clear();
    if (this._onDown) window.removeEventListener('keydown', this._onDown);
    if (this._onUp) window.removeEventListener('keyup', this._onUp);
  },
};

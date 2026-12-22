function initFlappy() {
    const width = canvas.width;
    const height = canvas.height;

    let bird = { x: 60, y: 200, radius: 14, velocity: 0 };
    const gravity = 0.45;
    const jump = -7.5;

    let pipes = [];
    const pipeWidth = 52;
    const pipeGap = 130;
    let frameCount = 0;

    let score = 0;
    let highScore = parseInt(localStorage.getItem('flappyHigh')) || 0;
    updateScoreDisplay(score, highScore);

    function flap() {
        bird.velocity = jump;
    }

    window.onkeydown = function (e) {
        if (e.code === 'Space' || e.key === 'ArrowUp') {
            e.preventDefault();
            flap();
        }
    };
    canvas.onclick = flap;

    function updateAndDraw() {
        // Vẽ nền trời
        ctx.fillStyle = '#74c7ec';
        ctx.fillRect(0, 0, width, height);

        // Vật lý chim
        bird.velocity += gravity;
        bird.y += bird.velocity;

        // Tạo ống nước mới
        if (frameCount % 95 === 0) {
            let topHeight = Math.floor(Math.random() * (height - pipeGap - 100)) + 40;
            pipes.push({
                x: width,
                top: topHeight,
                bottom: topHeight + pipeGap,
                passed: false
            });
        }

        // Xử lý và vẽ ống nước
        ctx.fillStyle = '#40a02b';
        for (let i = pipes.length - 1; i >= 0; i--) {
            let p = pipes[i];
            p.x -= 2.5;

            // Ống trên & ống dưới
            ctx.fillRect(p.x, 0, pipeWidth, p.top);
            ctx.fillRect(p.x, p.bottom, pipeWidth, height - p.bottom);

            // Kiểm tra va chạm
            if (
                bird.x + bird.radius > p.x &&
                bird.x - bird.radius < p.x + pipeWidth &&
                (bird.y - bird.radius < p.top || bird.y + bird.radius > p.bottom)
            ) {
                gameOver();
                return;
            }

            // Tính điểm
            if (!p.passed && p.x + pipeWidth < bird.x) {
                p.passed = true;
                score++;
                if (score > highScore) {
                    highScore = score;
                    localStorage.setItem('flappyHigh', highScore);
                }
                updateScoreDisplay(score, highScore);
            }

            // Xóa ống đã trôi qua màn hình
            if (p.x + pipeWidth < 0) {
                pipes.splice(i, 1);
            }
        }

        // Vẽ chim
        ctx.fillStyle = '#f9e2af';
        ctx.beginPath();
        ctx.arc(bird.x, bird.y, bird.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Mắt chim
        ctx.fillStyle = '#11111b';
        ctx.beginPath();
        ctx.arc(bird.x + 5, bird.y - 4, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Chạm đất hoặc bay quá trần
        if (bird.y + bird.radius >= height || bird.y - bird.radius <= 0) {
            gameOver();
            return;
        }

        frameCount++;
        gameLoopId = requestAnimationFrame(updateAndDraw);
    }

    function gameOver() {
        stopAllGames();
        showOverlay(`Game Over! Điểm: ${score}`);
    }

    gameLoopId = requestAnimationFrame(updateAndDraw);
}

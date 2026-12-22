function initSnake() {
    const box = 20;
    const canvasSize = 400;
    let snake = [{ x: 10 * box, y: 10 * box }];
    let direction = 'RIGHT';
    let nextDirection = 'RIGHT';
    let score = 0;
    let highScore = parseInt(localStorage.getItem('snakeHigh')) || 0;

    let food = spawnFood();
    updateScoreDisplay(score, highScore);

    function spawnFood() {
        return {
            x: Math.floor(Math.random() * (canvasSize / box)) * box,
            y: Math.floor(Math.random() * (canvasSize / box)) * box
        };
    }

    window.onkeydown = function (e) {
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
        }
        if (e.key === 'ArrowLeft' && direction !== 'RIGHT') nextDirection = 'LEFT';
        else if (e.key === 'ArrowUp' && direction !== 'DOWN') nextDirection = 'UP';
        else if (e.key === 'ArrowRight' && direction !== 'LEFT') nextDirection = 'RIGHT';
        else if (e.key === 'ArrowDown' && direction !== 'UP') nextDirection = 'DOWN';
    };

    function draw() {
        direction = nextDirection;

        // Vẽ nền
        ctx.fillStyle = '#11111b';
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        // Vẽ thức ăn
        ctx.fillStyle = '#f38ba8';
        ctx.beginPath();
        ctx.arc(food.x + box / 2, food.y + box / 2, box / 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Vẽ rắn
        for (let i = 0; i < snake.length; i++) {
            ctx.fillStyle = i === 0 ? '#a6e3a1' : '#40a02b';
            ctx.fillRect(snake[i].x, snake[i].y, box - 1, box - 1);
        }

        let headX = snake[0].x;
        let headY = snake[0].y;

        if (direction === 'LEFT') headX -= box;
        if (direction === 'UP') headY -= box;
        if (direction === 'RIGHT') headX += box;
        if (direction === 'DOWN') headY += box;

        // Kiểm tra va chạm tường hoặc tự cắn đuôi
        if (
            headX < 0 || headX >= canvasSize ||
            headY < 0 || headY >= canvasSize ||
            snake.some(segment => segment.x === headX && segment.y === headY)
        ) {
            stopAllGames();
            showOverlay(`Thua rồi! Điểm: ${score}`);
            return;
        }

        let newHead = { x: headX, y: headY };

        // Ăn mồi
        if (headX === food.x && headY === food.y) {
            score++;
            if (score > highScore) {
                highScore = score;
                localStorage.setItem('snakeHigh', highScore);
            }
            updateScoreDisplay(score, highScore);
            food = spawnFood();
        } else {
            snake.pop();
        }

        snake.unshift(newHead);
    }

    gameLoopId = setInterval(draw, 110);
}

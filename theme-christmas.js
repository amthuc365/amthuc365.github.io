/*
 * theme-christmas.js — Giao diện Giáng sinh lung linh cho Senhong
 * Cách tắt: Xoá file theme-christmas.js khỏi thư mục dự án là web tự quay về giao diện Sen hồng!
 */
(function () {
    if (document.getElementById('senhong-xmas-style')) return;

    var style = document.createElement('style');
    style.id = 'senhong-xmas-style';
    style.textContent = `
        :root {
            --bg-color: #0b1e1b;
            --bg-mesh:
                radial-gradient(circle at 15% 10%, rgba(220, 38, 38, 0.28), transparent 40%),
                radial-gradient(circle at 85% 15%, rgba(234, 179, 8, 0.22), transparent 42%),
                radial-gradient(circle at 50% 90%, rgba(22, 163, 74, 0.28), transparent 50%);
            --card-bg: rgba(255, 250, 245, 0.94);
            --primary: #dc2626;
            --primary-2: #b91c1c;
            --accent-violet: #15803d;
            --grad-brand: linear-gradient(135deg, #dc2626 0%, #ea580c 45%, #16a34a 100%);
            --grad-soft: linear-gradient(135deg, #fee2e2 0%, #dcfce7 100%);
            --border-color: rgba(220, 38, 38, 0.26);
            --shadow: 0 12px 32px -10px rgba(0, 0, 0, 0.35);
            --shadow-hover: 0 18px 40px -10px rgba(234, 179, 8, 0.28);
        }
        body {
            background-color: #0b1e1b;
        }
        header {
            background: linear-gradient(180deg, rgba(11, 30, 27, 0.96) 0%, rgba(20, 50, 42, 0.85) 75%, transparent 100%) !important;
        }
        .top-nav-row {
            background: linear-gradient(135deg, rgba(255, 250, 240, 0.94) 0%, rgba(254, 242, 242, 0.92) 50%, rgba(240, 253, 244, 0.94) 100%) !important;
            border: 1.5px solid rgba(234, 179, 8, 0.65) !important;
            box-shadow: 0 12px 30px -8px rgba(220, 38, 38, 0.38), 0 0 18px rgba(234, 179, 8, 0.28) !important;
        }
        .nav-icon-btn { color: #b91c1c !important; }
        .nav-icon-btn.active {
            background: linear-gradient(135deg, #dc2626 0%, #16a34a 100%) !important;
            color: #fff !important;
            box-shadow: 0 8px 20px rgba(220, 38, 38, 0.45), 0 0 0 3px rgba(250, 204, 21, 0.35) !important;
        }
        .xmas-lights {
            position: fixed;
            top: 0; left: 0; right: 0;
            height: 18px;
            display: flex;
            justify-content: space-around;
            pointer-events: none;
            z-index: 9999;
        }
        .xmas-bulb {
            width: 10px; height: 14px;
            border-radius: 50% 50% 60% 60%;
            margin-top: -2px;
            animation: xmasBlink 1.6s infinite alternate;
        }
        .xmas-bulb:nth-child(4n+1) { background: #ef4444; box-shadow: 0 0 12px #ef4444; animation-delay: 0s; }
        .xmas-bulb:nth-child(4n+2) { background: #22c55e; box-shadow: 0 0 12px #22c55e; animation-delay: 0.4s; }
        .xmas-bulb:nth-child(4n+3) { background: #facc15; box-shadow: 0 0 12px #facc15; animation-delay: 0.8s; }
        .xmas-bulb:nth-child(4n+4) { background: #38bdf8; box-shadow: 0 0 12px #38bdf8; animation-delay: 1.2s; }
        @keyframes xmasBlink {
            0% { opacity: 0.45; transform: scale(0.92); }
            100% { opacity: 1; transform: scale(1.1); }
        }
        .xmas-snow-container {
            position: fixed;
            inset: 0;
            pointer-events: none;
            overflow: hidden;
            z-index: 120;
        }
        .xmas-flake {
            position: absolute;
            top: -12px;
            color: #fff;
            opacity: 0.85;
            user-select: none;
            text-shadow: 0 0 6px rgba(255,255,255,0.8);
            animation: xmasFall linear infinite;
        }
        @keyframes xmasFall {
            to { transform: translateY(105vh) rotate(360deg); }
        }
        .xmas-badge {
            position: fixed;
            left: 12px;
            bottom: 12px;
            background: rgba(15, 38, 33, 0.88);
            color: #fde047;
            border: 1px solid rgba(250, 204, 21, 0.5);
            padding: 6px 12px;
            border-radius: 999px;
            font-size: 0.78rem;
            font-weight: 700;
            z-index: 180;
            pointer-events: none;
            backdrop-filter: blur(8px);
        }
    `;
    document.head.appendChild(style);

    function mountXmas() {
        if (!document.body) return;

        // Dây đèn nhấp nháy phía trên cùng
        var lights = document.createElement('div');
        lights.className = 'xmas-lights';
        for (var i = 0; i < 22; i++) {
            var b = document.createElement('span');
            b.className = 'xmas-bulb';
            lights.appendChild(b);
        }
        document.body.appendChild(lights);

        // Tuyết rơi nhẹ nhàng
        var snow = document.createElement('div');
        snow.className = 'xmas-snow-container';
        var symbols = ['❄', '❅', '✦', '•'];
        for (var j = 0; j < 28; j++) {
            var f = document.createElement('span');
            f.className = 'xmas-flake';
            f.textContent = symbols[j % symbols.length];
            f.style.left = (Math.random() * 100) + 'vw';
            f.style.fontSize = (10 + Math.random() * 12) + 'px';
            f.style.animationDuration = (6 + Math.random() * 9) + 's';
            f.style.animationDelay = (-Math.random() * 12) + 's';
            snow.appendChild(f);
        }
        document.body.appendChild(snow);

        // Huy hiệu Giáng sinh nhỏ gọn
        var badge = document.createElement('div');
        badge.className = 'xmas-badge';
        badge.textContent = '🎄 Giáng sinh an lành · Senhong';
        document.body.appendChild(badge);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountXmas);
    } else {
        mountXmas();
    }
})();

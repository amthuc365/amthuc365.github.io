/*
 * senhong-broadcast.js — Module gửi thông báo/tin nhắn từ tư cách "Senhong"
 * Cách dùng:
 *  - Đổi ADMIN_EMAILS thành email admin của bạn (mặc định có sẵn duc@xmail.com).
 *  - Khi admin đăng nhập sẽ thấy nút 📢 nhỏ ở góc dưới bên phải để gửi thông báo
 *    đến tất cả người dùng đã đăng ký (hoặc 1 người dùng cụ thể).
 *  - Mọi người dùng khi mở web sẽ thấy hộp thông báo xinh xắn từ Senhong.
 */
(function () {
    var ADMIN_EMAILS = ['duc@xmail.com']; // Bạn có thể thêm email admin khác vào đây

    function isAdmin(user) {
        if (!user || !user.email) return false;
        return ADMIN_EMAILS.indexOf(user.email.toLowerCase()) !== -1;
    }

    function notifyError(msg) {
        if (typeof showToast === 'function') {
            showToast('⚠️ ' + msg);
        }
        try { alert(msg); } catch (e) {}
    }

    var style = document.createElement('style');
    style.textContent = `
        .sh-admin-btn {
            position: fixed;
            right: 16px;
            bottom: 16px;
            width: 48px;
            height: 48px;
            border-radius: 50%;
            background: linear-gradient(135deg, #ec4899, #a855f7);
            color: #fff;
            border: 2px solid #fff;
            box-shadow: 0 10px 24px rgba(168, 85, 247, 0.4);
            font-size: 1.25rem;
            z-index: 300;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
        }
        .sh-banner {
            position: fixed;
            top: 72px;
            left: 50%;
            transform: translateX(-50%);
            width: min(460px, calc(100vw - 24px));
            background: rgba(255, 255, 255, 0.98);
            border: 2px solid rgba(236, 72, 153, 0.4);
            border-radius: 18px;
            padding: 12px 14px;
            box-shadow: 0 18px 44px rgba(24, 16, 36, 0.25);
            z-index: 1500;
            display: flex;
            gap: 10px;
            align-items: flex-start;
        }
        .sh-banner-title { font-weight: 800; font-size: 0.9rem; color: #db2777; margin-bottom: 2px; }
        .sh-banner-text { font-size: 0.88rem; color: #18181b; white-space: pre-wrap; }
        .sh-modal-bg {
            position: fixed; inset: 0;
            background: rgba(24, 16, 36, 0.72);
            backdrop-filter: blur(6px);
            z-index: 1600;
            display: flex; align-items: center; justify-content: center; padding: 14px;
        }
        .sh-modal {
            width: 100%; max-width: 440px;
            background: #fff; border-radius: 20px; padding: 18px;
            box-shadow: 0 24px 60px rgba(0,0,0,0.3);
        }
        .sh-err {
            color: #be123c;
            background: #fff1f2;
            border: 1px solid #fecdd3;
            border-radius: 10px;
            padding: 8px 10px;
            font-size: 0.82rem;
            margin-bottom: 10px;
            display: none;
            word-break: break-word;
        }
    `;
    document.head.appendChild(style);

    function showNotice(item, key, uid) {
        var old = document.getElementById('sh-live-banner');
        if (old) old.remove();
        var box = document.createElement('div');
        box.id = 'sh-live-banner';
        box.className = 'sh-banner';
        box.innerHTML =
            '<div style="font-size:1.35rem;">🌸</div>' +
            '<div style="flex:1;">' +
                '<div class="sh-banner-title">Senhong gửi bạn</div>' +
                '<div class="sh-banner-text"></div>' +
            '</div>' +
            '<button type="button" style="background:#fce7f3;color:#be123c;border:none;border-radius:10px;padding:4px 9px;cursor:pointer;font-weight:700;">✕</button>';
        box.querySelector('.sh-banner-text').textContent = item.text || '';
        box.querySelector('button').onclick = function () {
            try { localStorage.setItem('sh_seen_' + uid + '_' + key, '1'); } catch (e) {}
            box.remove();
        };
        document.body.appendChild(box);
    }

    function openSendModal() {
        if (typeof db === 'undefined' || typeof auth === 'undefined') {
            notifyError('Chưa khởi tạo kết nối Firebase.');
            return;
        }
        var current = auth.currentUser;
        if (!current) {
            notifyError('Bạn cần đăng nhập để gửi thông báo.');
            return;
        }

        var bg = document.createElement('div');
        bg.className = 'sh-modal-bg';
        bg.innerHTML =
            '<div class="sh-modal">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
                    '<strong style="color:#db2777;font-size:1rem;">🌸 Gửi tin nhắn với tư cách Senhong</strong>' +
                    '<button type="button" id="sh-close" style="background:#f3e8ff;border:none;border-radius:8px;padding:4px 10px;cursor:pointer;">✕</button>' +
                '</div>' +
                '<select id="sh-target" style="width:100%;padding:9px;border-radius:10px;border:1px solid rgba(236,72,153,0.3);margin-bottom:8px;">' +
                    '<option value="ALL">📢 Gửi tới TẤT CẢ người dùng</option>' +
                '</select>' +
                '<textarea id="sh-text" autocomplete="off" placeholder="Nhập lời chúc hoặc thông báo từ Senhong..." style="width:100%;min-height:90px;padding:10px;border-radius:10px;border:1px solid rgba(236,72,153,0.3);margin-bottom:10px;"></textarea>' +
                '<div id="sh-err" class="sh-err"></div>' +
                '<div style="display:flex;justify-content:flex-end;gap:8px;">' +
                    '<button type="button" id="sh-cancel" style="background:#f4f4f5;border:none;border-radius:10px;padding:8px 14px;cursor:pointer;">Huỷ</button>' +
                    '<button type="button" id="sh-send" style="background:linear-gradient(135deg,#ec4899,#a855f7);color:#fff;border:none;border-radius:10px;padding:8px 16px;font-weight:700;cursor:pointer;">Gửi ngay</button>' +
                '</div>' +
            '</div>';
        document.body.appendChild(bg);

        var errEl = bg.querySelector('#sh-err');
        var sendBtn = bg.querySelector('#sh-send');
        var sel = bg.querySelector('#sh-target');

        function setErr(msg) {
            errEl.textContent = msg;
            errEl.style.display = msg ? 'block' : 'none';
        }

        if (typeof usersMap === 'object' && usersMap) {
            Object.keys(usersMap).forEach(function (uid) {
                var u = usersMap[uid] || {};
                var opt = document.createElement('option');
                opt.value = uid;
                opt.textContent = (u.displayName || u.email || uid);
                sel.appendChild(opt);
            });
        }

        function close() { bg.remove(); }
        bg.querySelector('#sh-close').onclick = close;
        bg.querySelector('#sh-cancel').onclick = close;
        bg.onclick = function (e) { if (e.target === bg) close(); };

        sendBtn.onclick = function () {
            setErr('');
            var text = bg.querySelector('#sh-text').value.trim();
            var target = sel.value;
            if (!text) {
                setErr('Vui lòng nhập nội dung thông báo trước khi gửi.');
                return;
            }
            if (!isAdmin(auth.currentUser)) {
                setErr('Tài khoản hiện tại không nằm trong danh sách ADMIN_EMAILS.');
                return;
            }

            sendBtn.disabled = true;
            sendBtn.textContent = 'Đang gửi...';

            var ref = db.ref('systemNotices').push();
            ref.set({
                sender: 'Senhong',
                senderUid: auth.currentUser.uid,
                target: target,
                text: text,
                createdAt: Date.now()
            }).then(function () {
                if (typeof showToast === 'function') showToast('🌸 Đã gửi thông báo từ Senhong!');
                close();
            }).catch(function (err) {
                var code = (err && err.code) ? err.code + ': ' : '';
                var detail = (err && err.message) ? err.message : 'Không thể ghi vào systemNotices.';
                setErr('Gửi thất bại (' + code + detail + '). Kiểm tra Firebase Realtime Database Rules cho nhánh /systemNotices.');
                sendBtn.disabled = false;
                sendBtn.textContent = 'Gửi ngay';
            });
        };
    }

    function init() {
        if (typeof auth === 'undefined' || typeof db === 'undefined') return;
        auth.onAuthStateChanged(function (user) {
            var oldBtn = document.getElementById('sh-admin-btn');
            if (oldBtn) oldBtn.remove();
            if (!user) return;

            if (isAdmin(user)) {
                var btn = document.createElement('button');
                btn.id = 'sh-admin-btn';
                btn.type = 'button';
                btn.className = 'sh-admin-btn';
                btn.title = 'Gửi thông báo với tư cách Senhong';
                btn.textContent = '📢';
                btn.onclick = openSendModal;
                document.body.appendChild(btn);
            }

            db.ref('systemNotices').limitToLast(1).on('child_added', function (snap) {
                var item = snap.val();
                var key = snap.key;
                if (!item || !item.text) return;
                if (item.target !== 'ALL' && item.target !== user.uid) return;
                try {
                    if (localStorage.getItem('sh_seen_' + user.uid + '_' + key)) return;
                } catch (e) {}
                showNotice(item, key, user.uid);
            }, function (err) {
                console.warn('Lỗi đọc systemNotices:', err && err.message ? err.message : err);
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

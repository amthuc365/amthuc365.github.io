import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getDatabase, ref, push, set, remove, onChildAdded, onValue,
  query, limitToLast, off, onDisconnect
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

// Thay bằng cấu hình thật từ Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyDUmj54YGZR4Ki49M7aZpAp6Vi5-0Oekqw",
  authDomain: "chat-365-vutriduc.firebaseapp.com",
  databaseURL: "https://chat-365-vutriduc-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "chat-365-vutriduc",
  storageBucket: "chat-365-vutriduc.firebasestorage.app",
  messagingSenderId: "655482399408",
  appId: "1:655482399408:web:b7039da16cee2d45372975"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

const ROOMS = [
  { id: "viet-nam", label: "Việt Nam" },
  { id: "ha-noi", label: "Hà Nội" },
  { id: "da-nang", label: "Đà Nẵng" },
  { id: "sai-gon", label: "Sài Gòn" }
];
const ALLOWED_ROOMS = new Set(ROOMS.map((r) => r.id));

const clientId = localStorage.getItem("chat_client_id") || (() => {
  const id = "u_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  localStorage.setItem("chat_client_id", id);
  return id;
})();

const headerEl = document.querySelector("header");
const roomSelect = document.getElementById("roomSelect");
const unreadBar = document.getElementById("unreadBar");
const nameInput = document.getElementById("nameInput");
const joinBtn = document.getElementById("joinBtn");
const messagesEl = document.getElementById("messages");
const typingBar = document.getElementById("typingBar");
const chatForm = document.getElementById("chatForm");
const msgInput = document.getElementById("msgInput");

const imageInput = document.getElementById("imageInput");
const imagePreviewBar = document.getElementById("imagePreviewBar");
const imagePreviewThumb = document.getElementById("imagePreviewThumb");
const imagePreviewName = document.getElementById("imagePreviewName");
const clearImageBtn = document.getElementById("clearImageBtn");

// Nút đổi nhanh Sáng hồng / Tối (mặc định Sáng hồng)
const themeBtn = document.createElement("button");
themeBtn.type = "button";
themeBtn.className = "theme-btn";

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  themeBtn.textContent = isDark ? "☀️" : "🌙";
  themeBtn.title = isDark ? "Chuyển sang nền sáng hồng" : "Chuyển sang chế độ tối";
  themeBtn.setAttribute("aria-label", themeBtn.title);
  localStorage.setItem("chat_theme", isDark ? "dark" : "light");
}

const savedTheme = localStorage.getItem("chat_theme") || "light";
applyTheme(savedTheme);

themeBtn.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
});
headerEl.appendChild(themeBtn);

// Khôi phục tên & phòng đã lưu
nameInput.value = localStorage.getItem("chat_name") || "Khách";
const savedRoom = localStorage.getItem("chat_room");
if (savedRoom && ALLOWED_ROOMS.has(savedRoom)) {
  roomSelect.value = savedRoom;
}

let currentMsgQuery = null;
let currentTypingRef = null;
let myTypingRef = null;
let typingStopTimer = null;
let typingRenderTimer = null;
let latestTypingMap = {};
let pendingImageData = "";

// Theo dõi tin nhắn mới ở tất cả các phòng
const unreadCounts = Object.fromEntries(ROOMS.map((r) => [r.id, 0]));
const latestMsgTs = Object.fromEntries(ROOMS.map((r) => [r.id, 0]));
const roomWatchQueries = {};

function getRoom() {
  return ALLOWED_ROOMS.has(roomSelect.value) ? roomSelect.value : "viet-nam";
}

function getLastSeen(roomId) {
  return Number(localStorage.getItem(`chat_last_seen_${roomId}`) || 0);
}

function markRoomAsRead(roomId, ts = Date.now()) {
  const prev = getLastSeen(roomId);
  const nextTs = Math.max(prev, ts, latestMsgTs[roomId] || 0);
  localStorage.setItem(`chat_last_seen_${roomId}`, String(nextTs));
  unreadCounts[roomId] = 0;
  renderUnreadUI();
}

function escapeText(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

function sanitizeImageDataUrl(val) {
  if (typeof val !== "string") return "";
  return /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val) ? val : "";
}

function formatFullDateTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const weekday = d.toLocaleDateString("vi-VN", { weekday: "long" });
  const date = d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
  const time = d.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${capWeekday}, ${date} · ${time}`;
}

function renderUnreadUI() {
  const activeRoom = getRoom();
  let totalUnread = 0;
  const chips = [];

  for (const r of ROOMS) {
    const count = r.id === activeRoom ? 0 : (unreadCounts[r.id] || 0);
    totalUnread += count;

    const option = roomSelect.querySelector(`option[value="${r.id}"]`);
    if (option) {
      option.textContent = count > 0 ? `${r.label} (${count})` : r.label;
    }

    if (count > 0) {
      chips.push(
        `<button type="button" class="unread-chip" data-room="${r.id}">${escapeText(r.label)} <strong>+${count}</strong></button>`
      );
    }
  }

  document.title = totalUnread > 0 ? `(${totalUnread}) Chat 365 — Firebase` : "Chat 365 — Firebase";

  if (!chips.length) {
    unreadBar.hidden = true;
    unreadBar.innerHTML = "";
    return;
  }

  unreadBar.hidden = false;
  unreadBar.innerHTML = `<span>Tin mới (${totalUnread}):</span>${chips.join("")}`;
}

unreadBar.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-room]");
  if (!chip) return;
  const targetRoom = chip.getAttribute("data-room");
  if (!ALLOWED_ROOMS.has(targetRoom)) return;
  roomSelect.value = targetRoom;
  subscribeRoom();
});

function watchAllRoomsForUnread() {
  const myName = (nameInput.value.trim() || "Khách");

  for (const r of ROOMS) {
    if (roomWatchQueries[r.id]) off(roomWatchQueries[r.id]);

    const q = query(ref(db, `rooms/${r.id}/messages`), limitToLast(20));
    roomWatchQueries[r.id] = q;

    onValue(q, (snap) => {
      const val = snap.val() || {};
      const lastSeen = getLastSeen(r.id);
      let maxTs = latestMsgTs[r.id] || 0;
      let count = 0;

      for (const msg of Object.values(val)) {
        if (!msg) continue;
        const ts = Number(msg.createdAt || 0);
        if (ts > maxTs) maxTs = ts;
        if (r.id !== getRoom() && ts > lastSeen && msg.sender !== myName) {
          count += 1;
        }
      }

      latestMsgTs[r.id] = maxTs;
      unreadCounts[r.id] = r.id === getRoom() ? 0 : count;
      renderUnreadUI();
    });
  }
}

function renderTypingBar() {
  const now = Date.now();
  const activeNames = Object.entries(latestTypingMap)
    .filter(([id, info]) => id !== clientId && info && info.typing && now - (info.updatedAt || 0) < 3500)
    .map(([, info]) => info.sender || "Ai đó");

  if (!activeNames.length) {
    typingBar.hidden = true;
    typingBar.textContent = "";
    return;
  }

  const label = activeNames.length <= 2
    ? activeNames.join(" và ")
    : `${activeNames[0]} và ${activeNames.length - 1} người khác`;

  typingBar.hidden = false;
  typingBar.innerHTML = `<span>${escapeText(label)} đang gõ tin nhắn</span><span class="typing-dots"></span>`;
}

async function setTypingState(isTyping) {
  if (!myTypingRef) return;
  try {
    if (isTyping) {
      await set(myTypingRef, {
        sender: (nameInput.value.trim() || "Khách").slice(0, 40),
        typing: true,
        updatedAt: Date.now()
      });
    } else {
      await remove(myTypingRef);
    }
  } catch (_) {}
}

function compressImageToDataUrl(file, maxSide = 900, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function clearPendingImage() {
  pendingImageData = "";
  if (imageInput) imageInput.value = "";
  if (imagePreviewThumb) imagePreviewThumb.removeAttribute("src");
  if (imagePreviewBar) imagePreviewBar.hidden = true;
}

if (imageInput) {
  imageInput.addEventListener("change", async () => {
    const file = imageInput.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      if (compressed.length > 1_400_000) {
        alert("Ảnh hơi lớn sau khi nén, hãy chọn ảnh nhẹ hơn.");
        clearPendingImage();
        return;
      }
      pendingImageData = compressed;
      if (imagePreviewThumb) imagePreviewThumb.src = compressed;
      if (imagePreviewName) imagePreviewName.textContent = file.name;
      if (imagePreviewBar) imagePreviewBar.hidden = false;
    } catch {
      alert("Không đọc được ảnh này.");
      clearPendingImage();
    }
  });
}

if (clearImageBtn) {
  clearImageBtn.addEventListener("click", clearPendingImage);
}

function subscribeRoom() {
  if (currentMsgQuery) off(currentMsgQuery);
  if (currentTypingRef) off(currentTypingRef);
  if (myTypingRef) remove(myTypingRef).catch(() => {});

  messagesEl.innerHTML = "";
  latestTypingMap = {};
  renderTypingBar();

  const room = getRoom();
  localStorage.setItem("chat_room", room);
  markRoomAsRead(room, Date.now());

  currentMsgQuery = query(ref(db, `rooms/${room}/messages`), limitToLast(50));
  onChildAdded(currentMsgQuery, (snap) => {
    const data = snap.val();
    if (!data) return;
    const myName = (nameInput.value.trim() || "Khách");
    const div = document.createElement("div");
    div.className = "msg" + (data.sender === myName ? " mine" : "");
    const timeStr = formatFullDateTime(data.createdAt);
    const safeImg = sanitizeImageDataUrl(data.imageData);
    const text = (data.text || "").trim();
    const photoHtml = safeImg
      ? `<img class="msg-photo" src="${safeImg}" alt="Ảnh đính kèm" loading="lazy" />`
      : "";

    div.innerHTML = `
      <div class="meta"><strong>${escapeText(data.sender)}</strong>${timeStr ? ` · ${escapeText(timeStr)}` : ""}</div>
      ${text ? `<div>${escapeText(text)}</div>` : ""}
      ${photoHtml}
    `;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    markRoomAsRead(room, Number(data.createdAt || Date.now()));
  });

  currentTypingRef = ref(db, `rooms/${room}/typing`);
  myTypingRef = ref(db, `rooms/${room}/typing/${clientId}`);
  onDisconnect(myTypingRef).remove().catch(() => {});

  onValue(currentTypingRef, (snap) => {
    latestTypingMap = snap.val() || {};
    renderTypingBar();
  });
}

msgInput.addEventListener("input", () => {
  const hasText = msgInput.value.trim().length > 0;
  clearTimeout(typingStopTimer);

  if (!hasText) {
    setTypingState(false);
    return;
  }

  setTypingState(true);
  typingStopTimer = setTimeout(() => {
    setTypingState(false);
  }, 2500);
});

joinBtn.addEventListener("click", () => {
  localStorage.setItem("chat_name", nameInput.value.trim() || "Khách");
  subscribeRoom();
  watchAllRoomsForUnread();
});

roomSelect.addEventListener("change", () => {
  subscribeRoom();
});

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = msgInput.value.trim();
  const sender = (nameInput.value.trim() || "Khách");
  const room = getRoom();
  if (!text && !pendingImageData) return;

  clearTimeout(typingStopTimer);
  localStorage.setItem("chat_name", sender);
  const now = Date.now();

  try {
    await push(ref(db, `rooms/${room}/messages`), {
      sender,
      text,
      imageData: pendingImageData || "",
      createdAt: now
    });
    markRoomAsRead(room, now);
    await setTypingState(false);
    clearPendingImage();
    msgInput.value = "";
  } catch (err) {
    alert("Lỗi gửi tin nhắn: " + (err?.message || err));
  }
});

typingRenderTimer = setInterval(renderTypingBar, 1000);

window.addEventListener("pagehide", () => {
  clearInterval(typingRenderTimer);
  setTypingState(false);
});

subscribeRoom();
watchAllRoomsForUnread();

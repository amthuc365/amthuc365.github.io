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

const ALLOWED_ROOMS = new Set(["viet-nam", "ha-noi", "da-nang", "sai-gon"]);
const clientId = localStorage.getItem("chat_client_id") || (() => {
  const id = "u_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  localStorage.setItem("chat_client_id", id);
  return id;
})();

const headerEl = document.querySelector("header");
const roomSelect = document.getElementById("roomSelect");
const nameInput = document.getElementById("nameInput");
const joinBtn = document.getElementById("joinBtn");
const messagesEl = document.getElementById("messages");
const typingBar = document.getElementById("typingBar");
const chatForm = document.getElementById("chatForm");
const msgInput = document.getElementById("msgInput");

// Nút đổi nhanh Sáng hồng / Tối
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

const savedTheme =
  localStorage.getItem("chat_theme") ||
  (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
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

function getRoom() {
  return ALLOWED_ROOMS.has(roomSelect.value) ? roomSelect.value : "viet-nam";
}

function escapeText(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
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

function subscribeRoom() {
  if (currentMsgQuery) off(currentMsgQuery);
  if (currentTypingRef) off(currentTypingRef);
  if (myTypingRef) remove(myTypingRef).catch(() => {});

  messagesEl.innerHTML = "";
  latestTypingMap = {};
  renderTypingBar();

  const room = getRoom();
  localStorage.setItem("chat_room", room);

  currentMsgQuery = query(ref(db, `rooms/${room}/messages`), limitToLast(50));
  onChildAdded(currentMsgQuery, (snap) => {
    const data = snap.val();
    if (!data) return;
    const myName = (nameInput.value.trim() || "Khách");
    const div = document.createElement("div");
    div.className = "msg" + (data.sender === myName ? " mine" : "");
    const timeStr = formatFullDateTime(data.createdAt);
    div.innerHTML = `
      <div class="meta"><strong>${escapeText(data.sender)}</strong>${timeStr ? ` · ${escapeText(timeStr)}` : ""}</div>
      <div>${escapeText(data.text)}</div>
    `;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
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
});

roomSelect.addEventListener("change", () => {
  subscribeRoom();
});

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = msgInput.value.trim();
  const sender = (nameInput.value.trim() || "Khách");
  const room = getRoom();
  if (!text) return;

  clearTimeout(typingStopTimer);
  localStorage.setItem("chat_name", sender);
  await push(ref(db, `rooms/${room}/messages`), {
    sender,
    text,
    createdAt: Date.now()
  });
  await setTypingState(false);
  msgInput.value = "";
});

typingRenderTimer = setInterval(renderTypingBar, 1000);

window.addEventListener("pagehide", () => {
  clearInterval(typingRenderTimer);
  setTypingState(false);
});

subscribeRoom();

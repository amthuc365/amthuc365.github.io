import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getDatabase, ref, push, onChildAdded, query, limitToLast, off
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

const roomInput = document.getElementById("roomInput");
const nameInput = document.getElementById("nameInput");
const joinBtn = document.getElementById("joinBtn");
const messagesEl = document.getElementById("messages");
const chatForm = document.getElementById("chatForm");
const msgInput = document.getElementById("msgInput");

nameInput.value = localStorage.getItem("chat_name") || "Khách";

let currentRef = null;

function escapeText(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

function subscribeRoom() {
  if (currentRef) off(currentRef);
  messagesEl.innerHTML = "";

  const room = (roomInput.value.trim() || "chung").replace(/[.#$/[\]]/g, "_");
  roomInput.value = room;
  currentRef = query(ref(db, `rooms/${room}/messages`), limitToLast(50));

  onChildAdded(currentRef, (snap) => {
    const data = snap.val();
    if (!data) return;
    const myName = (nameInput.value.trim() || "Khách");
    const div = document.createElement("div");
    div.className = "msg" + (data.sender === myName ? " mine" : "");
    const time = data.createdAt
      ? new Date(data.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
      : "";
    div.innerHTML = `
      <div class="meta"><strong>${escapeText(data.sender)}</strong> · ${time}</div>
      <div>${escapeText(data.text)}</div>
    `;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  });
}

joinBtn.addEventListener("click", () => {
  localStorage.setItem("chat_name", nameInput.value.trim() || "Khách");
  subscribeRoom();
});

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = msgInput.value.trim();
  const sender = (nameInput.value.trim() || "Khách");
  const room = (roomInput.value.trim() || "chung").replace(/[.#$/[\]]/g, "_");
  if (!text) return;

  localStorage.setItem("chat_name", sender);
  await push(ref(db, `rooms/${room}/messages`), {
    sender,
    text,
    createdAt: Date.now()
  });
  msgInput.value = "";
});

subscribeRoom();

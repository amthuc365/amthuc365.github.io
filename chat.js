import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getDatabase, ref, push, set, update, remove,
  onChildAdded, onChildChanged, onValue,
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
const auth = getAuth(app);
const db = getDatabase(app);

const ROOMS = [
  { id: "viet-nam", label: "Việt Nam" },
  { id: "ha-noi", label: "Hà Nội" },
  { id: "da-nang", label: "Đà Nẵng" },
  { id: "sai-gon", label: "Sài Gòn" }
];
const ALLOWED_ROOMS = new Set(ROOMS.map((r) => r.id));

const fallbackClientId = localStorage.getItem("chat_client_id") || (() => {
  const id = "u_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  localStorage.setItem("chat_client_id", id);
  return id;
})();

const headerEl = document.querySelector("header");
const roomSelect = document.getElementById("roomSelect");
const unreadBar = document.getElementById("unreadBar");
const nameInput = document.getElementById("nameInput");
const joinBtn = document.getElementById("joinBtn");
const authOpenBtn = document.getElementById("authOpenBtn");
const logoutBtn = document.getElementById("logoutBtn");
const messagesEl = document.getElementById("messages");
const typingBar = document.getElementById("typingBar");
const chatForm = document.getElementById("chatForm");
const msgInput = document.getElementById("msgInput");

// Modal Auth
const authModal = document.getElementById("authModal");
const authTitle = document.getElementById("authTitle");
const authCloseBtn = document.getElementById("authCloseBtn");
const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");
const authForm = document.getElementById("authForm");
const authDisplayName = document.getElementById("authDisplayName");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authError = document.getElementById("authError");
const authSubmitBtn = document.getElementById("authSubmitBtn");

let authMode = "login"; // "login" | "register"

function setAuthMode(mode) {
  authMode = mode;
  const isRegister = mode === "register";
  tabLogin.classList.toggle("active", !isRegister);
  tabRegister.classList.toggle("active", isRegister);
  authTitle.textContent = isRegister ? "Đăng ký Chat 365" : "Đăng nhập Chat 365";
  authSubmitBtn.textContent = isRegister ? "Tạo tài khoản" : "Đăng nhập";
  authDisplayName.hidden = !isRegister;
  authPassword.autocomplete = isRegister ? "new-password" : "current-password";
  authError.hidden = true;
  authError.textContent = "";
}

function openAuthModal(mode = "login") {
  setAuthMode(mode);
  authModal.hidden = false;
  authEmail.focus();
}

function closeAuthModal() {
  authModal.hidden = true;
  authError.hidden = true;
  authError.textContent = "";
}

// Gắn sự kiện mở/đóng modal ngay lập tức
authOpenBtn.addEventListener("click", () => openAuthModal("login"));
authCloseBtn.addEventListener("click", closeAuthModal);
tabLogin.addEventListener("click", () => setAuthMode("login"));
tabRegister.addEventListener("click", () => setAuthMode("register"));
authModal.addEventListener("click", (e) => {
  if (e.target === authModal) closeAuthModal();
});

const imageInput = document.getElementById("imageInput");
const imagePopover = document.getElementById("imagePopover");
const imagePreviewThumb = document.getElementById("imagePreviewThumb");
const clearImageBtn = document.getElementById("clearImageBtn");

// Lightbox xem ảnh & zoom
const lightboxModal = document.getElementById("lightboxModal");
const lightboxStage = document.getElementById("lightboxStage");
const lightboxImg = document.getElementById("lightboxImg");
const zoomInBtn = document.getElementById("zoomInBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const zoomResetBtn = document.getElementById("zoomResetBtn");
const lightboxCloseBtn = document.getElementById("lightboxCloseBtn");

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

nameInput.value = localStorage.getItem("chat_name") || "Khách";
const savedRoom = localStorage.getItem("chat_room");
if (savedRoom && ALLOWED_ROOMS.has(savedRoom)) {
  roomSelect.value = savedRoom;
}

let currentUser = null;
let currentMsgQuery = null;
let currentTypingRef = null;
let myTypingRef = null;
let typingStopTimer = null;
let typingRenderTimer = null;
let latestTypingMap = {};

let pendingImageData = "";
let pendingObjectUrl = "";

const unreadCounts = Object.fromEntries(ROOMS.map((r) => [r.id, 0]));
const latestMsgTs = Object.fromEntries(ROOMS.map((r) => [r.id, 0]));
const roomWatchQueries = {};

function getActorId() {
  return currentUser ? currentUser.uid : fallbackClientId;
}

function getSenderName() {
  const typed = nameInput.value.trim();
  if (typed) return typed;
  if (currentUser?.displayName) return currentUser.displayName;
  if (currentUser?.email) return currentUser.email.split("@")[0];
  return "Khách";
}

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = authEmail.value.trim();
  const password = authPassword.value;
  const displayName = authDisplayName.value.trim();

  authSubmitBtn.disabled = true;
  authError.hidden = true;
  authError.textContent = "";

  try {
    if (authMode === "register") {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const finalName = displayName || email.split("@")[0] || "Thành viên";
      await updateProfile(cred.user, { displayName: finalName });
      nameInput.value = finalName;
      localStorage.setItem("chat_name", finalName);
    } else {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const finalName = cred.user.displayName || email.split("@")[0] || "Thành viên";
      nameInput.value = finalName;
      localStorage.setItem("chat_name", finalName);
    }
    authPassword.value = "";
    closeAuthModal();
  } catch (err) {
    authError.textContent = err?.message || "Xác thực thất bại.";
    authError.hidden = false;
  } finally {
    authSubmitBtn.disabled = false;
  }
});

logoutBtn.addEventListener("click", async () => {
  try {
    if (myTypingRef) await remove(myTypingRef).catch(() => {});
    await signOut(auth);
  } catch (err) {
    alert("Lỗi đăng xuất: " + (err?.message || err));
  }
});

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
  const clean = val.replace(/\s+/g, "");
  return /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(clean) ? clean : "";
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
  const myName = getSenderName();
  const actorId = getActorId();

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
        if (r.id !== getRoom() && ts > lastSeen && msg.sender !== myName && msg.senderId !== actorId) {
          count += 1;
        }
      }

      latestMsgTs[r.id] = maxTs;
      unreadCounts[r.id] = r.id === getRoom() ? 0 : count;
      renderUnreadUI();
    }, () => {});
  }
}

function renderTypingBar() {
  const now = Date.now();
  const actorId = getActorId();
  const activeNames = Object.entries(latestTypingMap)
    .filter(([id, info]) => id !== actorId && info && info.typing && now - (info.updatedAt || 0) < 3500)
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
        sender: getSenderName().slice(0, 40),
        typing: true,
        updatedAt: Date.now()
      });
    } else {
      await remove(myTypingRef);
    }
  } catch (_) {}
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function compressImageToDataUrl(file, maxSide = 900, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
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
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function clearPendingImage() {
  pendingImageData = "";
  if (pendingObjectUrl) {
    URL.revokeObjectURL(pendingObjectUrl);
    pendingObjectUrl = "";
  }
  if (imageInput) imageInput.value = "";
  if (imagePreviewThumb) imagePreviewThumb.removeAttribute("src");
  if (imagePopover) imagePopover.hidden = true;
}

if (imageInput) {
  imageInput.addEventListener("change", async () => {
    const file = imageInput.files?.[0];
    if (!file) return;

    if (pendingObjectUrl) URL.revokeObjectURL(pendingObjectUrl);
    pendingObjectUrl = URL.createObjectURL(file);
    if (imagePreviewThumb) imagePreviewThumb.src = pendingObjectUrl;
    if (imagePopover) imagePopover.hidden = false;

    try {
      let prepared = "";
      try {
        prepared = await compressImageToDataUrl(file);
      } catch {
        const raw = await readFileAsDataUrl(file);
        if (sanitizeImageDataUrl(raw) && raw.length <= 1_400_000) {
          prepared = raw;
        }
      }

      if (!prepared || !sanitizeImageDataUrl(prepared)) {
        alert("Không đọc được định dạng ảnh này.");
        clearPendingImage();
        return;
      }
      if (prepared.length > 1_400_000) {
        alert("Ảnh hơi lớn sau khi nén, hãy chọn ảnh nhẹ hơn.");
        clearPendingImage();
        return;
      }

      pendingImageData = prepared;
    } catch {
      alert("Không đọc được ảnh này.");
      clearPendingImage();
    }
  });
}

if (clearImageBtn) {
  clearImageBtn.addEventListener("click", clearPendingImage);
}

// Lightbox
let lbScale = 1;
let lbX = 0;
let lbY = 0;
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let pinchStartDist = 0;
let pinchStartScale = 1;
let lastTapTime = 0;

function applyLightboxTransform() {
  lightboxImg.style.transform = `translate(${lbX}px, ${lbY}px) scale(${lbScale})`;
  zoomResetBtn.textContent = `${Math.round(lbScale * 100)}%`;
}

function setLightboxZoom(nextScale) {
  lbScale = Math.min(4, Math.max(1, Number(nextScale.toFixed(2))));
  if (lbScale === 1) {
    lbX = 0;
    lbY = 0;
  }
  applyLightboxTransform();
}

function openLightbox(src) {
  if (!src) return;
  lbScale = 1;
  lbX = 0;
  lbY = 0;
  lightboxImg.src = src;
  applyLightboxTransform();
  lightboxModal.hidden = false;
}

function closeLightbox() {
  lightboxModal.hidden = true;
  lightboxImg.removeAttribute("src");
  lbScale = 1;
  lbX = 0;
  lbY = 0;
}

zoomInBtn.addEventListener("click", () => setLightboxZoom(lbScale + 0.5));
zoomOutBtn.addEventListener("click", () => setLightboxZoom(lbScale - 0.5));
zoomResetBtn.addEventListener("click", () => setLightboxZoom(1));
lightboxCloseBtn.addEventListener("click", closeLightbox);

lightboxStage.addEventListener("click", (e) => {
  if (e.target === lightboxStage) closeLightbox();
});

lightboxImg.addEventListener("dblclick", () => {
  setLightboxZoom(lbScale > 1 ? 1 : 2.2);
});

lightboxStage.addEventListener("wheel", (e) => {
  e.preventDefault();
  setLightboxZoom(lbScale + (e.deltaY < 0 ? 0.35 : -0.35));
}, { passive: false });

lightboxStage.addEventListener("pointerdown", (e) => {
  if (e.target !== lightboxImg) return;
  const now = Date.now();
  if (now - lastTapTime < 280) {
    setLightboxZoom(lbScale > 1 ? 1 : 2.2);
    lastTapTime = 0;
    return;
  }
  lastTapTime = now;

  if (lbScale <= 1) return;
  isDragging = true;
  dragStartX = e.clientX - lbX;
  dragStartY = e.clientY - lbY;
  lightboxImg.setPointerCapture(e.pointerId);
});

lightboxStage.addEventListener("pointermove", (e) => {
  if (!isDragging || lbScale <= 1) return;
  lbX = e.clientX - dragStartX;
  lbY = e.clientY - dragStartY;
  applyLightboxTransform();
});

lightboxStage.addEventListener("pointerup", () => {
  isDragging = false;
});

function getTouchDistance(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

lightboxStage.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2) {
    isDragging = false;
    pinchStartDist = getTouchDistance(e.touches);
    pinchStartScale = lbScale;
  }
}, { passive: true });

lightboxStage.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2 && pinchStartDist > 0) {
    const dist = getTouchDistance(e.touches);
    setLightboxZoom(pinchStartScale * (dist / pinchStartDist));
  }
}, { passive: true });

lightboxStage.addEventListener("touchend", () => {
  pinchStartDist = 0;
});

document.addEventListener("keydown", (e) => {
  if (!lightboxModal.hidden && e.key === "Escape") closeLightbox();
  if (!authModal.hidden && e.key === "Escape") closeAuthModal();
});

async function recallMessage(roomId, msgKey) {
  if (!msgKey) return;
  if (!confirm("Thu hồi tin nhắn này?")) return;
  try {
    await update(ref(db, `rooms/${roomId}/messages/${msgKey}`), {
      text: "",
      imageData: "",
      recalled: true,
      recalledAt: Date.now()
    });
  } catch (err) {
    alert("Không thu hồi được: " + (err?.message || err));
  }
}

function buildMessageElement(key, data) {
  const myName = getSenderName();
  const actorId = getActorId();
  const isMine = data.senderId ? data.senderId === actorId : data.sender === myName;
  const div = document.createElement("div");
  div.dataset.key = key;
  div.className = "msg" + (isMine ? " mine" : "") + (data.recalled ? " recalled" : "");

  const timeStr = formatFullDateTime(data.createdAt);
  const canRecall = !data.recalled && isMine;

  let bodyHtml = "";
  if (data.recalled) {
    bodyHtml = `<div>Tin nhắn đã được thu hồi</div>`;
  } else {
    const safeImg = sanitizeImageDataUrl(data.imageData);
    const text = (data.text || "").trim();
    const photoHtml = safeImg
      ? `<img class="msg-photo" src="${safeImg}" alt="Ảnh đính kèm" loading="lazy" />`
      : "";
    bodyHtml = `${text ? `<div>${escapeText(text)}</div>` : ""}${photoHtml}`;
  }

  const recallHtml = canRecall
    ? `<button type="button" class="recall-btn" data-key="${escapeText(key)}">Thu hồi</button>`
    : "";

  div.innerHTML = `
    <div class="meta"><strong>${escapeText(data.sender)}</strong>${timeStr ? ` · ${escapeText(timeStr)}` : ""}</div>
    ${bodyHtml}
    ${recallHtml}
  `;
  return div;
}

messagesEl.addEventListener("click", (e) => {
  const recallBtn = e.target.closest(".recall-btn");
  if (recallBtn) {
    const key = recallBtn.getAttribute("data-key");
    const room = messagesEl.dataset.room 

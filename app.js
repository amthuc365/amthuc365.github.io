import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, sendPasswordResetEmail, updateProfile, signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getDatabase, ref, push, set, remove, update, onValue,
  query, orderByChild, limitToLast, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

// ====== DÁN CẤU HÌNH FIREBASE CỦA CẬU VÀO ĐÂY ======
const firebaseConfig = {
  apiKey: "DAN_API_KEY",
  authDomain: "TEN_DU_AN.firebaseapp.com",
  databaseURL: "DAN_DATABASE_URL",
  projectId: "TEN_DU_AN",
  appId: "DAN_APP_ID"
};
// ====================================================

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

const MAX_IMAGE_CHARS = 400000; // phải nhỏ hơn giới hạn trong Rules
const MAX_POSTS = 20;
const $ = (id) => document.getElementById(id);

let isRegister = false;
let likes = {};
let stops = [];

// ---------- Đăng ký / đăng nhập ----------
const ERRORS = {
  "auth/email-already-in-use": "Email này đã được đăng ký.",
  "auth/invalid-email": "Email không hợp lệ.",
  "auth/invalid-credential": "Sai email hoặc mật khẩu.",
  "auth/weak-password": "Mật khẩu quá yếu.",
  "auth/too-many-requests": "Thử quá nhiều lần, hãy đợi một lát.",
  "auth/operation-not-allowed": "Chưa bật đăng nhập Email/Password trong Firebase.",
  "auth/unauthorized-domain": "Tên miền này chưa được cho phép trong Firebase."
};
const errorText = (err) => ERRORS[err.code] || "Lỗi: " + (err.code || err.message);

$("toggleAuth").onclick = () => {
  isRegister = !isRegister;
  const label = isRegister ? "Đăng ký" : "Đăng nhập";
  $("authTitle").textContent = label;
  $("authSubmit").textContent = label;
  $("toggleAuth").textContent = isRegister
    ? "Đã có tài khoản? Đăng nhập"
    : "Chưa có tài khoản? Đăng ký";
  $("nameInput").hidden = !isRegister;
  $("nameInput").required = isRegister;
  $("authMsg").textContent = "";
};

$("authForm").onsubmit = async (e) => {
  e.preventDefault();
  const email = $("emailInput").value.trim();
  const password = $("passwordInput").value;
  $("authMsg").textContent = "";
  $("authSubmit").disabled = true;
  try {
    if (isRegister) {
      const name = $("nameInput").value.trim();
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      $("userName").textContent = displayName();
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
    $("authForm").reset();
  } catch (err) {
    $("authMsg").textContent = errorText(err);
  } finally {
    $("authSubmit").disabled = false;
  }
};

$("resetBtn").onclick = async () => {
  const email = $("emailInput").value.trim();
  if (!email) {
    $("authMsg").textContent = "Nhập email trước rồi bấm lại nhé.";
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    $("authMsg").textContent = "Nếu email đã đăng ký, hãy kiểm tra hộp thư (cả mục spam).";
  } catch (err) {
    $("authMsg").textContent = errorText(err);
  }
};

$("logoutBtn").onclick = () => signOut(auth);

function displayName() {
  const user = auth.currentUser;
  return (user.displayName || user.email.split("@")[0]).slice(0, 40);
}

onAuthStateChanged(auth, (user) => {
  stops.forEach((stop) => stop());
  stops = [];
  likes = {};
  $("feed").replaceChildren();
  $("postForm").reset();
  $("preview").hidden = true;

  $("authBox").hidden = !!user;
  $("appBox").hidden = !user;
  $("userBox").hidden = !user;
  if (user) {
    $("userName").textContent = displayName();
    listen();
  }
});

// ---------- Bảng tin ----------
function listen() {
  const showError = (err) => { $("postMsg").textContent = "Không tải được: " + err.message; };
  const postsQuery = query(ref(db, "social_posts"), orderByChild("createdAt"), limitToLast(MAX_POSTS));

  stops.push(onValue(postsQuery, (snap) => {
    const posts = [];
    snap.forEach((child) => { posts.push({ id: child.key, ...child.val() }); });
    posts.reverse(); // mới nhất lên đầu
    renderFeed(posts);
  }, showError));

  stops.push(onValue(ref(db, "social_likes"), (snap) => {
    likes = snap.val() || {};
    document.querySelectorAll(".like").forEach(paintLike);
  }, showError));
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text; // textContent giúp chống chèn mã độc
  return node;
}

function renderFeed(posts) {
  if (!posts.length) {
    $("feed").replaceChildren(el("p", "empty", "Chưa có bài viết nào."));
    return;
  }
  $("feed").replaceChildren(...posts.map(renderPost));
}

function renderPost(post) {
  const card = el("article", "card post");

  const meta = el("div", "meta");
  meta.append(
    el("strong", "", post.name),
    el("small", "", new Date(post.createdAt).toLocaleString("vi-VN"))
  );
  card.append(meta);

  if (post.text) card.append(el("p", "", post.text));

  if (post.image?.startsWith("data:image/jpeg;base64,")) {
    const img = el("img");
    img.src = post.image;
    img.alt = "Ảnh của " + post.name;
    card.append(img);
  }

  const row = el("div", "row");
  const likeBtn = el("button", "like");
  likeBtn.type = "button";
  likeBtn.dataset.id = post.id;
  likeBtn.onclick = () => toggleLike(post.id);
  paintLike(likeBtn);
  row.append(likeBtn);

  if (post.uid === auth.currentUser.uid) {
    const delBtn = el("button", "", "🗑️ Xoá");
    delBtn.type = "button";
    delBtn.onclick = () => deletePost(post.id);
    row.append(delBtn);
  }
  card.append(row);
  return card;
}

function paintLike(button) {
  const users = likes[button.dataset.id] || {};
  const liked = !!users[auth.currentUser.uid];
  button.classList.toggle("on", liked);
  button.textContent = (liked ? "❤️ " : "🤍 ") + Object.keys(users).length;
}

async function toggleLike(postId) {
  const uid = auth.currentUser.uid;
  const likeRef = ref(db, `social_likes/${postId}/${uid}`);
  try {
    if (likes[postId]?.[uid]) await remove(likeRef);
    else await set(likeRef, true);
  } catch (err) {
    alert("Không thả tim được: " + err.message);
  }
}

async function deletePost(postId) {
  if (!confirm("Xoá bài viết này?")) return;
  try {
    await update(ref(db), {
      [`social_posts/${postId}`]: null,
      [`social_likes/${postId}`]: null
    });
  } catch (err) {
    alert("Không xoá được: " + err.message);
  }
}

// ---------- Đăng bài ----------
$("imageInput").onchange = () => {
  const file = $("imageInput").files[0];
  URL.revokeObjectURL($("preview").src);
  $("preview").hidden = !file;
  if (file) $("preview").src = URL.createObjectURL(file);
};

// Thu nhỏ và nén ảnh thành chuỗi base64
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      let size = 1200;
      let data;
      do {
        const scale = Math.min(1, size / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        data = canvas.toDataURL("image/jpeg", 0.75);
        size = Math.round(size * 0.8);
      } while (data.length > MAX_IMAGE_CHARS);
      resolve(data);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Không đọc được ảnh này."));
    };
    img.src = url;
  });
}

$("postForm").onsubmit = async (e) => {
  e.preventDefault();
  const text = $("textInput").value.trim();
  const file = $("imageInput").files[0];
  if (!text && !file) {
    $("postMsg").textContent = "Hãy viết gì đó hoặc chọn một ảnh.";
    return;
  }
  $("postMsg").textContent = "";
  $("postBtn").disabled = true;
  try {
    const post = {
      uid: auth.currentUser.uid,
      name: displayName(),
      text,
      createdAt: serverTimestamp()
    };
    if (file) post.image = await compressImage(file);
    await set(push(ref(db, "social_posts")), post);
    $("postForm").reset();
    $("preview").hidden = true;
  } catch (err) {
    $("postMsg").textContent = "Không đăng được: " + err.message;
  } finally {
    $("postBtn").disabled = false;
  }
};

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getDatabase,
  ref,
  set,
  push,
  onValue,
  update
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDUmj54YGZR4Ki49M7aZpAp6Vi5-0Oekqw",
  authDomain: "chat-365-vutriduc.firebaseapp.com",
  databaseURL: "https://chat-365-vutriduc-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "chat-365-vutriduc",
  storageBucket: "chat-365-vutriduc.firebasestorage.app",
  messagingSenderId: "655482399408",
  appId: "1:655482399408:web:b7039da16cee2d45372975"
};

const IMGBB_API_KEY = "f87437c8b5f068bf22173c4ed5cbabb9";
const DEFAULT_AVATAR = "https://ui-avatars.com/api/?name=Cay+Tre&background=e7f3ff&color=1877f2";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const provider = new GoogleAuthProvider();

let currentUser = null;

// DOM elements
const navbar = document.getElementById("navbar");
const authScreen = document.getElementById("auth-screen");
const mainApp = document.getElementById("main-app");
const userInfoDiv = document.getElementById("user-info");

const loginForm = document.getElementById("login-form");
const btnForgotPassword = document.getElementById("btn-forgot-password");
const btnGoogleLogin = document.getElementById("btn-login");

const registerModal = document.getElementById("register-modal");
const registerForm = document.getElementById("register-form");
const btnOpenRegister = document.getElementById("btn-open-register");
const btnCloseRegister = document.getElementById("btn-close-register");

function avatarForUser(user) {
  if (user?.photoURL) return user.photoURL;
  const label = encodeURIComponent(user?.displayName || user?.email || "CT");
  return `https://ui-avatars.com/api/?name=${label}&background=e7f3ff&color=1877f2`;
}

function formatAuthError(err) {
  switch (err?.code) {
    case "auth/email-already-in-use":
      return "Email này đã được đăng ký.";
    case "auth/invalid-email":
      return "Địa chỉ email không hợp lệ.";
    case "auth/weak-password":
      return "Mật khẩu cần ít nhất 6 ký tự.";
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Email hoặc mật khẩu không đúng.";
    default:
      return err?.message || "Đã xảy ra lỗi xác thực.";
  }
}

// Modal đăng ký
btnOpenRegister.onclick = () => registerModal.classList.remove("hidden");
btnCloseRegister.onclick = () => registerModal.classList.add("hidden");
registerModal.onclick = (e) => {
  if (e.target === registerModal) registerModal.classList.add("hidden");
};

// Đăng nhập Email/Mật khẩu
loginForm.onsubmit = async (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const submitBtn = document.getElementById("btn-email-login");

  submitBtn.disabled = true;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    alert("Lỗi đăng nhập: " + formatAuthError(err));
  } finally {
    submitBtn.disabled = false;
  }
};

// Quên mật khẩu
btnForgotPassword.onclick = async () => {
  const email = document.getElementById("login-email").value.trim();
  if (!email) {
    return alert("Nhập email của bạn vào ô Email ở trên rồi bấm Quên mật khẩu.");
  }
  try {
    await sendPasswordResetEmail(auth, email);
    alert("Đã gửi email đặt lại mật khẩu. Kiểm tra hộp thư (cả mục Spam).");
  } catch (err) {
    alert("Không thể gửi email: " + formatAuthError(err));
  }
};

// Đăng ký tài khoản mới
registerForm.onsubmit = async (e) => {
  e.preventDefault();
  const name = document.getElementById("reg-name").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;
  const submitBtn = document.getElementById("btn-submit-register");

  submitBtn.disabled = true;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const defaultPhoto = avatarForUser({ displayName: name, email });
    await updateProfile(cred.user, { displayName: name, photoURL: defaultPhoto });

    await set(ref(db, `users/${cred.user.uid}`), {
      name,
      photo: defaultPhoto,
      email
    });

    registerForm.reset();
    registerModal.classList.add("hidden");
  } catch (err) {
    alert("Lỗi đăng ký: " + formatAuthError(err));
  } finally {
    submitBtn.disabled = false;
  }
};

// Đăng nhập Google
btnGoogleLogin.onclick = async () => {
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    alert("Lỗi đăng nhập Google: " + formatAuthError(err));
  }
};

// Theo dõi trạng thái đăng nhập
onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;
    const displayName = user.displayName || user.email?.split("@")[0] || "Người dùng";
    const photo = avatarForUser(user);

    await set(ref(db, `users/${user.uid}`), {
      name: displayName,
      photo,
      email: user.email || ""
    });

    userInfoDiv.innerHTML = `
      <img src="${photo}" alt="Avatar">
      <span>${displayName}</span>
      <button id="btn-logout" class="btn-secondary">Thoát</button>
    `;
    document.getElementById("btn-logout").onclick = () => signOut(auth);

    authScreen.classList.add("hidden");
    registerModal.classList.add("hidden");
    navbar.classList.remove("hidden");
    mainApp.classList.remove("hidden");

    loadUsers();
    loadPosts();
  } else {
    currentUser = null;
    navbar.classList.add("hidden");
    mainApp.classList.add("hidden");
    authScreen.classList.remove("hidden");
  }
});

// --- DANH SÁCH NGƯỜI DÙNG & KẾT BẠN ---
function loadUsers() {
  const usersRef = ref(db, "users");
  const friendsRef = ref(db, `friends/${currentUser.uid}`);

  onValue(friendsRef, (friendSnap) => {
    const myFriends = friendSnap.val() || {};

    onValue(usersRef, (userSnap) => {
      const usersList = document.getElementById("users-list");
      usersList.innerHTML = "";
      const users = userSnap.val() || {};

      Object.keys(users).forEach((uid) => {
        if (uid === currentUser.uid) return;
        const u = users[uid];
        const isFriend = !!myFriends[uid];

        const li = document.createElement("li");
        li.className = "user-item";
        li.innerHTML = `
          <div class="user-item-info">
            <img src="${u.photo || DEFAULT_AVATAR}" alt="Avatar">
            <span>${u.name || "Người dùng"}</span>
          </div>
          <button class="${isFriend ? "btn-secondary" : "btn-primary"}" onclick="toggleFriend('${uid}', ${isFriend})">
            ${isFriend ? "Bạn bè ✓" : "+ Kết bạn"}
          </button>
        `;
        usersList.appendChild(li);
      });
    });
  });
}

window.toggleFriend = async (targetUid, isFriend) => {
  if (!currentUser) return;
  const updates = {};
  updates[`friends/${currentUser.uid}/${targetUid}`] = isFriend ? null : true;
  updates[`friends/${targetUid}/${currentUser.uid}`] = isFriend ? null : true;

  try {
    await update(ref(db), updates);
  } catch (err) {
    alert("Lỗi cập nhật bạn bè: " + err.message);
  }
};

// --- UPLOAD ẢNH & ĐĂNG BÀI ---
const postImageInput = document.getElementById("post-image");
const fileNameSpan = document.getElementById("file-name");
const btnPost = document.getElementById("btn-post");

postImageInput.onchange = () => {
  fileNameSpan.textContent = postImageInput.files[0] ? postImageInput.files[0].name : "";
};

async function uploadImageToImgBB(file) {
  const formData = new FormData();
  formData.append("image", file);

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
    method: "POST",
    body: formData
  });

  const data = await res.json();
  if (!res.ok || !data.success || !data.data?.url) {
    throw new Error(data.error?.message || "Upload ảnh lên ImgBB thất bại");
  }
  return data.data.url;
}

btnPost.onclick = async () => {
  if (!currentUser) return alert("Bạn cần đăng nhập trước!");

  const content = document.getElementById("post-content").value.trim();
  const file = postImageInput.files[0];

  if (!content && !file) return alert("Hãy nhập nội dung hoặc chọn ảnh!");

  btnPost.disabled = true;
  btnPost.textContent = "Đang đăng...";

  try {
    let imageUrl = "";
    if (file) {
      imageUrl = await uploadImageToImgBB(file);
    }

    const displayName = currentUser.displayName || currentUser.email?.split("@")[0] || "Người dùng";
    const newPostRef = push(ref(db, "posts"));

    await set(newPostRef, {
      authorId: currentUser.uid,
      authorName: displayName,
      authorPhoto: avatarForUser(currentUser),
      content,
      imageUrl,
      timestamp: Date.now(),
      likes: {}
    });

    document.getElementById("post-content").value = "";
    postImageInput.value = "";
    fileNameSpan.textContent = "";
  } catch (err) {
    alert("Lỗi khi đăng bài: " + err.message);
  } finally {
    btnPost.disabled = false;
    btnPost.textContent = "Đăng bài";
  }
};

// --- BẢNG TIN & THẢ TIM ---
function loadPosts() {
  const postsRef = ref(db, "posts");

  onValue(postsRef, (snapshot) => {
    const feed = document.getElementById("posts-feed");
    feed.innerHTML = "";
    const data = snapshot.val();
    if (!data) return;

    const postIds = Object.keys(data).reverse();

    postIds.forEach((id) => {
      const post = data[id];
      const likesObj = post.likes || {};
      const likeCount = Object.keys(likesObj).length;
      const isLiked = !!(currentUser && likesObj[currentUser.uid]);
      const dateStr = new Date(post.timestamp || Date.now()).toLocaleString("vi-VN");

      const postEl = document.createElement("div");
      postEl.className = "card";
      postEl.innerHTML = `
        <div class="post-header">
          <img src="${post.authorPhoto || DEFAULT_AVATAR}" alt="Avatar">
          <div>
            <div class="post-author">${post.authorName || "Người dùng"}</div>
            <div class="post-time">${dateStr}</div>
          </div>
        </div>
        <div class="post-text">${post.content || ""}</div>
        ${post.imageUrl ? `<img src="${post.imageUrl}" class="post-img" alt="Ảnh bài viết">` : ""}
        <div class="post-footer">
          <button class="btn-secondary" onclick="toggleLike('${id}', ${isLiked})">
            ${isLiked ? "❤️" : "🤍"} Thích (${likeCount})
          </button>
        </div>
      `;
      feed.appendChild(postEl);
    });
  });
}

window.toggleLike = async (postId, isLiked) => {
  if (!currentUser) return;
  const likeRef = ref(db, `posts/${postId}/likes/${currentUser.uid}`);

  try {
    await set(likeRef, isLiked ? null : true);
  } catch (err) {
    alert("Lỗi thả tim: " + err.message);
  }
};

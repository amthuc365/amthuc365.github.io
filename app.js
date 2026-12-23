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
  remove,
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
const DEFAULT_AVATAR = "https://ui-avatars.com/api/?name=Cay+Tre&background=dcfce7&color=047857";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const provider = new GoogleAuthProvider();

let currentUser = null;
let usersCache = {};
let friendsCache = {};
let postsCache = {};
let openCommentsPosts = new Set();
let activeView = "feed"; // "feed" | "profile"
let viewedProfileUid = null;

// DOM elements
const navbar = document.getElementById("navbar");
const authScreen = document.getElementById("auth-screen");
const mainApp = document.getElementById("main-app");
const profileView = document.getElementById("profile-view");
const userInfoDiv = document.getElementById("user-info");

const navHome = document.getElementById("nav-home");
const tabFeed = document.getElementById("tab-feed");
const tabMyProfile = document.getElementById("tab-my-profile");

const loginForm = document.getElementById("login-form");
const btnForgotPassword = document.getElementById("btn-forgot-password");
const btnGoogleLogin = document.getElementById("btn-login");

const registerModal = document.getElementById("register-modal");
const registerForm = document.getElementById("register-form");
const btnOpenRegister = document.getElementById("btn-open-register");
const btnCloseRegister = document.getElementById("btn-close-register");

const editProfileModal = document.getElementById("edit-profile-modal");
const editProfileForm = document.getElementById("edit-profile-form");
const btnCloseEditProfile = document.getElementById("btn-close-edit-profile");
const editAvatarInput = document.getElementById("edit-avatar");
const editCoverInput = document.getElementById("edit-cover");

function escapeHtml(text = "") {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function avatarForUser(user) {
  if (user?.photoURL) return user.photoURL;
  const label = encodeURIComponent(user?.displayName || user?.email || "CT");
  return `https://ui-avatars.com/api/?name=${label}&background=dcfce7&color=047857`;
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

// Điều hướng
function switchView(view, uid = null) {
  activeView = view;
  if (view === "profile") {
    viewedProfileUid = uid || currentUser?.uid;
    mainApp.classList.add("hidden");
    profileView.classList.remove("hidden");
    tabFeed.classList.remove("active");
    tabMyProfile.classList.toggle("active", viewedProfileUid === currentUser?.uid);
    renderProfileView();
  } else {
    mainApp.classList.remove("hidden");
    profileView.classList.add("hidden");
    tabFeed.classList.add("active");
    tabMyProfile.classList.remove("active");
  }
}

navHome.onclick = () => switchView("feed");
tabFeed.onclick = () => switchView("feed");
tabMyProfile.onclick = () => switchView("profile", currentUser?.uid);

window.openProfile = (uid) => {
  if (!uid || !currentUser) return;
  switchView("profile", uid);
  window.scrollTo({ top: 0, behavior: "smooth" });
};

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
      cover: "",
      bio: "",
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
    viewedProfileUid = user.uid;

    const existingSnap = await new Promise((resolve) => {
      onValue(ref(db, `users/${user.uid}`), resolve, { onlyOnce: true });
    });
    const existing = existingSnap.val() || {};

    const displayName = existing.name || user.displayName || user.email?.split("@")[0] || "Người dùng";
    const photo = existing.photo || avatarForUser(user);

    await update(ref(db, `users/${user.uid}`), {
      name: displayName,
      photo,
      cover: existing.cover || "",
      bio: existing.bio || "",
      email: user.email || ""
    });

    renderNavbarUser(displayName, photo);

    authScreen.classList.add("hidden");
    registerModal.classList.add("hidden");
    navbar.classList.remove("hidden");
    switchView(activeView, activeView === "profile" ? viewedProfileUid : user.uid);

    subscribeRealtimeData();
  } else {
    currentUser = null;
    navbar.classList.add("hidden");
    mainApp.classList.add("hidden");
    profileView.classList.add("hidden");
    authScreen.classList.remove("hidden");
  }
});

function renderNavbarUser(displayName, photo) {
  userInfoDiv.innerHTML = `
    <button type="button" class="user-trigger" onclick="openProfile('${currentUser.uid}')">
      <img src="${escapeHtml(photo)}" alt="Avatar">
      <span class="user-name-label">${escapeHtml(displayName)}</span>
    </button>
    <button id="btn-logout" class="btn-secondary">Thoát</button>
  `;
  document.getElementById("btn-logout").onclick = () => signOut(auth);
}

function subscribeRealtimeData() {
  onValue(ref(db, "users"), (snap) => {
    usersCache = snap.val() || {};
    const me = usersCache[currentUser.uid];
    if (me) renderNavbarUser(me.name || "Người dùng", me.photo || DEFAULT_AVATAR);
    renderUsersSidebar();
    renderFeed();
    if (activeView === "profile") renderProfileView();
  });

  onValue(ref(db, `friends/${currentUser.uid}`), (snap) => {
    friendsCache = snap.val() || {};
    renderUsersSidebar();
    if (activeView === "profile") renderProfileView();
  });

  onValue(ref(db, "posts"), (snap) => {
    postsCache = snap.val() || {};
    renderFeed();
    if (activeView === "profile") renderProfileView();
  });
}

// --- DANH SÁCH NGƯỜI DÙNG & KẾT BẠN ---
function renderUsersSidebar() {
  const usersList = document.getElementById("users-list");
  if (!usersList || !currentUser) return;
  usersList.innerHTML = "";

  Object.keys(usersCache).forEach((uid) => {
    if (uid === currentUser.uid) return;
    const u = usersCache[uid];
    const isFriend = !!friendsCache[uid];

    const li = document.createElement("li");
    li.className = "user-item";
    li.innerHTML = `
      <div class="user-item-info" onclick="openProfile('${uid}')">
        <img src="${escapeHtml(u.photo || DEFAULT_AVATAR)}" alt="Avatar">
        <span>${escapeHtml(u.name || "Người dùng")}</span>
      </div>
      <button class="${isFriend ? "btn-secondary" : "btn-primary"}" onclick="toggleFriend('${uid}', ${isFriend})">
        ${isFriend ? "Bạn bè ✓" : "+ Kết bạn"}
      </button>
    `;
    usersList.appendChild(li);
  });
}

window.toggleFriend = async (targetUid, isFriend) => {
  if (!currentUser || targetUid === currentUser.uid) return;
  const updates = {};
  updates[`friends/${currentUser.uid}/${targetUid}`] = isFriend ? null : true;
  updates[`friends/${targetUid}/${currentUser.uid}`] = isFriend ? null : true;

  try {
    await update(ref(db), updates);
  } catch (err) {
    alert("Lỗi cập nhật bạn bè: " + err.message);
  }
};

// --- CHỈNH SỬA HỒ SƠ CÁ NHÂN ---
editAvatarInput.onchange = () => {
  document.getElementById("edit-avatar-name").textContent = editAvatarInput.files[0]?.name || "";
};
editCoverInput.onchange = () => {
  document.getElementById("edit-cover-name").textContent = editCoverInput.files[0]?.name || "";
};

window.openEditProfileModal = () => {
  const me = usersCache[currentUser.uid] || {};
  document.getElementById("edit-name").value = me.name || currentUser.displayName || "";
  document.getElementById("edit-bio").value = me.bio || "";
  editAvatarInput.value = "";
  editCoverInput.value = "";
  document.getElementById("edit-avatar-name").textContent = "";
  document.getElementById("edit-cover-name").textContent = "";
  editProfileModal.classList.remove("hidden");
};

btnCloseEditProfile.onclick = () => editProfileModal.classList.add("hidden");
editProfileModal.onclick = (e) => {
  if (e.target === editProfileModal) editProfileModal.classList.add("hidden");
};

editProfileForm.onsubmit = async (e) => {
  e.preventDefault();
  if (!currentUser) return;

  const submitBtn = document.getElementById("btn-save-profile");
  const name = document.getElementById("edit-name").value.trim();
  const bio = document.getElementById("edit-bio").value.trim();
  const avatarFile = editAvatarInput.files[0];
  const coverFile = editCoverInput.files[0];

  if (!name) return alert("Tên hiển thị không được để trống.");

  submitBtn.disabled = true;
  submitBtn.textContent = "Đang lưu...";

  try {
    const me = usersCache[currentUser.uid] || {};
    let photo = me.photo || avatarForUser(currentUser);
    let cover = me.cover || "";

    if (avatarFile) photo = await uploadImageToImgBB(avatarFile);
    if (coverFile) cover = await uploadImageToImgBB(coverFile);

    await updateProfile(currentUser, { displayName: name, photoURL: photo });
    await update(ref(db, `users/${currentUser.uid}`), { name, bio, photo, cover });

    editProfileModal.classList.add("hidden");
  } catch (err) {
    alert("Lỗi cập nhật hồ sơ: " + err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Lưu thay đổi";
  }
};

// --- RENDER TRANG CÁ NHÂN ---
function renderProfileView() {
  const uid = viewedProfileUid || currentUser?.uid;
  if (!uid) return;

  const profile = usersCache[uid] || {
    name: uid === currentUser?.uid ? (currentUser.displayName || "Người dùng") : "Người dùng",
    photo: DEFAULT_AVATAR,
    cover: "",
    bio: ""
  };

  const coverEl = document.getElementById("profile-cover");
  coverEl.style.backgroundImage = profile.cover ? `url("${profile.cover}")` : "";

  document.getElementById("profile-avatar").src = profile.photo || DEFAULT_AVATAR;
  document.getElementById("profile-name").textContent = profile.name || "Người dùng";
  document.getElementById("profile-bio").textContent =
    profile.bio || (uid === currentUser?.uid ? "Chưa có tiểu sử. Bấm Chỉnh sửa hồ sơ để thêm." : "Chưa có tiểu sử.");

  const userPostEntries = Object.entries(postsCache)
    .filter(([, post]) => post.authorId === uid)
    .sort((a, b) => (b[1].timestamp || 0) - (a[1].timestamp || 0));

  document.getElementById("profile-post-count").textContent = userPostEntries.length;

  const friendIds = uid === currentUser?.uid
    ? Object.keys(friendsCache).filter((id) => friendsCache[id])
    : [];

  document.getElementById("profile-friend-count").textContent = friendIds.length;
  document.getElementById("profile-friends-sidebar-count").textContent = friendIds.length;

  const friendsListEl = document.getElementById("profile-friends-list");
  friendsListEl.innerHTML = "";
  if (friendIds.length === 0) {
    friendsListEl.innerHTML = `<li class="empty-state">Chưa có bạn bè hiển thị.</li>`;
  } else {
    friendIds.forEach((fid) => {
      const f = usersCache[fid] || { name: "Người dùng", photo: DEFAULT_AVATAR };
      const li = document.createElement("li");
      li.className = "user-item";
      li.innerHTML = `
        <div class="user-item-info" onclick="openProfile('${fid}')">
          <img src="${escapeHtml(f.photo || DEFAULT_AVATAR)}" alt="Avatar">
          <span>${escapeHtml(f.name || "Người dùng")}</span>
        </div>
      `;
      friendsListEl.appendChild(li);
    });
  }

  const actionsEl = document.getElementById("profile-actions");
  if (uid === currentUser?.uid) {
    actionsEl.innerHTML = `<button type="button" class="btn-primary" onclick="openEditProfileModal()">✏️ Chỉnh sửa hồ sơ</button>`;
  } else {
    const isFriend = !!friendsCache[uid];
    actionsEl.innerHTML = `
      <button type="button" class="${isFriend ? "btn-secondary" : "btn-primary"}" onclick="toggleFriend('${uid}', ${isFriend})">
        ${isFriend ? "Bạn bè ✓" : "+ Kết bạn"}
      </button>
    `;
  }

  const profileFeed = document.getElementById("profile-posts-feed");
  profileFeed.innerHTML = "";
  if (userPostEntries.length === 0) {
    profileFeed.innerHTML = `<div class="card empty-state">Chưa có bài viết nào.</div>`;
  } else {
    userPostEntries.forEach(([id, post]) => {
      profileFeed.appendChild(createPostElement(id, post));
    });
  }
}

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
    if (file) imageUrl = await uploadImageToImgBB(file);

    const me = usersCache[currentUser.uid] || {};
    const displayName = me.name || currentUser.displayName || currentUser.email?.split("@")[0] || "Người dùng";
    const newPostRef = push(ref(db, "posts"));

    await set(newPostRef, {
      authorId: currentUser.uid,
      authorName: displayName,
      authorPhoto: me.photo || avatarForUser(currentUser),
      content,
      imageUrl,
      timestamp: Date.now(),
      likes: {},
      comments: {}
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

// --- BẢNG TIN, THẢ TIM & BÌNH LUẬN ---
function renderCommentsHtml(postId, commentsObj = {}) {
  const entries = Object.entries(commentsObj).sort(
    (a, b) => (a[1].timestamp || 0) - (b[1].timestamp || 0)
  );

  const itemsHtml = entries.map(([commentId, c]) => {
    const author = usersCache[c.authorId] || {};
    const name = author.name || c.authorName || "Người dùng";
    const photo = author.photo || c.authorPhoto || DEFAULT_AVATAR;
    const timeStr = new Date(c.timestamp || Date.now()).toLocaleString("vi-VN");
    const canDelete = currentUser && c.authorId === currentUser.uid;

    return `
      <div class="comment-item">
        <img src="${escapeHtml(photo)}" alt="Avatar" onclick="openProfile('${escapeHtml(c.authorId || "")}')">
        <div class="comment-bubble">
          <div class="comment-head">
            <span class="comment-author" onclick="openProfile('${escapeHtml(c.authorId || "")}')">${escapeHtml(name)}</span>
            <span class="comment-time">${escapeHtml(timeStr)}</span>
          </div>
          <div class="comment-text">${escapeHtml(c.text || "")}</div>
        </div>
        ${canDelete ? `<button type="button" class="comment-delete" title="Xóa bình luận" onclick="deleteComment('${postId}', '${commentId}')">✕</button>` : ""}
      </div>
    `;
  }).join("");

  return `
    <div class="comments-section">
      <div class="comment-list">${itemsHtml}</div>
      <form class="comment-form" onsubmit="submitComment(event, '${postId}')">
        <input type="text" class="comment-input" placeholder="Viết bình luận..." required maxlength="500">
        <button type="submit" class="comment-submit">Gửi</button>
      </form>
    </div>
  `;
}

function createPostElement(id, post) {
  const authorProfile = usersCache[post.authorId] || {};
  const authorName = authorProfile.name || post.authorName || "Người dùng";
  const authorPhoto = authorProfile.photo || post.authorPhoto || DEFAULT_AVATAR;

  const likesObj = post.likes || {};
  const likeCount = Object.keys(likesObj).length;
  const isLiked = !!(currentUser && likesObj[currentUser.uid]);

  const commentsObj = post.comments || {};
  const commentCount = Object.keys(commentsObj).length;
  const isCommentsOpen = openCommentsPosts.has(id) || commentCount > 0;

  const dateStr = new Date(post.timestamp || Date.now()).toLocaleString("vi-VN");

  const postEl = document.createElement("div");

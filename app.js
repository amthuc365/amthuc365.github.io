import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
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

// 1. Cấu hình Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDUmj54YGZR4Ki49M7aZpAp6Vi5-0Oekqw",
  authDomain: "chat-365-vutriduc.firebaseapp.com",
  databaseURL: "https://chat-365-vutriduc-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "chat-365-vutriduc",
  storageBucket: "chat-365-vutriduc.firebasestorage.app",
  messagingSenderId: "655482399408",
  appId: "1:655482399408:web:b7039da16cee2d45372975"
};

// 2. API Key ImgBB
const IMGBB_API_KEY = "f87437c8b5f068bf22173c4ed5cbabb9";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const provider = new GoogleAuthProvider();

let currentUser = null;

// --- XỬ LÝ ĐĂNG NHẬP / ĐĂNG XUẤT ---
const userInfoDiv = document.getElementById("user-info");
const mainApp = document.getElementById("main-app");

function bindLoginButton() {
  const btnLogin = document.getElementById("btn-login");
  if (!btnLogin) return;

  btnLogin.onclick = async () => {
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      alert("Lỗi đăng nhập: " + err.message);
    }
  };
}

bindLoginButton();

onAuthStateChanged(auth, (user) => {
  if (user) {
    currentUser = user;

    // Lưu thông tin user lên Firebase để người khác tìm & kết bạn
    set(ref(db, `users/${user.uid}`), {
      name: user.displayName || "Người dùng",
      photo: user.photoURL || "",
      email: user.email || ""
    });

    userInfoDiv.innerHTML = `
      <img src="${user.photoURL || ""}" alt="Avatar">
      <span>${user.displayName || "Người dùng"}</span>
      <button id="btn-logout" class="btn-secondary">Thoát</button>
    `;

    document.getElementById("btn-logout").onclick = async () => {
      try {
        await signOut(auth);
      } catch (err) {
        alert("Lỗi đăng xuất: " + err.message);
      }
    };

    mainApp.classList.remove("hidden");
    loadUsers();
    loadPosts();
  } else {
    currentUser = null;
    mainApp.classList.add("hidden");
    userInfoDiv.innerHTML = `<button id="btn-login" class="btn-primary">Đăng nhập bằng Google</button>`;
    bindLoginButton();
  }
});

// --- HIỂN THỊ DANH SÁCH NGƯỜI DÙNG & KẾT BẠN ---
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
            <img src="${u.photo || ""}" alt="Avatar">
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

// --- UPLOAD ẢNH & ĐĂNG BÀI VIẾT ---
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

    const newPostRef = push(ref(db, "posts"));
    await set(newPostRef, {
      authorId: currentUser.uid,
      authorName: currentUser.displayName || "Người dùng",
      authorPhoto: currentUser.photoURL || "",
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

// --- HIỂN THỊ BẢNG TIN & THẢ TIM ---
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
          <img src="${post.authorPhoto || ""}" alt="Avatar">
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

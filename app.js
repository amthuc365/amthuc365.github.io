import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getDatabase, ref, set, push, onValue, update } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

// 1. DÁN CẤU HÌNH FIREBASE CỦA BẠN VÀO ĐÂY
const firebaseConfig = { 
  apiKey : "AIzaSyDUmj54YGZR4Ki49M7aZpAp6Vi5-0Oekqw" , 
  authDomain : "chat-365-vutriduc.firebaseapp.com" , 
  URL cơ sở dữ liệu : "https://chat-365-vutriduc-default-rtdb.asia-southeast1.firebasedatabase.app" , 
  projectId : "chat-365-vutriduc" , 
  storageBucket : "chat-365-vutriduc.firebasestorage.app" , 
  messagingSenderId : "655482399408" , 
  appId : "1:655482399408:web:b7039da16cee2d45372975" 
};

// 2. DÁN API KEY CỦA IMGBB ĐỂ UPLOAD ẢNH MIỄN PHÍ (Lấy tại api.imgbb.com)
const IMGBB_API_KEY = "f87437c8b5f068bf22173c4ed5cbabb9";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const provider = new GoogleAuthProvider();

let currentUser = null;

// --- XỬ LÝ ĐĂNG NHẬP / ĐĂNG XUẤT ---
const btnLogin = document.getElementById("btn-login");
const userInfoDiv = document.getElementById("user-info");
const mainApp = document.getElementById("main-app");

btnLogin.onclick = () => signInWithPopup(auth, provider);

onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        // Lưu thông tin user lên Firebase để người khác tìm & kết bạn
        set(ref(db, `users/${user.uid}`), {
            name: user.displayName,
            photo: user.photoURL,
            email: user.email
        });

        userInfoDiv.innerHTML = `
            <img src="${user.photoURL}" alt="Avatar">
            <span>${user.displayName}</span>
            <button id="btn-logout" class="btn-secondary">Thoát</button>
        `;
        document.getElementById("btn-logout").onclick = () => signOut(auth);
        mainApp.classList.remove("hidden");

        loadUsers();
        loadPosts();
    } else {
        currentUser = null;
        mainApp.classList.add("hidden");
        userInfoDiv.innerHTML = `<button id="btn-login" class="btn-primary">Đăng nhập bằng Google</button>`;
        document.getElementById("btn-login").onclick = () => signInWithPopup(auth, provider);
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
                if (uid === currentUser.uid) return; // Bỏ qua bản thân
                const u = users[uid];
                const isFriend = myFriends[uid];

                const li = document.createElement("li");
                li.className = "user-item";
                li.innerHTML = `
                    <div class="user-item-info">
                        <img src="${u.photo}" alt="Avatar">
                        <span>${u.name}</span>
                    </div>
                    <button class="${isFriend ? 'btn-secondary' : 'btn-primary'}" onclick="toggleFriend('${uid}', ${!!isFriend})">
                        ${isFriend ? 'Bạn bè ✓' : '+ Kết bạn'}
                    </button>
                `;
                usersList.appendChild(li);
            });
        });
    });
}

window.toggleFriend = (targetUid, isFriend) => {
    const updates = {};
    updates[`friends/${currentUser.uid}/${targetUid}`] = isFriend ? null : true;
    updates[`friends/${targetUid}/${currentUser.uid}`] = isFriend ? null : true;
    update(ref(db), updates);
};

// --- UPLOAD ẢNH & ĐĂNG BÀI VIẾT ---
const postImageInput = document.getElementById("post-image");
const fileNameSpan = document.getElementById("file-name");
const btnPost = document.getElementById("btn-post");

postImageInput.onchange = () => {
    if (postImageInput.files[0]) {
        fileNameSpan.textContent = postImageInput.files[0].name;
    }
};

async function uploadImageToImgBB(file) {
    const formData = new FormData();
    formData.append("image", file);
    const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
        method: "POST",
        body: formData
    });
    const data = await res.json();
    return data.data.url;
}

btnPost.onclick = async () => {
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
            authorName: currentUser.displayName,
            authorPhoto: currentUser.photoURL,
            content: content,
            imageUrl: imageUrl,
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

        // Sắp xếp bài mới nhất lên đầu
        const postIds = Object.keys(data).reverse();

        postIds.forEach((id) => {
            const post = data[id];
            const likesObj = post.likes || {};
            const likeCount = Object.keys(likesObj).length;
            const isLiked = !!likesObj[currentUser.uid];
            const dateStr = new Date(post.timestamp).toLocaleString("vi-VN");

            const postEl = document.createElement("div");
            postEl.className = "card";
            postEl.innerHTML = `
                <div class="post-header">
                    <img src="${post.authorPhoto}" alt="Avatar">
                    <div>
                        <div class="post-author">${post.authorName}</div>
                        <div class="post-time">${dateStr}</div>
                    </div>
                </div>
                <div class="post-text">${post.content}</div>
                ${post.imageUrl ? `<img src="${post.imageUrl}" class="post-img">` : ""}
                <div class="post-footer">
                    <button class="btn-secondary" onclick="toggleLike('${id}', ${isLiked})">
                        ${isLiked ? '❤️' : '🤍'} Thích (${likeCount})
                    </button>
                </div>
            `;
            feed.appendChild(postEl);
        });
    });
}

window.toggleLike = (postId, isLiked) => {
    const likeRef = ref(db, `posts/${postId}/likes/${currentUser.uid}`);
    set(likeRef, isLiked ? null : true);
};

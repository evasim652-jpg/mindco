const SUPABASE_URL = "https://mfimrlbxscglzgvunida.supabase.co";
const SUPABASE_KEY = "sb_publishable_3cz2-UzKsN2L3FitNBuovg_AC7ojR7F";
const content = document.querySelector(".content");
const composer = document.querySelector(".composer");
const postsContainer = document.querySelector("#posts");
const userProfilePage = document.querySelector("#userProfilePage");
const publishBtn = document.querySelector("#publishBtn");
const postText = document.querySelector("#postText");
const postCount = document.querySelector("#postCount");

const authBox = document.createElement("div");
authBox.id = "authBox";
content.prepend(authBox);

const profileBox = document.createElement("div");
profileBox.id = "profileBox";
content.prepend(profileBox);

const script = document.createElement("script");
script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
script.onload = startApp;
document.head.appendChild(script);

function startApp() {
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  let currentUser = null;
  let openedUserProfile = null;
let currentFeed = "all";

const allFeedBtn = document.getElementById("allFeedBtn");
const followingFeedBtn = document.getElementById("followingFeedBtn");

if (allFeedBtn) {
  allFeedBtn.onclick = () => {
    currentFeed = "all";
    loadPosts();
  };
}

if (followingFeedBtn) {
  followingFeedBtn.onclick = () => {
    currentFeed = "following";
    loadPosts();
  };
}
  const el = (id) => document.getElementById(id);

  function message(text) {
    let box = el("appMessage");
    if (!box) {
      box = document.createElement("p");
      box.id = "appMessage";
      content.prepend(box);
    }
    box.textContent = text;
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function avatar(url, size = 64) {
    return url
      ? `<img src="${escapeHTML(url)}" width="${size}" height="${size}" style="border-radius:50%;object-fit:cover">`
      : `<div style="width:${size}px;height:${size}px;border-radius:50%;background:#444;display:inline-flex;align-items:center;justify-content:center;color:white">M</div>`;
  }

  async function loadMyProfile() {
    if (!currentUser) return;

    const { data } = await db
      .from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (data) {
      profileBox.innerHTML = `
        <div style="padding:12px">
          ${avatar(data.avatar_url)}
          <h3>${escapeHTML(data.full_name || data.username || "Мой профиль")}</h3>
          <p>@${escapeHTML(data.username || "")}</p>
          <p>${escapeHTML(data.bio || "")}</p>
          <button id="editProfileBtn">Редактировать профиль</button>
          <button id="logoutBtn">Выйти</button>
        </div>
      `;

      el("editProfileBtn").onclick = showProfileEditor;
      el("logoutBtn").onclick = async () => {
        await db.auth.signOut();
      };
    }
  }

  function showProfileEditor() {
    profileBox.innerHTML = `
      <h3>Редактировать профиль</h3>
      <input id="editUsername" placeholder="Имя пользователя">
      <input id="editFullName" placeholder="Имя и фамилия">
      <textarea id="editBio" placeholder="О себе"></textarea>
      <input id="editAvatar" type="file" accept="image/*">
      <button id="saveProfileBtn">Сохранить</button>
      <button id="cancelProfileBtn">Отмена</button>
    `;

    db.from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        el("editUsername").value = data.username || "";
        el("editFullName").value = data.full_name || "";
        el("editBio").value = data.bio || "";
      });

    el("cancelProfileBtn").onclick = loadMyProfile;

    el("saveProfileBtn").onclick = async () => {
      const username = el("editUsername").value.trim();
      const fullName = el("editFullName").value.trim();
      const bio = el("editBio").value.trim();
      const file = el("editAvatar").files[0];

      let avatarUrl;

      if (file) {
        const path = `${currentUser.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

        const { error: uploadError } = await db.storage
          .from("avatars")
          .upload(path, file, { upsert: true });

        if (uploadError) return message(uploadError.message);

        const { data } = db.storage.from("avatars").getPublicUrl(path);
        avatarUrl = data.publicUrl;
      }

      const update = {
        username,
        full_name: fullName,
        bio
      };

      if (avatarUrl) update.avatar_url = avatarUrl;

      const { error } = await db
        .from("profiles")
        .update(update)
        .eq("id", currentUser.id);

      if (error) return message(error.message);

      message("Профиль сохранён!");
      await loadMyProfile();
    };
  }

  function updateAuthUI() {
    if (currentUser) {
      authBox.innerHTML = "";
      if (composer) composer.style.display = "";
      loadMyProfile();
    } else {
      profileBox.innerHTML = "";
      if (composer) composer.style.display = "none";

      authBox.innerHTML = `
        <h3>Добро пожаловать в MIND & CO</h3>
        <input id="authName" placeholder="Имя пользователя">
        <input id="authEmail" type="email" placeholder="Email">
        <input id="authPassword" type="password" placeholder="Пароль">
        <button id="registerBtn">Регистрация</button>
        <button id="loginBtn">Войти</button>
      `;

      el("registerBtn").onclick = async () => {
        const username = el("authName").value.trim();
        const email = el("authEmail").value.trim();
        const password = el("authPassword").value;

        if (!username || !email || password.length < 6) {
          return message("Заполни поля. Пароль — минимум 6 символов.");
        }

        const { error } = await db.auth.signUp({
          email,
          password,
          options: {
            data: {
              username,
              full_name: username
            }
          }
        });

        if (error) return message(error.message);
        message("Регистрация выполнена. Проверь почту, если потребуется подтверждение.");
      };

      el("loginBtn").onclick = async () => {
        const email = el("authEmail").value.trim();
        const password = el("authPassword").value;

        const { error } = await db.auth.signInWithPassword({
          email,
          password
        });

        if (error) return message(error.message);
      };
    }
  }

  async function openUserProfile(userId) {
    openedUserProfile = userId;

    const { data: profile, error } = await db
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error || !profile) return message("Профиль не найден.");

    const { count: followers } = await db
      .from("follows")
      .select("*", { count: "exact", head: true })
      .eq("following_id", userId);

    const { count: following } = await db
      .from("follows")
      .select("*", { count: "exact", head: true })
      .eq("follower_id", userId);

    const { data: followerRows } = await db
      .from("follows")
      .select("follower_id")
      .eq("following_id", userId);

    const { data: followingRows } = await db
      .from("follows")
      .select("following_id")
      .eq("follower_id", userId);

    const followerIds = (followerRows || []).map(row => row.follower_id);
    const followingIds = (followingRows || []).map(row => row.following_id);

    let followerProfiles = [];
    let followingProfiles = [];

    if (followerIds.length) {
      const { data } = await db
        .from("profiles")
        .select("id,username,full_name,avatar_url")
        .in("id", followerIds);
      followerProfiles = data || [];
    }

    if (followingIds.length) {
      const { data } = await db
        .from("profiles")
        .select("id,username,full_name,avatar_url")
        .in("id", followingIds);
      followingProfiles = data || [];
    }

    let followButton = "";

    if (currentUser && currentUser.id !== userId) {
      const { data: existing } = await db
        .from("follows")
        .select("id")
        .eq("follower_id", currentUser.id)
        .eq("following_id", userId)
        .maybeSingle();

      followButton = existing
        ? `<button id="followToggleBtn">Отписаться</button>`
        : `<button id="followToggleBtn">Подписаться</button>`;
    }

    const renderPeople = (people) => {
      if (!people.length) return "<p>Пока никого нет.</p>";

      return people.map(person => `
        <div style="display:flex;align-items:center;gap:10px;margin:8px 0">
          ${avatar(person.avatar_url, 36)}
          <a href="#" data-user-profile="${escapeHTML(person.id)}">
            ${escapeHTML(person.full_name || person.username || "Пользователь")}
          </a>
        </div>
      `).join("");
    };

    const { data: posts } = await db
      .from("posts")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    userProfilePage.style.display = "block";
    postsContainer.style.display = "none";
    if (composer) composer.style.display = "none";
    profileBox.style.display = "none";
    authBox.style.display = "none";

    userProfilePage.innerHTML = `
      <button id="backToFeedBtn">← Назад</button>
      <div style="padding:14px">
        ${avatar(profile.avatar_url, 90)}
        <h2>${escapeHTML(profile.full_name || profile.username || "Пользователь")}</h2>
        <p>@${escapeHTML(profile.username || "")}</p>
        <p>${escapeHTML(profile.bio || "")}</p>

        ${followButton}

        <div style="display:flex;gap:22px;margin:18px 0">
          <div><strong>${followers || 0}</strong><br>Подписчики</div>
          <div><strong>${following || 0}</strong><br>Подписки</div>
        </div>

        <h3>Подписчики</h3>
        ${renderPeople(followerProfiles)}

        <h3>Подписки</h3>
        ${renderPeople(followingProfiles)}

        <h3>Публикации</h3>
        ${(posts || []).map(post => `
          <div style="padding:12px;margin:10px 0;border:1px solid #777;border-radius:10px">
            <p>${escapeHTML(post.content)}</p>
            <small>${new Date(post.created_at).toLocaleString("ru-RU")}</small>
          </div>
        `).join("")}
      </div>
    `;

    el("backToFeedBtn").onclick = closeUserProfile;

    const toggle = el("followToggleBtn");

    if (toggle) {
      toggle.onclick = async () => {
        toggle.disabled = true;

        const { data: existing } = await db
          .from("follows")
          .select("id")
          .eq("follower_id", currentUser.id)
          .eq("following_id", userId)
          .maybeSingle();

        let result;

        if (existing) {
          result = await db
            .from("follows")
            .delete()
            .eq("follower_id", currentUser.id)
            .eq("following_id", userId);
        } else {
          result = await db
            .from("follows")
            .insert({
              follower_id: currentUser.id,
              following_id: userId
            });
        }

        if (result.error) {
          message(result.error.message);
          toggle.disabled = false;
          return;
        }

        await openUserProfile(userId);
      };
    }
  }

  function closeUserProfile() {
    openedUserProfile = null;
    userProfilePage.style.display = "none";
    postsContainer.style.display = "";
    profileBox.style.display = "";
    authBox.style.display = "";
    if (composer && currentUser) composer.style.display = "";
    loadPosts();
  }

  async function loadPosts() {
    if (openedUserProfile) return;

    const { data: posts, error } = await db
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) return message(error.message);

    const userIds = [...new Set((posts || []).map(post => post.user_id))];

    let profiles = [];
    let likes = [];
    let comments = [];

    if (userIds.length) {
      const { data } = await db
        .from("profiles")
        .select("*")
        .in("id", userIds);
      profiles = data || [];
    }

    const postIds = (posts || []).map(post => post.id);

    if (postIds.length) {
      const { data: likeData } = await db
        .from("likes")
        .select("*")
        .in("post_id", postIds);
      likes = likeData || [];

      const { data: commentData } = await db
        .from("comments")
        .select("*")
        .in("post_id", postIds)
        .order("created_at", { ascending: true });
      comments = commentData || [];
    }

    const profileMap = Object.fromEntries(profiles.map(p => [p.id, p]));

    postsContainer.innerHTML = (posts || []).map(post => {
      const author = profileMap[post.user_id] || {};
      const postLikes = likes.filter(like => like.post_id === post.id);
      const postComments = comments.filter(comment => comment.post_id === post.id);

      const liked = currentUser && postLikes.some(like => like.user_id === currentUser.id);

      return `
        <div class="post" style="padding:14px;margin:12px 0;border:1px solid #777;border-radius:12px">
          <p>
            <a href="#" data-user-profile="${escapeHTML(post.user_id)}">
              ${escapeHTML(author.full_name || author.username || "Пользователь")}
            </a>
          </p>

          <p>${escapeHTML(post.content)}</p>
          <small>${new Date(post.created_at).toLocaleString("ru-RU")}</small>

          <div style="margin-top:10px">
            <button data-like="${escapeHTML(post.id)}">${liked ? "♥" : "♡"} ${postLikes.length}</button>
          </div>

          <div style="margin-top:12px">
            ${postComments.map(comment => `
              <p>
                ${escapeHTML(profileMap[comment.user_id]?.username || "Пользователь")}:
                ${escapeHTML(comment.content)}
              </p>
            `).join("")}
          </div>

          ${currentUser ? `
            <input id="comment-${escapeHTML(post.id)}" placeholder="Написать комментарий">
            <button data-comment="${escapeHTML(post.id)}">Отправить</button>
          ` : ""}
        </div>
      `;
    }).join("");

    if (postCount) postCount.textContent = (posts || []).length;
  }

  postsContainer.addEventListener("click", async (event) => {
    const profileLink = event.target.closest("[data-user-profile]");

    if (profileLink) {
      event.preventDefault();
      openUserProfile(profileLink.dataset.userProfile);
      return;
    }

    const likeButton = event.target.closest("[data-like]");

    if (likeButton) {
      if (!currentUser) return message("Войди, чтобы поставить лайк.");

      const postId = likeButton.dataset.like;

      const { data: existing } = await db
        .from("likes")
        .select("id")
        .eq("post_id", postId)
        .eq("user_id", currentUser.id)
        .maybeSingle();

      if (existing) {
        await db.from("likes").delete().eq("id", existing.id);
      } else {
        const { error } = await db.from("likes").insert({
          post_id: postId,
          user_id: currentUser.id
        });

        if (error) return message(error.message);
      }

      loadPosts();
      return;
    }

    const commentButton = event.target.closest("[data-comment]");

    if (commentButton) {
      if (!currentUser) return message("Войди, чтобы комментировать.");

      const postId = commentButton.dataset.comment;
      const input = el(`comment-${postId}`);
      const commentText = input.value.trim();

      if (!commentText) return;

      const { error } = await db.from("comments").insert({
        post_id: postId,
        user_id: currentUser.id,
        content: commentText
      });

      if (error) return message(error.message);

      loadPosts();
    }
  });

  if (publishBtn) {
    publishBtn.onclick = async () => {
      if (!currentUser) return message("Сначала войди в аккаунт.");

      const text = postText.value.trim();
      if (!text) return;

      const { error } = await db.from("posts").insert({
        user_id: currentUser.id,
        content: text
      });

      if (error) return message(error.message);

      postText.value = "";
      loadPosts();
    };
  }

  db.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    openedUserProfile = null;

    userProfilePage.style.display = "none";
    postsContainer.style.display = "";
    profileBox.style.display = "";
    authBox.style.display = "";

    updateAuthUI();
    await loadPosts();
  });

  db.auth.getSession().then(async ({ data }) => {
    currentUser = data.session?.user || null;
    updateAuthUI();
    await loadPosts();
  });
}

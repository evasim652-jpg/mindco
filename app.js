const SUPABASE_URL = "https://mfimrlbxscglzgvunida.supabase.co";
const SUPABASE_KEY = "sb_publishable_3cz2-UzKsN2L3FitNBuovg_AC7ojR7F";

const content = document.querySelector(".content");
const composer = document.querySelector(".composer");
const postsContainer = document.querySelector("#posts");
const userProfilePage = document.querySelector("#userProfilePage");
const publishBtn = document.querySelector("#publishBtn");
const postText = document.querySelector("#postText");
const postCount = document.querySelector("#postCount");

const authBox = document.createElement("section");
authBox.className = "card";
authBox.style.cssText = "padding:18px;margin-bottom:18px";
authBox.innerHTML = `
  <h2>MIND & CO — аккаунт</h2>
  <p id="authStatus">Войди или создай аккаунт</p>
  <input id="authName" placeholder="Имя пользователя">
  <input id="authEmail" type="email" placeholder="Электронная почта">
  <input id="authPassword" type="password" placeholder="Пароль (минимум 6 символов)">
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
    <button class="primary" id="registerBtn">Регистрация</button>
    <button class="primary" id="loginBtn">Войти</button>
    <button class="primary" id="logoutBtn" hidden>Выйти</button>
  </div>
  <p id="authMessage"></p>
`;
content.prepend(authBox);

const profileBox = document.createElement("section");
profileBox.className = "card";
profileBox.style.cssText = "padding:18px;margin-bottom:18px;display:none";

profileBox.innerHTML = `
  <h2>Мой профиль</h2>
  <div style="text-align:center;margin-bottom:15px">
    <img id="myAvatar" src="" alt="Аватар"
      style="width:100px;height:100px;border-radius:50%;object-fit:cover;background:#e5eaf1">
  </div>
  <label>Фотография профиля</label>
  <input id="avatarFile" type="file" accept="image/*">
  <label>Имя пользователя</label>
  <input id="profileUsername" placeholder="Имя пользователя">
  <label>Имя и фамилия</label>
  <input id="profileFullName" placeholder="Имя и фамилия">
  <label>О себе</label>
  <textarea id="profileBio" placeholder="Расскажи о себе..." rows="3"></textarea>
  <button class="primary" id="saveProfile" style="margin-top:12px">
    Сохранить профиль
  </button>
  <p id="profileMessage"></p>
`;

content.insertBefore(profileBox, composer);

const script = document.createElement("script");
script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
script.onload = startApp;
script.onerror = () => {
  document.querySelector("#authMessage").textContent =
    "Не удалось загрузить Supabase.";
};
document.head.appendChild(script);

function startApp() {
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  let currentUser = null;
  let openedUserProfile = false;

  const el = id => document.getElementById(id);

  function message(text) {
    el("authMessage").textContent = text;
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  async function loadMyProfile() {
    if (!currentUser) return;

    profileBox.style.display = "";

    const { data, error } = await db
      .from("profiles")
      .select("username,full_name,bio,avatar_url")
      .eq("id", currentUser.id)
      .single();

    if (error) {
      el("profileMessage").textContent = error.message;
      return;
    }

    el("profileUsername").value = data.username || "";
    el("profileFullName").value = data.full_name || "";
    el("profileBio").value = data.bio || "";

    el("myAvatar").src = data.avatar_url ||
      "https://placehold.co/100x100?text=Avatar";
  }

  el("avatarFile").onchange = () => {
    const file = el("avatarFile").files[0];
    if (file) {
      el("myAvatar").src = URL.createObjectURL(file);
    }
  };

  el("saveProfile").onclick = async () => {
    if (!currentUser) return;

    const username = el("profileUsername").value.trim();
    const fullName = el("profileFullName").value.trim();
    const bio = el("profileBio").value.trim();
    const file = el("avatarFile").files[0];

    if (!username) {
      el("profileMessage").textContent = "Укажи имя пользователя.";
      return;
    }

    const saveButton = el("saveProfile");
    saveButton.disabled = true;
    saveButton.textContent = "Сохраняем...";

    try {
      let avatarUrl = el("myAvatar").src;

      if (file) {
        if (!file.type.startsWith("image/")) {
          throw new Error("Выбери файл изображения.");
        }

        if (file.size > 5 * 1024 * 1024) {
          throw new Error("Размер фотографии не должен превышать 5 МБ.");
        }

        const extension = file.name.split(".").pop()
          .replace(/[^a-zA-Z0-9]/g, "") || "jpg";

        const filePath = currentUser.id + "/" + Date.now() + "." + extension;

        const { error: uploadError } = await db.storage
          .from("avatars")
          .upload(filePath, file, {
            contentType: file.type
          });

        if (uploadError) throw uploadError;

        const { data: publicData } = db.storage
          .from("avatars")
          .getPublicUrl(filePath);

        avatarUrl = publicData.publicUrl;
      }

      const { error } = await db
        .from("profiles")
        .update({
          username,
          full_name: fullName,
          bio,
          avatar_url: avatarUrl
        })
        .eq("id", currentUser.id);

      if (error) throw error;

      el("profileMessage").textContent = "Профиль успешно сохранён!";
      el("avatarFile").value = "";

      await loadMyProfile();
      await loadPosts();

    } catch (error) {
      el("profileMessage").textContent = "Ошибка: " + error.message;
    }

    saveButton.disabled = false;
    saveButton.textContent = "Сохранить профиль";
  };

  function updateAuthUI() {
    el("authStatus").textContent = currentUser
      ? "Ты вошёл: " + currentUser.email
      : "Войди или создай аккаунт";

    el("authName").hidden = !!currentUser;
    el("authEmail").hidden = !!currentUser;
    el("authPassword").hidden = !!currentUser;
    el("registerBtn").hidden = !!currentUser;
    el("loginBtn").hidden = !!currentUser;
    el("logoutBtn").hidden = !currentUser;

    if (!openedUserProfile) {
      composer.style.display = currentUser ? "" : "none";
      profileBox.style.display = currentUser ? "" : "none";
    }

    if (currentUser) {
      loadMyProfile();
    }
  }

  el("registerBtn").onclick = async () => {
    const username = el("authName").value.trim();
    const email = el("authEmail").value.trim();
    const password = el("authPassword").value;

    if (!username || !email || password.length < 6) {
      return message("Заполни поля. Пароль — минимум 6 символов.");
    }

    const { data, error } = await db.auth.signUp({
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

    message(data.session
      ? "Аккаунт создан! Добро пожаловать!"
      : "Проверь почту и подтверди регистрацию."
    );
  };

  el("loginBtn").onclick = async () => {
    const { error } = await db.auth.signInWithPassword({
      email: el("authEmail").value.trim(),
      password: el("authPassword").value
    });

    if (error) return message(error.message);
    message("Ты вошёл в MIND & CO!");
  };

  el("logoutBtn").onclick = async () => {
    const { error } = await db.auth.signOut();
    if (error) message(error.message);
  };

  async function openUserProfile(userId) {
    openedUserProfile = true;

    userProfilePage.style.display = "block";
    postsContainer.style.display = "none";
    composer.style.display = "none";
    profileBox.style.display = "none";

    userProfilePage.innerHTML = `
      <section class="card" style="padding:20px">
        <p>Загружаем профиль...</p>
      </section>
    `;

    const { data: profile, error } = await db
      .from("profiles")
      .select("id,username,full_name,bio,avatar_url")
      .eq("id", userId)
      .single();

    if (error) {
      userProfilePage.innerHTML = `
        <section class="card" style="padding:20px">
          <button id="backToFeed">← Назад в ленту</button>
          <p>Не удалось загрузить профиль: ${escapeHTML(error.message)}</p>
        </section>
      `;
      el("backToFeed").onclick = closeUserProfile;
      return;
    }

    const avatar = profile.avatar_url ||
      "https://placehold.co/120x120?text=Avatar";

    const { data: userPosts, error: postsError } = await db
      .from("posts")
      .select("id,content,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (postsError) {
      userProfilePage.innerHTML = `
        <section class="card" style="padding:20px">
          <button id="backToFeed">← Назад в ленту</button>
          <p>Ошибка загрузки публикаций: ${escapeHTML(postsError.message)}</p>
        </section>
      `;
      el("backToFeed").onclick = closeUserProfile;
      return;
    }

    userProfilePage.innerHTML = `
      <section class="card" style="padding:20px;margin-bottom:18px">
        <button id="backToFeed">← Назад в ленту</button>

        <div style="text-align:center;margin-top:18px">
          <img src="${escapeHTML(avatar)}"
            alt="Аватар"
            style="width:120px;height:120px;border-radius:50%;object-fit:cover">

          <h2>${escapeHTML(profile.full_name || profile.username || "Пользователь")}</h2>
          <p>@${escapeHTML(profile.username || "")}</p>
          <p>${escapeHTML(profile.bio || "Пока ничего не рассказал о себе.")}</p>
        </div>
      </section>

      <h3>Публикации пользователя</h3>

      ${
        userPosts.length
          ? userPosts.map(post => `
            <article class="card" style="padding:16px;margin-bottom:12px">
              <p>${escapeHTML(post.content)}</p>
              <small>${escapeHTML(new Date(post.created_at).toLocaleString("ru-RU"))}</small>
            </article>
          `).join("")
          : "<p>Пока нет публикаций.</p>"
      }
    `;

    el("backToFeed").onclick = closeUserProfile;
  }

  function closeUserProfile() {
    openedUserProfile = false;
    userProfilePage.style.display = "none";
    postsContainer.style.display = "";
    updateAuthUI();
    loadPosts();
  }

  async function loadPosts() {
    const { data: posts, error } = await db
      .from("posts")
      .select("id,user_id,content,created_at")
      .order("created_at", { ascending: false });

    if (error) {
      postsContainer.textContent = "Ошибка загрузки: " + error.message;
      return;
    }

    if (!posts || posts.length === 0) {
      postsContainer.innerHTML = "<p>Пока публикаций нет. Будь первым!</p>";
      postCount.textContent = "0";
      return;
    }

    const postIds = posts.map(post => post.id);
    const userIds = [...new Set(posts.map(post => post.user_id))];

    const [likeResult, commentResult] = await Promise.all([
      db.from("likes")
        .select("post_id,user_id")
        .in("post_id", postIds),

      db.from("comments")
        .select("id,post_id,user_id,content,created_at")
        .in("post_id", postIds)
        .order("created_at", { ascending: true })
    ]);

    if (likeResult.error) {
      postsContainer.textContent = "Ошибка лайков: " + likeResult.error.message;
      return;
    }

    if (commentResult.error) {
      postsContainer.textContent = "Ошибка комментариев: " + commentResult.error.message;
      return;
    }

    const comments = commentResult.data || [];
    comments.forEach(comment => userIds.push(comment.user_id));

    const allUserIds = [...new Set(userIds)];

    const { data: profiles, error: profileError } = await db
      .from("profiles")
      .select("id,username")
      .in("id", allUserIds);

    if (profileError) {
      postsContainer.textContent = "Ошибка профилей: " + profileError.message;
      return;
    }

    const names = {};
    (profiles || []).forEach(profile => {
      names[profile.id] = profile.username;
    });

    const likes = likeResult.data || [];
    postCount.textContent = posts.length;

    postsContainer.innerHTML = posts.map(post => {
      const name = names[post.user_id] || "Пользователь";
      const date = new Date(post.created_at).toLocaleString("ru-RU");

      const postLikes = likes.filter(like => like.post_id === post.id);

      const liked = currentUser &&
        postLikes.some(like => like.user_id === currentUser.id);

      const postComments = comments.filter(
        comment => comment.post_id === post.id
      );

      const commentsHTML = postComments.map(comment => {
        const commentName = names[comment.user_id] || "Пользователь";
        const commentDate = new Date(comment.created_at)
          .toLocaleString("ru-RU");

        return `
          <div style="padding:10px;margin-top:8px;background:#f2f6fc;border-radius:10px">
            <strong>${escapeHTML(commentName)}</strong>
            <small style="display:block;color:#777">
              ${escapeHTML(commentDate)}
            </small>
            <div style="margin-top:5px">
              ${escapeHTML(comment.content)}
            </div>
            ${
              currentUser && currentUser.id === comment.user_id
                ? `<button data-delete-comment="${escapeHTML(comment.id)}"
                    style="margin-top:6px">Удалить</button>`
                : ""
            }
          </div>
        `;
      }).join("");

      return `
        <article class="card post" data-post-id="${escapeHTML(post.id)}">
          <div class="post-head">
            <div class="avatar">
              ${escapeHTML(name.slice(0, 2).toUpperCase())}
            </div>
            <div>
              <strong>
                <a href="#" data-user-profile="${escapeHTML(post.user_id)}"
                  style="color:inherit;text-decoration:none">
                  ${escapeHTML(name)}
                </a>
              </strong>
              <small>${escapeHTML(date)}</small>
            </div>
          </div>

          <div class="post-body">${escapeHTML(post.content)}</div>

          <div style="padding:12px 0">
            <button class="primary"
              data-like-post="${escapeHTML(post.id)}"
              style="background:${liked ? "#dceaff" : "#f0f4fa"};color:#1765c1">
              ${liked ? "♥" : "♡"} ${postLikes.length} Лайк
            </button>
          </div>

          <div style="border-top:1px solid #e5eaf1;padding-top:12px">
            <strong>Комментарии (${postComments.length})</strong>
            <div>${commentsHTML}</div>

            <textarea class="comment-input"
              placeholder="Напиши комментарий..."
              rows="2"
              style="width:100%;margin-top:12px;padding:10px;border-radius:10px;box-sizing:border-box"></textarea>

            <button class="primary"
              data-add-comment="${escapeHTML(post.id)}"
              style="margin-top:8px">
              Отправить комментарий
            </button>
          </div>
        </article>
      `;
    }).join("");
  }

  postsContainer.addEventListener("click", async event => {
    const profileLink = event.target.closest("[data-user-profile]");

    if (profileLink) {
      event.preventDefault();
      const userId = profileLink.dataset.userProfile;
      await openUserProfile(userId);
      return;
    }

    const likeButton = event.target.closest("[data-like-post]");
    const addButton = event.target.closest("[data-add-comment]");
    const deleteButton = event.target.closest("[data-delete-comment]");

    if (likeButton) {
      if (!currentUser) return message("Войди, чтобы ставить лайки.");

      const postId = likeButton.dataset.likePost;
      likeButton.disabled = true;

      const { data: existing, error: findError } = await db
        .from("likes")
        .select("id")
        .eq("post_id", postId)
        .eq("user_id", currentUser.id)
        .maybeSingle();

      if (findError) {
        likeButton.disabled = false;
        return message(findError.message);
      }

      let error;

      if (existing) {
        ({ error } = await db.from("likes")
          .delete()
          .eq("post_id", postId)
          .eq("user_id", currentUser.id));
      } else {
        ({ error } = await db.from("likes")
          .insert({
            post_id: postId,
            user_id: currentUser.id
          }));
      }

      if (error) {
        likeButton.disabled = false;
        return message(error.message);
      }

      await loadPosts();
      return;
    }

    if (addButton) {
      if (!currentUser) {
        return message("Войди, чтобы писать комментарии.");
      }

      const postId = addButton.dataset.addComment;
      const article = addButton.closest("article");
      const input = article.querySelector(".comment-input");
      const text = input.value.trim();

      if (!text) return message("Напиши текст комментария.");

      addButton.disabled = true;

      const { error } = await db.from("comments").insert({
        post_id: postId,
        user_id: currentUser.id,
        content: text
      });

      addButton.disabled = false;

      if (error) return message("Ошибка комментария: " + error.message);

      message("Комментарий добавлен!");
      await loadPosts();
      return;
    }

    if (deleteButton) {
      if (!currentUser) return;

      const commentId = deleteButton.dataset.deleteComment;
      deleteButton.disabled = true;

      const { error } = await db.from("comments")
        .delete()
        .eq("id", commentId)
        .eq("user_id", currentUser.id);

      if (error) {
        deleteButton.disabled = false;
        return message("Ошибка удаления: " + error.message);
      }

      message("Комментарий удалён.");
      await loadPosts();
    }
  });

  publishBtn.onclick = async () => {
    if (!currentUser) return message("Сначала войди в аккаунт.");

    const text = postText.value.trim();
    if (!text) return message("Напиши что-нибудь перед публикацией.");

    publishBtn.disabled = true;
    publishBtn.textContent = "Публикуем...";

    const { error } = await db.from("posts").insert({
      user_id: currentUser.id,
      content: text
    });

    publishBtn.disabled = false;
    publishBtn.textContent = "Опубликовать";

    if (error) return message("Ошибка публикации: " + error.message);

    postText.value = "";
    message("Публикация добавлена!");
    await loadPosts();
  };

  db.auth.onAuthStateChange((event, session) => {
    currentUser = session?.user || null;
    updateAuthUI();
    loadPosts();
  });

  db.auth.getSession().then(({ data, error }) => {
    if (error) return message(error.message);

    currentUser = data.session?.user || null;
    updateAuthUI();
    loadPosts();
  });
}

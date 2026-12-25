const SUPABASE_URL = "https://mfimrlbxscglzgvunida.supabase.co";
const SUPABASE_KEY = "sb_publishable_3cz2-UzKsN2L3FitNBuovg_AC7ojR7F";
const content = document.querySelector(".content");
const composer = document.querySelector(".composer");
const postsContainer = document.querySelector("#posts");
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

const script = document.createElement("script");
script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
script.onload = startApp;
script.onerror = () => {
  document.querySelector("#authMessage").textContent =
    "Не удалось загрузить Supabase.";
};
document.head.appendChild(script);

function startApp() {
  const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  let currentUser = null;
  const el = id => document.getElementById(id);

  function message(text) {
    el("authMessage").textContent = text;
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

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

    composer.style.display = currentUser ? "" : "none";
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
        data: { username, full_name: username }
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

  async function loadPosts() {
    postsContainer.innerHTML = "<p>Загружаем публикации...</p>";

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

    const [profileResult, likeResult] = await Promise.all([
      db.from("profiles")
        .select("id,username")
        .in("id", userIds),

      db.from("likes")
        .select("post_id,user_id")
        .in("post_id", postIds)
    ]);

    if (profileResult.error) {
      postsContainer.textContent = "Ошибка профилей: " + profileResult.error.message;
      return;
    }

    if (likeResult.error) {
      postsContainer.textContent = "Ошибка лайков: " + likeResult.error.message;
      return;
    }

    const names = {};
    (profileResult.data || []).forEach(profile => {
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

      return `
        <article class="card post">
          <div class="post-head">
            <div class="avatar">
              ${escapeHTML(name.slice(0, 2).toUpperCase())}
            </div>
            <div>
              <strong>${escapeHTML(name)}</strong>
              <small>${escapeHTML(date)}</small>
            </div>
          </div>

          <div class="post-body">${escapeHTML(post.content)}</div>

          <div style="padding:12px 0">
            <button
              class="primary"
              data-like-post="${escapeHTML(post.id)}"
              style="background:${liked ? "#dceaff" : "#f0f4fa"};
              color:#1765c1">
              ${liked ? "♥" : "♡"} ${postLikes.length} Лайк
            </button>
          </div>
        </article>
      `;
    }).join("");
  }

  postsContainer.addEventListener("click", async event => {
    const button = event.target.closest("[data-like-post]");
    if (!button) return;

    if (!currentUser) {
      return message("Войди, чтобы ставить лайки.");
    }

    const postId = button.dataset.likePost;
    button.disabled = true;

    const { data: existing, error: findError } = await db
      .from("likes")
      .select("id")
      .eq("post_id", postId)
      .eq("user_id", currentUser.id)
      .maybeSingle();

    if (findError) {
      button.disabled = false;
      return message("Ошибка проверки лайка: " + findError.message);
    }

    let error;

    if (existing) {
      ({ error } = await db
        .from("likes")
        .delete()
        .eq("post_id", postId)
        .eq("user_id", currentUser.id));
    } else {
      ({ error } = await db
        .from("likes")
        .insert({
          post_id: postId,
          user_id: currentUser.id
        }));
    }

    if (error) {
      button.disabled = false;
      return message("Ошибка лайка: " + error.message);
    }

    await loadPosts();
  });

  publishBtn.onclick = async () => {
    if (!currentUser) {
      return message("Сначала войди в аккаунт.");
    }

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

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
  let activeChatUser = null;
  let messageRefreshTimer = null;

  const el = id => document.getElementById(id);

  const feedTabs = el("feedTabs");
  const messagesSection = el("messagesSection");
  const messagesPage = el("messagesPage");
  const openMessagesBtn = el("openMessagesBtn");
  const allFeedBtn = el("allFeedBtn");
  const followingFeedBtn = el("followingFeedBtn");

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
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function avatar(url, size = 64) {
    if (url) {
      return `<img src="${escapeHTML(url)}" width="${size}" height="${size}" style="border-radius:50%;object-fit:cover">`;
    }

    return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:#444;display:inline-flex;align-items:center;justify-content:center;color:white">M</div>`;
  }

  function stopMessageRefresh() {
    if (messageRefreshTimer) {
      clearInterval(messageRefreshTimer);
      messageRefreshTimer = null;
    }
  }

  function updateFeedButtons() {
    if (allFeedBtn) {
      allFeedBtn.style.fontWeight =
        currentFeed === "all" ? "bold" : "normal";
    }

    if (followingFeedBtn) {
      followingFeedBtn.style.fontWeight =
        currentFeed === "following" ? "bold" : "normal";
    }
  }

  if (allFeedBtn) {
    allFeedBtn.onclick = () => {
      currentFeed = "all";
      closeMessages();
      updateFeedButtons();
      loadPosts();
    };
  }

  if (followingFeedBtn) {
    followingFeedBtn.onclick = () => {
      currentFeed = "following";
      closeMessages();
      updateFeedButtons();
      loadPosts();
    };
  }

  async function loadMyProfile() {
    if (!currentUser) return;

    const { data, error } = await db
      .from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (error) return message(error.message);
    if (!data) return;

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
      const { error } = await db.auth.signOut();
      if (error) message(error.message);
    };
  }

  async function showProfileEditor() {
    const { data, error } = await db
      .from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (error) return message(error.message);

    profileBox.innerHTML = `
      <h3>Редактировать профиль</h3>
      <input id="editUsername" placeholder="Имя пользователя">
      <input id="editFullName" placeholder="Имя и фамилия">
      <textarea id="editBio" placeholder="О себе"></textarea>
      <input id="editAvatar" type="file" accept="image/*">
      <button id="saveProfileBtn">Сохранить</button>
      <button id="cancelProfileBtn">Отмена</button>
    `;

    if (data) {
      el("editUsername").value = data.username || "";
      el("editFullName").value = data.full_name || "";
      el("editBio").value = data.bio || "";
    }

    el("cancelProfileBtn").onclick = loadMyProfile;

    el("saveProfileBtn").onclick = async () => {
      const username = el("editUsername").value.trim();
      const fullName = el("editFullName").value.trim();
      const bio = el("editBio").value.trim();
      const file = el("editAvatar").files[0];

      if (!username) return message("Укажи имя пользователя.");

      let avatarUrl = data?.avatar_url || null;

      if (file) {
        const path = `${currentUser.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

        const { error: uploadError } = await db.storage
          .from("avatars")
          .upload(path, file, { upsert: true });

        if (uploadError) return message(uploadError.message);

        const { data: publicData } = db.storage
          .from("avatars")
          .getPublicUrl(path);

        avatarUrl = publicData.publicUrl;
      }

      const { error: saveError } = await db
        .from("profiles")
        .update({
          username,
          full_name: fullName,
          bio,
          avatar_url: avatarUrl
        })
        .eq("id", currentUser.id);

      if (saveError) return message(saveError.message);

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
    stopMessageRefresh();
    activeChatUser = null;
    openedUserProfile = userId;

    const { data: profile, error } = await db
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error || !profile) {
      openedUserProfile = null;
      return message("Профиль не найден.");
    }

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

    function renderPeople(people) {
      if (!people.length) return "<p>Пока никого нет.</p>";

      return people.map(person => `
        <div style="display:flex;align-items:center;gap:10px;margin:8px 0">
          ${avatar(person.avatar_url, 36)}
          <a href="#" data-user-profile="${escapeHTML(person.id)}">
            ${escapeHTML(person.full_name || person.username || "Пользователь")}
          </a>
        </div>
      `).join("");
    }

    const { data: posts, error: postsError } = await db
      .from("posts")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (postsError) return message(postsError.message);

    userProfilePage.style.display = "block";
    postsContainer.style.display = "none";
    if (feedTabs) feedTabs.style.display = "none";
    if (messagesSection) messagesSection.style.display = "none";
    if (messagesPage) messagesPage.style.display = "none";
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
        ${currentUser && currentUser.id !== userId
          ? `<button id="sendMessageBtn">Написать сообщение</button>`
          : ""}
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

    const sendButton = el("sendMessageBtn");

    if (sendButton) {
      sendButton.onclick = () => openChat(userId);
    }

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

    userProfilePage.onclick = event => {
      const link = event.target.closest("[data-user-profile]");

      if (link) {
        event.preventDefault();
        openUserProfile(link.dataset.userProfile);
      }
    };
  }

  function closeUserProfile() {
    openedUserProfile = null;
    userProfilePage.style.display = "none";
    postsContainer.style.display = "";

    if (feedTabs) feedTabs.style.display = "flex";
    if (messagesSection) messagesSection.style.display = "block";

    profileBox.style.display = "";
    authBox.style.display = "";

    if (composer && currentUser) composer.style.display = "";

    updateFeedButtons();
    loadPosts();
  }

  async function loadPosts() {
    if (openedUserProfile || activeChatUser) return;

    let query = db
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (currentFeed === "following") {
      if (!currentUser) {
        postsContainer.innerHTML =
          "<p>Войди в аккаунт, чтобы видеть публикации подписок.</p>";
        return;
      }

      const { data: follows, error: followsError } = await db
        .from("follows")
        .select("following_id")
        .eq("follower_id", currentUser.id);

      if (followsError) return message(followsError.message);

      const followedIds = (follows || []).map(item => item.following_id);

      if (!followedIds.length) {
        postsContainer.innerHTML =
          "<p>Ты пока ни на кого не подписан.</p>";
        return;
      }

      query = query.in("user_id", followedIds);
    }

    const { data: posts, error } = await query;

    if (error) return message(error.message);

    const userIds = [...new Set((posts || []).map(post => post.user_id))];

    let profiles = [];
    let likes = [];
    let comments = [];

    if (userIds.length) {
      const { data, error: profileError } = await db
        .from("profiles")
        .select("*")
        .in("id", userIds);

      if (profileError) return message(profileError.message);

      profiles = data || [];
    }

    const postIds = (posts || []).map(post => post.id);

    if (postIds.length) {
      const { data: likeData, error: likeError } = await db
        .from("likes")
        .select("*")
        .in("post_id", postIds);

      if (likeError) return message(likeError.message);

      likes = likeData || [];

      const { data: commentData, error: commentError } = await db
        .from("comments")
        .select("*")
        .in("post_id", postIds)
        .order("created_at", { ascending: true });

      if (commentError) return message(commentError.message);

      comments = commentData || [];
    }

    const profileMap = Object.fromEntries(
      profiles.map(profile => [profile.id, profile])
    );

    if (!posts || !posts.length) {
      postsContainer.innerHTML = currentFeed === "following"
        ? "<p>Пока нет публикаций от пользователей, на которых ты подписан.</p>"
        : "<p>Публикаций пока нет. Будь первым!</p>";

      if (postCount) postCount.textContent = "0";
      return;
    }

    postsContainer.innerHTML = posts.map(post => {
      const author = profileMap[post.user_id] || {};

      const postLikes = likes.filter(like => like.post_id === post.id);
      const postComments = comments.filter(comment => comment.post_id === post.id);

      const liked = currentUser &&
        postLikes.some(like => like.user_id === currentUser.id);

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

    if (postCount) postCount.textContent = posts.length;
  }

  // ЛИЧНЫЕ СООБЩЕНИЯ

  async function openMessages() {
    if (!currentUser) {
      return message("Войди в аккаунт, чтобы пользоваться сообщениями.");
    }

    stopMessageRefresh();
    activeChatUser = null;
    openedUserProfile = null;

    userProfilePage.style.display = "none";
    postsContainer.style.display = "none";

    if (feedTabs) feedTabs.style.display = "none";
    if (messagesSection) messagesSection.style.display = "none";
    if (composer) composer.style.display = "none";

    profileBox.style.display = "none";
    authBox.style.display = "none";
    messagesPage.style.display = "block";

    messagesPage.innerHTML = `
      <div style="padding:12px">
        <button id="backFromMessagesBtn">← Назад в ленту</button>
        <h2>Сообщения</h2>

        <h3>Найти пользователя</h3>
        <input id="messageSearchInput" placeholder="Имя пользователя">
        <button id="messageSearchBtn">Найти</button>

        <div id="messageSearchResults"></div>

        <h3>Мои диалоги</h3>
        <div id="dialogsList">Загрузка...</div>
      </div>
    `;

    el("backFromMessagesBtn").onclick = closeMessages;
    el("messageSearchBtn").onclick = searchMessageUsers;

    el("messageSearchInput").addEventListener("keydown", event => {
      if (event.key === "Enter") searchMessageUsers();
    });

    await loadDialogs();
  }

  function closeMessages() {
    stopMessageRefresh();
    activeChatUser = null;

    if (messagesPage) messagesPage.style.display = "none";
    if (feedTabs) feedTabs.style.display = "flex";
    if (messagesSection) messagesSection.style.display = "block";

    postsContainer.style.display = "";
    profileBox.style.display = "";
    authBox.style.display = "";

    if (composer && currentUser) composer.style.display = "";

    updateFeedButtons();
    loadPosts();
  }

  async function searchMessageUsers() {
    const input = el("messageSearchInput");
    const results = el("messageSearchResults");

    if (!input || !results) return;

    const term = input.value.trim();

    if (term.length < 2) {
      results.innerHTML = "<p>Введи минимум два символа.</p>";
      return;
    }

    const { data, error } = await db
      .from("profiles")
      .select("id,username,full_name,avatar_url")
      .ilike("username", `%${term}%`)
      .neq("id", currentUser.id)
      .limit(20);

    if (error) {
      results.textContent = error.message;
      return;
    }

    if (!data || !data.length) {
      results.innerHTML = "<p>Пользователи не найдены.</p>";
      return;
    }

    results.innerHTML = data.map(person => `
      <div style="display:flex;align-items:center;gap:10px;padding:8px;border-bottom:1px solid #777">
        ${avatar(person.avatar_url, 38)}
        <span>${escapeHTML(person.full_name || person.username)}</span>
        <button data-start-chat="${escapeHTML(person.id)}">Написать</button>
      </div>
    `).join("");

    results.querySelectorAll("[data-start-chat]").forEach(button => {
      button.onclick = () => openChat(button.dataset.startChat);
    });
  }

  async function loadDialogs() {
    if (!currentUser || activeChatUser) return;

    const list = el("dialogsList");
    if (!list) return;

    const { data: messages, error } = await db
      .from("messages")
      .select("*")
      .or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`)
      .order("created_at", { ascending: false })
      .limit(300);

    if (error) {
      list.textContent = error.message;
      return;
    }

    const latestByUser = new Map();

    for (const item of messages || []) {
      const otherId = item.sender_id === currentUser.id
        ? item.receiver_id
        : item.sender_id;

      if (!latestByUser.has(otherId)) {
        latestByUser.set(otherId, item);
      }
    }

    const ids = [...latestByUser.keys()];

    if (!ids.length) {
      list.innerHTML = "<p>У тебя пока нет диалогов. Найди пользователя и напиши ему!</p>";
      return;
    }

    const { data: people, error: peopleError } = await db
      .from("profiles")
      .select("id,username,full_name,avatar_url")
      .in("id", ids);

    if (peopleError) {
      list.textContent = peopleError.message;
      return;
    }

    const peopleMap = Object.fromEntries(
      (people || []).map(person => [person.id, person])
    );

    list.innerHTML = ids.map(id => {
      const person = peopleMap[id];
      const last = latestByUser.get(id);

      if (!person) return "";

      const unread = last.receiver_id === currentUser.id && !last.read_at;

      return `
        <div style="display:flex;align-items:center;gap:10px;padding:10px;border-bottom:1px solid #777">
          ${avatar(person.avatar_url, 42)}
          <div style="flex:1">
            <strong>${escapeHTML(person.full_name || person.username)}</strong>
            <p>${escapeHTML(last.content)}</p>
            <small>${new Date(last.created_at).toLocaleString("ru-RU")}</small>
            ${unread ? "<p><strong>Новое сообщение</strong></p>" : ""}
          </div>
          <button data-open-chat="${escapeHTML(id)}">Открыть</button>
        </div>
      `;
    }).join("");

    list.querySelectorAll("[data-open-chat]").forEach(button => {
      button.onclick = () => openChat(button.dataset.openChat);
    });
  }

  
async function openChat(userId) {
  if (!currentUser || !userId || userId === currentUser.id) return;

  stopMessageRefresh();
  activeChatUser = userId;
  openedUserProfile = null;

  const { data: person, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error || !person) {
    activeChatUser = null;
    return message(error?.message || "Пользователь не найден.");
  }

  // Переключаем экран на личные сообщения
  userProfilePage.style.display = "none";
  postsContainer.style.display = "none";
  profileBox.style.display = "none";
  authBox.style.display = "none";

  if (feedTabs) feedTabs.style.display = "none";
  if (messagesSection) messagesSection.style.display = "none";
  if (composer) composer.style.display = "none";

  messagesPage.style.display = "block";

  messagesPage.innerHTML = `
    <div style="padding:12px">
      <button id="backToDialogsBtn">← К диалогам</button>

      <div style="display:flex;align-items:center;gap:10px;margin:12px 0">
        ${avatar(person.avatar_url, 48)}
        <div>
          <strong>${escapeHTML(person.full_name || person.username)}</strong>
          <p>@${escapeHTML(person.username || "")}</p>
        </div>
      </div>

      <div id="chatMessages"
        style="min-height:220px;max-height:55vh;overflow-y:auto;padding:10px;border:1px solid #777;border-radius:10px">
        Загрузка сообщений...
      </div>

      <div style="display:flex;gap:8px;margin-top:12px">
        <input id="chatMessageInput"
          placeholder="Написать сообщение..."
          style="flex:1;min-width:0">
        <button id="sendChatMessageBtn">Отправить</button>
      </div>
    </div>
  `;

  el("backToDialogsBtn").onclick = async () => {
    activeChatUser = null;
    stopMessageRefresh();
    await openMessages();
  };

  el("sendChatMessageBtn").onclick = sendChatMessage;

  el("chatMessageInput").addEventListener("keydown", event => {
    if (event.key === "Enter") {
      sendChatMessage();
    }
  });

  await loadChatMessages();

  messageRefreshTimer = setInterval(() => {
    if (activeChatUser === userId) {
      loadChatMessages();
    }
  }, 5000);
}
 {
    if (!currentUser || userId === currentUser.id) return;

    stopMessageRefresh();
    activeChatUser = userId;

    const { data: person, error } = await db
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error || !person) {
      activeChatUser = null;
      return message("Пользователь не найден.");
    }

    messagesPage.innerHTML = `
      <div style="padding:12px">
        <button id="backToDialogsBtn">← К диалогам</button>
        <div style="display:flex;align-items:center;gap:10px;margin:12px 0">
          ${avatar(person.avatar_url, 48)}
          <div>
            <strong>${escapeHTML(person.full_name || person.username)}</strong>
            <p>@${escapeHTML(person.username || "")}</p>
          </div>
        </div>

        <div id="chatMessages" style="min-height:220px;max-height:55vh;overflow-y:auto;padding:10px;border:1px solid #777;border-radius:10px">
          Загрузка сообщений...
        </div>

        <div style="display:flex;gap:8px;margin-top:12px">
          <input id="chatMessageInput" placeholder="Написать сообщение..." style="flex:1">
          <button id="sendChatMessageBtn">Отправить</button>
        </div>
      </div>
    `;

    el("backToDialogsBtn").onclick = async () => {
      activeChatUser = null;
      stopMessageRefresh();
      await openMessages();
    };

    el("sendChatMessageBtn").onclick = sendChatMessage;

    el("chatMessageInput").addEventListener("keydown", event => {
      if (event.key === "Enter") sendChatMessage();
    });

    await loadChatMessages();

    messageRefreshTimer = setInterval(() => {
      if (activeChatUser === userId) loadChatMessages();
    }, 5000);
  }

  async function loadChatMessages() {
    if (!currentUser || !activeChatUser) return;

    const otherId = activeChatUser;

    const { data: messages, error } = await db
      .from("messages")
      .select("*")
      .or(
        `and(sender_id.eq.${currentUser.id},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${currentUser.id})`
      )
      .order("created_at", { ascending: true })
      .limit(500);

    if (error) {
      message(error.message);
      return;
    }

    await db
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("sender_id", otherId)
      .eq("receiver_id", currentUser.id)
      .is("read_at", null);

    const chat = el("chatMessages");
    if (!chat || activeChatUser !== otherId) return;

    const wasAtBottom =
      chat.scrollHeight - chat.scrollTop - chat.clientHeight < 80;

    chat.innerHTML = (messages || []).map(item => {
      const mine = item.sender_id === currentUser.id;

      return `
        <div style="display:flex;justify-content:${mine ? "flex-end" : "flex-start"};margin:8px 0">
          <div style="max-width:80%;padding:9px 12px;border-radius:12px;background:${mine ? "#285c91" : "#444"};color:white">
            <p style="margin:0">${escapeHTML(item.content)}</p>
            <small>${new Date(item.created_at).toLocaleTimeString("ru-RU", {hour:"2-digit",minute:"2-digit"})}</small>
            ${mine ? `<small>${item.read_at ? " · Прочитано" : " · Отправлено"}</small>` : ""}
          </div>
        </div>
      `;
    }).join("") || "<p>Начни переписку первым!</p>";

    if (wasAtBottom) chat.scrollTop = chat.scrollHeight;
  }

  async function sendChatMessage() {
    const input = el("chatMessageInput");

    if (!input || !activeChatUser) return;

    const text = input.value.trim();

    if (!text) return;

    const receiverId = activeChatUser;

    const button = el("sendChatMessageBtn");
    if (button) button.disabled = true;

    const { error } = await db
      .from("messages")
      .insert({
        sender_id: currentUser.id,
        receiver_id: receiverId,
        content: text
      });

    if (button) button.disabled = false;

    if (error) {
      message(error.message);
      return;
    }

    input.value = "";
    await loadChatMessages();
  }

  if (openMessagesBtn) {
    openMessagesBtn.onclick = openMessages;
  }

  postsContainer.addEventListener("click", async event => {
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

      const { data: existing, error: checkError } = await db
        .from("likes")
        .select("id")
        .eq("post_id", postId)
        .eq("user_id", currentUser.id)
        .maybeSingle();

      if (checkError) return message(checkError.message);

      if (existing) {
        const { error } = await db
          .from("likes")
          .delete()
          .eq("id", existing.id);

        if (error) return message(error.message);
      } else {
        const { error } = await db
          .from("likes")
          .insert({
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

      const { error } = await db
        .from("comments")
        .insert({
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

      const { error } = await db
        .from("posts")
        .insert({
          user_id: currentUser.id,
          content: text
        });

      if (error) return message(error.message);

      postText.value = "";
      currentFeed = "all";
      updateFeedButtons();
      loadPosts();
    };
  }

  db.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    openedUserProfile = null;
    activeChatUser = null;
    stopMessageRefresh();

    userProfilePage.style.display = "none";
    postsContainer.style.display = "";

    if (feedTabs) feedTabs.style.display = "flex";
    if (messagesSection) messagesSection.style.display = "block";
    if (messagesPage) messagesPage.style.display = "none";

    profileBox.style.display = "";
    authBox.style.display = "";

    updateAuthUI();
    updateFeedButtons();

    await loadPosts();
  });

  db.auth.getSession().then(async ({ data, error }) => {
    if (error) return message(error.message);

    currentUser = data.session?.user || null;

    updateAuthUI();
    updateFeedButtons();

    await loadPosts();
  });
}

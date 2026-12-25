const seed = [
 {id:1, author:"Команда Mind shop", initials:"MS", time:"Только что", text:"Добро пожаловать в MIND & CO! Это первая версия нашей социальной сети. Здесь можно делиться новостями, знакомиться и создавать своё сообщество.", likes:3, liked:false},
 {id:2, author:"Mind shop", initials:"M", time:"Сегодня", text:"Наша идея проста: удобное пространство для общения, интересных публикаций и новых знакомств. Напиши первый пост — пусть лента оживёт!", likes:5, liked:false}
];
let posts = JSON.parse(localStorage.getItem("mindshop_posts") || "null") || seed;
const postsEl=document.getElementById("posts"), countEl=document.getElementById("postCount");
function save(){localStorage.setItem("mindshop_posts",JSON.stringify(posts))}
function render(filter=""){
 const filtered=posts.filter(p=>(p.text+" "+p.author).toLowerCase().includes(filter.toLowerCase()));
 postsEl.innerHTML=filtered.map(p=>`<article class="card post"><div class="post-head"><div class="avatar">${escapeHtml(p.initials)}</div><div><strong>${escapeHtml(p.author)}</strong><small>${escapeHtml(p.time)}</small></div></div><div class="post-body">${escapeHtml(p.text)}</div><div class="post-actions"><button class="${p.liked?"liked":""}" data-like="${p.id}">♥ ${p.likes} Нравится</button><button data-comment="${p.id}">◌ Комментировать</button><button data-share="${p.id}">↗ Поделиться</button></div></article>`).join("") || '<div class="card post">Ничего не найдено.</div>';
 countEl.textContent=posts.length;
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function toast(msg){const t=document.getElementById("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200)}
document.getElementById("publishBtn").addEventListener("click",()=>{
 const field=document.getElementById("postText"),text=field.value.trim();
 if(!text){toast("Напиши что-нибудь перед публикацией");return}
 posts.unshift({id:Date.now(),author:"Ты",initials:"ТЫ",time:"Только что",text,likes:0,liked:false});
 save();field.value="";render(document.getElementById("search").value);toast("Публикация добавлена");
});
postsEl.addEventListener("click",e=>{
 const like=e.target.closest("[data-like]"),comment=e.target.closest("[data-comment]"),share=e.target.closest("[data-share]");
 if(like){const p=posts.find(x=>x.id==like.dataset.like);p.liked=!p.liked;p.likes+=p.liked?1:-1;save();render(document.getElementById("search").value)}
 if(comment)toast("Комментарии добавим в следующей версии");
 if(share){const p=posts.find(x=>x.id==share.dataset.share);if(navigator.share)navigator.share({title:"MIND & CO",text:p.text}).catch(()=>{});else{navigator.clipboard?.writeText(p.text);toast("Текст публикации скопирован")}}
});
document.getElementById("search").addEventListener("input",e=>render(e.target.value));
document.getElementById("profileBtn").addEventListener("click",()=>toast("Профиль подключим на следующем этапе"));
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
render();
// MIND & CO — авторизация Supabase
(async function mindCoAuth() {
  const SUPABASE_URL = "ВСТАВЬ_СЮДА_PROJECT_URL";
  const SUPABASE_KEY = "ВСТАВЬ_СЮДА_PUBLISHABLE_KEY";

  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
  document.head.appendChild(script);

  await new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = reject;
  });

  const db = window.supabase.createClient(
    SUPABASE_URL = "https://mfimrlbxscglzgvunida.supabase.co/rest/v1/"
    SUPABASE_KEY = "sb_publishable_3cz2-UzKsN2L3FitNBuovg_AC7ojR7F" 
  );

  const box = document.createElement("section");
  box.innerHTML = `
    <h2>MIND & CO — аккаунт</h2>
    <p id="authStatus">Войди или создай аккаунт</p>
    <form id="authForm">
      <input id="authName" placeholder="Имя пользователя">
      <input id="authEmail" type="email" placeholder="Электронная почта" required>
      <input id="authPassword" type="password" placeholder="Пароль (не менее 6 символов)" required minlength="6">
      <button type="submit">Зарегистрироваться</button>
      <button type="button" id="loginBtn">Войти</button>
      <button type="button" id="logoutBtn" style="display:none">Выйти</button>
    </form>
    <p id="authMessage"></p>
  `;

  box.style.cssText = "background:white;padding:18px;margin:16px;border-radius:14px";
  document.querySelector("main").prepend(box);

  const $ = id => document.getElementById(id);
  const message = text => $("authMessage").textContent = text;

  $("authForm").addEventListener("submit", async event => {
    event.preventDefault();
    const username = $("authName").value.trim();
    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;

    if (!username) return message("Введи имя пользователя.");

    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: { data: { username, full_name: username } }
    });

    message(error ? error.message :
      data.session ? "Аккаунт создан!" : "Проверь почту для подтверждения.");
  });

  $("loginBtn").onclick = async () => {
    const { error } = await db.auth.signInWithPassword({
      email: $("authEmail").value.trim(),
      password: $("authPassword").value
    });
    message(error ? error.message : "Ты вошёл в MIND & CO!");
  };

  $("logoutBtn").onclick = async () => {
    const { error } = await db.auth.signOut();
    message(error ? error.message : "Ты вышел из аккаунта.");
  };

  async function updateAuth() {
    const { data } = await db.auth.getSession();
    const user = data.session?.user;
    $("authStatus").textContent = user ? "Ты вошёл: " + user.email : "Войди или создай аккаунт";
    $("authName").style.display = user ? "none" : "block";
    $("authPassword").style.display = user ? "none" : "block";
    $("authForm").querySelector('[type="submit"]').style.display = user ? "none" : "inline-block";
    $("loginBtn").style.display = user ? "none" : "inline-block";
    $("logoutBtn").style.display = user ? "inline-block" : "none";
  }

  db.auth.onAuthStateChange(updateAuth);
  await updateAuth();
})();// MIND & CO — авторизация Supabase
(async function mindCoAuth() {
  const SUPABASE_URL = "https://mfimrlbxscglzgvunida.supabase.co/rest/v1/";
  const SUPABASE_KEY = "sb_publishable_3cz2-UzKsN2L3FitNBuovg_AC7ojR7F";

  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
  document.head.appendChild(script);

  await new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = reject;
  });

  const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  const box = document.createElement("section");
  box.style.cssText =
    "background:white;padding:18px;margin:16px;border-radius:14px;box-shadow:0 2px 12px #0001";

  box.innerHTML = `
    <h2>MIND & CO — аккаунт</h2>
    <p id="authStatus">Войди или создай аккаунт</p>
    <form id="authForm">
      <input id="authName" placeholder="Имя пользователя"
        autocomplete="username"
        style="display:block;width:100%;padding:12px;margin:8px 0;box-sizing:border-box">
      <input id="authEmail" type="email" placeholder="Электронная почта"
        required autocomplete="email"
        style="display:block;width:100%;padding:12px;margin:8px 0;box-sizing:border-box">
      <input id="authPassword" type="password" placeholder="Пароль (не менее 6 символов)"
        required minlength="6" autocomplete="current-password"
        style="display:block;width:100%;padding:12px;margin:8px 0;box-sizing:border-box">
      <button type="submit" style="padding:12px;background:#0b5cff;color:white;border:0;border-radius:8px">
        Зарегистрироваться
      </button>
      <button type="button" id="loginBtn" style="padding:12px">
        Войти
      </button>
      <button type="button" id="logoutBtn" style="padding:12px;display:none">
        Выйти
      </button>
    </form>
    <p id="authMessage"></p>
  `;

  document.querySelector("main").prepend(box);

  const $ = id => document.getElementById(id);
  const message = text => $("authMessage").textContent = text;

  $("authForm").addEventListener("submit", async event => {
    event.preventDefault();

    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;
    const username = $("authName").value.trim();

    if (!username) {
      message("Введи имя пользователя для регистрации.");
      return;
    }

    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username,
          full_name: username
        }
      }
    });

    if (error) {
      message(error.message);
      return;
    }

    message(
      data.session
        ? "Аккаунт создан! Добро пожаловать в MIND & CO."
        : "Проверь почту и подтверди регистрацию."
    );
  });

  $("loginBtn").addEventListener("click", async () => {
    const { error } = await db.auth.signInWithPassword({
      email: $("authEmail").value.trim(),
      password: $("authPassword").value
    });

    message(error ? error.message : "Ты вошёл в MIND & CO!");
  });

  $("logoutBtn").addEventListener("click", async () => {
    const { error } = await db.auth.signOut();
    message(error ? error.message : "Ты вышел из аккаунта.");
  });

  async function updateAuth() {
    const { data } = await db.auth.getSession();
    const user = data.session?.user;

    $("authStatus").textContent = user
      ? "Ты вошёл: " + user.email
      : "Войди или создай аккаунт";

    $("authName").style.display = user ? "none" : "block";
    $("authPassword").style.display = user ? "none" : "block";
    $("authForm").querySelector('[type="submit"]').style.display =
      user ? "none" : "inline-block";
    $("loginBtn").style.display = user ? "none" : "inline-block";
    $("logoutBtn").style.display = user ? "inline-block" : "none";
  }

  db.auth.onAuthStateChange(() => {
    updateAuth();
  });

  await updateAuth();
})();

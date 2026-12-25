
const SUPABASE_URL = const SUPABASE_URL = "https://mfimrlbxscglzgvunida.supabase.co";
const SUPABASE_KEY = "sb_publishable_3cz2-UzKsN2L3FitNBuovg_AC7ojR7F";

const app = document.querySelector("main");

app.innerHTML = `
  <section class="auth-box">
    <h2>MIND & CO</h2>
    <p>People. Ideas. Connection.</p>

    <input id="username" placeholder="Имя пользователя">
    <input id="email" type="email" placeholder="Электронная почта">
    <input id="password" type="password" placeholder="Пароль">

    <button id="register">Создать аккаунт</button>
    <button id="login">Войти</button>
    <button id="logout" hidden>Выйти</button>

    <p id="message"></p>
  </section>

  <section id="profile"></section>
`;

const script = document.createElement("script");
script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

script.onload = startApp;
script.onerror = () => {
  document.querySelector("#message").textContent =
    "Не удалось загрузить систему авторизации.";
};

document.head.appendChild(script);

function startApp() {
  const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  const el = id => document.getElementById(id);
  const message = text => el("message").textContent = text;

  el("register").onclick = async () => {
    const username = el("username").value.trim();
    const email = el("email").value.trim();
    const password = el("password").value;

    if (!username || !email || password.length < 6) {
      return message("Заполни все поля. Пароль — минимум 6 символов.");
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

    message(
      data.session
        ? "Аккаунт создан! Добро пожаловать!"
        : "Проверь почту и подтверди регистрацию."
    );
  };

  el("login").onclick = async () => {
    const { error } = await db.auth.signInWithPassword({
      email: el("email").value.trim(),
      password: el("password").value
    });

    if (error) return message(error.message);

    message("Добро пожаловать в MIND & CO!");
    await updateProfile();
  };

  el("logout").onclick = async () => {
    const { error } = await db.auth.signOut();
    message(error ? error.message : "Ты вышел из аккаунта.");
  };

  async function updateProfile() {
    const { data } = await db.auth.getUser();
    const user = data.user;

    if (!user) return;

    el("profile").innerHTML = `
      <h3>Мой профиль</h3>
      <p>${user.user_metadata.username || "Пользователь"}</p>
      <p>${user.email}</p>
    `;

    el("register").hidden = true;
    el("login").hidden = true;
    el("username").hidden = true;
    el("logout").hidden = false;
  }

  db.auth.onAuthStateChange((event, session) => {
    if (session) updateProfile();
    else {
      el("profile").innerHTML = "";
      el("register").hidden = false;
      el("login").hidden = false;
      el("username").hidden = false;
      el("logout").hidden = true;
    }
  });

  updateProfile();
}

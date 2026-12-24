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

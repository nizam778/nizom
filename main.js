import { TelegramClient, Api, sessions } from "telegram";
const { StringSession } = sessions;

const $ = id => document.getElementById(id);
const main = $("main"), title = $("title"), logEl = $("log");
let client, chat = null, timer = null;

// Логи хато дар экран
for (const k of ["warn", "error"]) {
  const o = console[k].bind(console);
  console[k] = (...a) => { o(...a); try { logEl.textContent += a.map(x => typeof x === "string" ? x : (x && x.message) || JSON.stringify(x)).join(" ").slice(0, 300) + "\n"; logEl.scrollTop = logEl.scrollHeight; } catch {} };
}
window.addEventListener("error", e => { main.innerHTML = '<div class="box"><b>Хато</b><div class="hint">' + e.message + "</div></div>"; });

const fields = (label, items) => new Promise(res => {
  main.innerHTML = `<div class="box"><div>${label}</div>` +
    items.map((it, i) => `<input id="f${i}" type="${it.type || "text"}" placeholder="${it.ph || ""}" autocomplete="off">`).join("") +
    `<div id="err"></div><button id="go">Идома</button></div>`;
  $("f0").focus();
  $("go").onclick = () => res(items.map((_, i) => $("f" + i).value.trim()));
});
const ask = async (label, type, ph) => (await fields(label, [{ type, ph }]))[0];

async function getApi() {
  let a = JSON.parse(localStorage.getItem("tg_api") || "null");
  if (!a) {
    const [id, hash] = await fields("Маълумот аз my.telegram.org", [
      { type: "number", ph: "api_id" }, { type: "text", ph: "api_hash" }]);
    a = { id: parseInt(id), hash };
    localStorage.setItem("tg_api", JSON.stringify(a));
  }
  return a;
}

async function login() {
  const api = await getApi();
  client = new TelegramClient(new StringSession(localStorage.getItem("tg_session") || ""), api.id, api.hash,
    { connectionRetries: 5, useWSS: true, deviceModel: "Web", appVersion: "1.0" });
  main.innerHTML = '<div class="box hint">Пайваст мешавад…</div>';
  try {
    await client.start({
      phoneNumber: () => ask("Рақами телефон (бо +992…)", "tel"),
      phoneCode: () => ask("Рамзе, ки Telegram фиристод"),
      password: () => ask("Рамзи ду-марҳила", "password"),
      onError: e => { console.error(e); const x = $("err"); if (x) x.textContent = e.message; return true; }
    });
    localStorage.setItem("tg_session", client.session.save());
    showDialogs();
  } catch (e) {
    main.innerHTML = `<div class="box"><b>Хато</b><div class="hint">${e.message}</div>
      <button id="again">Аз нав</button><button id="reset" class="ghost">Тағйири api_id / api_hash</button></div>`;
    $("again").onclick = () => location.reload();
    $("reset").onclick = () => { localStorage.removeItem("tg_api"); location.reload(); };
  }
}

async function showDialogs() {
  clearInterval(timer); chat = null;
  title.textContent = "Чатҳо";
  $("back").classList.add("hide"); $("out").classList.remove("hide"); $("send").classList.add("hide");
  main.innerHTML = '<div class="box hint">Бор мешавад…</div>';
  const ds = await client.getDialogs({ limit: 40 });
  main.innerHTML = "";
  for (const d of ds) {
    const b = document.createElement("button");
    b.className = "dlg";
    const t = document.createElement("div"); t.textContent = d.title || "Бе ном";
    const s = document.createElement("small"); s.textContent = d.message?.message || "";
    b.append(t, s);
    b.onclick = () => openChat(d);
    main.append(b);
  }
}

async function loadMsgs() {
  const ms = (await client.getMessages(chat.entity, { limit: 40 })).reverse();
  const box = document.createElement("div"); box.id = "msgs";
  for (const m of ms) {
    if (!m.message) continue;
    const d = document.createElement("div");
    d.className = "m" + (m.out ? " out" : ""); d.textContent = m.message;
    box.append(d);
  }
  main.innerHTML = ""; main.append(box);
  main.scrollTop = main.scrollHeight;
}

async function openChat(d) {
  chat = d; title.textContent = d.title;
  $("back").classList.remove("hide"); $("out").classList.add("hide"); $("send").classList.remove("hide");
  await loadMsgs();
  timer = setInterval(loadMsgs, 6000);
}

$("send").onsubmit = async e => {
  e.preventDefault();
  const v = $("txt").value.trim(); if (!v || !chat) return;
  $("txt").value = "";
  await client.sendMessage(chat.entity, { message: v });
  loadMsgs();
};
$("back").onclick = showDialogs;
$("out").onclick = async () => {
  try { await client.invoke(new Api.auth.LogOut()); } catch {}
  localStorage.removeItem("tg_session"); location.reload();
};

login();

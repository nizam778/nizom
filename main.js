import { TelegramClient, Api, sessions } from "telegram";
const { StringSession } = sessions;

const $ = id => document.getElementById(id);
const main = $("main"), title = $("title"), logEl = $("log");
let client, chat = null, updateHandler = null;

// Логи хато
for (const k of ["warn", "error"]) {
  const o = console[k].bind(console);
  console[k] = (...a) => {
    o(...a);
    try {
      if (logEl) {
        logEl.textContent += a.map(x => typeof x === "string" ? x : (x && x.message) || JSON.stringify(x)).join(" ").slice(0, 300) + "\n";
        logEl.scrollTop = logEl.scrollHeight;
      }
    } catch {}
  };
}

// Тём
function applyTheme(t) {
  if (t === "system" || !t) {
    document.documentElement.removeAttribute("data-theme");
    localStorage.removeItem("tg_theme");
  } else {
    document.documentElement.setAttribute("data-theme", t);
    localStorage.setItem("tg_theme", t);
  }
}
const savedTheme = localStorage.getItem("tg_theme");
if (savedTheme) applyTheme(savedTheme);

const fields = (label, items) => new Promise(res => {
  main.innerHTML = `<div class="box"><div>${label}</div>` +
    items.map((it, i) => `<input id="f\( {i}" type=" \){it.type || "text"}" placeholder="${it.ph || ""}" autocomplete="off">`).join("") +
    `<div id="err"></div><button id="go">Идома</button></div>`;
  const first = $("f0");
  if (first) first.focus();
  const go = $("go");
  if (go) go.onclick = () => res(items.map((_, i) => ($("f" + i)?.value || "").trim()));
});
const ask = async (label, type, ph) => (await fields(label, [{ type, ph }]))[0];

async function getApi() {
  let a = JSON.parse(localStorage.getItem("tg_api") || "null");
  if (!a) {
    const [id, hash] = await fields("Маълумот аз my.telegram.org", [
      { type: "number", ph: "api_id" },
      { type: "text", ph: "api_hash" }
    ]);
    a = { id: parseInt(id), hash };
    localStorage.setItem("tg_api", JSON.stringify(a));
  }
  return a;
}

async function login() {
  const api = await getApi();
  client = new TelegramClient(
    new StringSession(localStorage.getItem("tg_session") || ""),
    api.id,
    api.hash,
    { connectionRetries: 5, useWSS: true, deviceModel: "Web", appVersion: "1.1" }
  );

  main.innerHTML = '<div class="box hint">Пайваст мешавад…</div>';

  try {
    await client.start({
      phoneNumber: () => ask("Рақами телефон (бо +992…)", "tel"),
      phoneCode: () => ask("Рамзе, ки Telegram фиристод"),
      password: () => ask("Рамзи ду-марҳила", "password"),
      onError: e => {
        console.error(e);
        const x = $("err");
        if (x) x.textContent = e.message;
        return true;
      }
    });
    localStorage.setItem("tg_session", client.session.save());
    showDialogs();
  } catch (e) {
    main.innerHTML = `<div class="box"><b>Хато</b><div class="hint">${e.message}</div>
      <button id="again">Аз нав</button>
      <button id="reset" class="ghost">Тағйири api_id / api_hash</button></div>`;
    const again = $("again");
    if (again) again.onclick = () => location.reload();
    const reset = $("reset");
    if (reset) reset.onclick = () => {
      localStorage.removeItem("tg_api");
      location.reload();
    };
  }
}

function chatType(d) {
  if (d.isChannel) return d.entity?.broadcast ? "Канал" : "Группа";
  if (d.isGroup) return "Группа";
  return "Шахсӣ";
}

async function showDialogs() {
  if (updateHandler && client) {
    try { client.removeEventHandler(updateHandler); } catch {}
    updateHandler = null;
  }
  chat = null;
  if (title) title.textContent = "Чатҳо";
  const back = $("back"), out = $("out"), send = $("send");
  if (back) back.classList.add("hide");
  if (out) out.classList.remove("hide");
  if (send) send.classList.add("hide");

  main.innerHTML = '<div class="box hint">Бор мешавад…</div>';
  const ds = await client.getDialogs({ limit: 50 });

  main.innerHTML = "";
  for (const d of ds) {
    const b = document.createElement("button");
    b.className = "dlg";
    const t = document.createElement("div");
    t.textContent = d.title || "Бе ном";
    const type = document.createElement("div");
    type.className = "type";
    type.textContent = chatType(d);
    const s = document.createElement("small");
    s.textContent = d.message?.message || (d.message?.media ? "📎 Медиа" : "");
    b.append(t, type, s);
    b.onclick = () => openChat(d);
    main.append(b);
  }
}

async function downloadMedia(msg) {
  try {
    const buffer = await client.downloadMedia(msg, {});
    if (!buffer) return null;
    const blob = new Blob([buffer]);
    return URL.createObjectURL(blob);
  } catch (e) {
    console.error("Media download error:", e);
    return null;
  }
}

async function loadMsgs() {
  if (!chat) return;
  const ms = (await client.getMessages(chat.entity, { limit: 40 })).reverse();
  const box = document.createElement("div");
  box.id = "msgs";

  for (const m of ms) {
    const d = document.createElement("div");
    d.className = "m" + (m.out ? " out" : "");
    d.dataset.id = m.id;

    // Reply
    if (m.replyTo?.replyToMsgId) {
      const replyDiv = document.createElement("div");
      replyDiv.className = "reply";
      const replied = ms.find(x => x.id === m.replyTo.replyToMsgId);
      replyDiv.textContent = replied?.message
        ? "↩ " + replied.message.slice(0, 60)
        : "↩ Ҷавоб ба паём";
      d.append(replyDiv);
    }

    // Matn
    if (m.message) {
      const text = document.createElement("div");
      text.textContent = m.message;
      d.append(text);
    }

    // Медиа
    if (m.media) {
      if (m.media.className === "MessageMediaPhoto" || m.media.photo) {
        const url = await downloadMedia(m);
        if (url) {
          const img = document.createElement("img");
          img.src = url;
          img.loading = "lazy";
          d.append(img);
        } else {
          d.append(document.createTextNode("📷 Расм"));
        }
      } else if (m.media.document) {
        const doc = m.media.document;
        const isSticker = doc.attributes?.some(a => a.className === "DocumentAttributeSticker");
        const isVideo = doc.mimeType?.startsWith("video/");
        const isGif = doc.mimeType === "image/gif" || doc.attributes?.some(a => a.className === "DocumentAttributeAnimated");

        if (isSticker || isGif) {
          const url = await downloadMedia(m);
          if (url) {
            const img = document.createElement("img");
            img.src = url;
            img.className = "sticker";
            img.loading = "lazy";
            d.append(img);
          } else {
            d.append(document.createTextNode("🎨 Стикер"));
          }
        } else if (isVideo) {
          const url = await downloadMedia(m);
          if (url) {
            const video = document.createElement("video");
            video.src = url;
            video.controls = true;
            video.playsInline = true;
            d.append(video);
          } else {
            d.append(document.createTextNode("🎬 Видео"));
          }
        } else {
          d.append(document.createTextNode("📎 Файл"));
        }
      } else {
        d.append(document.createTextNode("📎 Медиа"));
      }
    }

    if (!m.message && !m.media) continue;
    box.append(d);
  }

  main.innerHTML = "";
  main.append(box);
  main.scrollTop = main.scrollHeight;
}

async function openChat(d) {
  chat = d;
  if (title) title.textContent = d.title || "Чат";
  const back = $("back"), out = $("out"), send = $("send");
  if (back) back.classList.remove("hide");
  if (out) out.classList.add("hide");
  if (send) send.classList.remove("hide");

  await loadMsgs();

  if (updateHandler && client) {
    try { client.removeEventHandler(updateHandler); } catch {}
  }
  updateHandler = async () => {
    if (!chat) return;
    try { await loadMsgs(); } catch {}
  };
  client.addEventHandler(updateHandler);
}

function bindUI() {
  const themeBtn = $("theme");
  if (themeBtn) {
    themeBtn.onclick = () => {
      const cur = localStorage.getItem("tg_theme") || "system";
      const next = cur === "system" ? "dark" : cur === "dark" ? "light" : "system";
      applyTheme(next);
      themeBtn.title = "Тём: " + next;
    };
  }

  const sendForm = $("send");
  if (sendForm) {
    sendForm.onsubmit = async e => {
      e.preventDefault();
      const txt = $("txt");
      const v = (txt?.value || "").trim();
      if (!v || !chat) return;
      if (txt) txt.value = "";
      try {
        await client.sendMessage(chat.entity, { message: v });
        await loadMsgs();
      } catch (err) {
        console.error(err);
      }
    };
  }

  const back = $("back");
  if (back) back.onclick = showDialogs;

  const out = $("out");
  if (out) {
    out.onclick = async () => {
      try {
        await client.invoke(new Api.auth.LogOut());
      } catch {}
      localStorage.removeItem("tg_session");
      location.reload();
    };
  }
}

// Аввал UI-ро пайваст мекунем, баъд login
bindUI();
login();

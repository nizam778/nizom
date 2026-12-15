const $ = id => document.getElementById(id);

const app = $("app");
const chatlist = $("chatlist");
const messages = $("messages");

let selectedChat = null;

const chats = [
  {
    id: 1,
    name: "Saved Messages",
    avatar: "🔖",
    preview: "Паёмҳои захирашуда",
    time: "12:30",
    status: "Худатон",
    msgs: [
      { text: "Хуш омадед ба MY TELEGRAM 3.0!", mine: true, time: "12:30" }
    ]
  },
  {
    id: 2,
    name: "Telegram",
    avatar: "✈️",
    preview: "Хуш омадед!",
    time: "11:20",
    status: "онлайн",
    msgs: [
      { text: "Салом! 👋", mine: false, time: "11:18" },
      { text: "Ин MY TELEGRAM 3.0 аст.", mine: true, time: "11:20" }
    ]
  },
  {
    id: 3,
    name: "Дӯстонам",
    avatar: "👥",
    preview: "Салом, чӣ хабар?",
    time: "10:45",
    status: "гурӯҳ",
    msgs: [
      { text: "Салом, чӣ хабар?", mine: false, time: "10:45" }
    ]
  },
  {
    id: 4,
    name: "MY TELEGRAM",
    avatar: "💎",
    preview: "Канали расмӣ",
    time: "09:15",
    status: "канал",
    msgs: [
      { text: "Ба MY TELEGRAM хуш омадед!", mine: false, time: "09:15" }
    ]
  }
];

function renderChats(filter = "") {
  chatlist.innerHTML = "";

  const result = chats.filter(c =>
    c.name.toLowerCase().includes(filter.toLowerCase())
  );

  result.forEach(c => {
    const btn = document.createElement("button");
    btn.className = "chat" +
      (selectedChat?.id === c.id ? " active" : "");

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = c.avatar;

    const info = document.createElement("div");
    info.className = "chatinfo";

    const name = document.createElement("div");
    name.className = "chatname";
    name.textContent = c.name;

    const preview = document.createElement("div");
    preview.className = "preview";
    preview.textContent = c.preview;

    const time = document.createElement("div");
    time.className = "time";
    time.textContent = c.time;

    info.append(name, preview);
    btn.append(avatar, info, time);

    btn.onclick = () => openChat(c);
    chatlist.append(btn);
  });

  if (!result.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Чат ёфт нашуд";
    chatlist.append(empty);
  }
}

function renderMessages(c) {
  messages.innerHTML = "";

  const date = document.createElement("div");
  date.className = "date";
  date.textContent = "Имрӯз";
  messages.append(date);

  c.msgs.forEach(m => {
    const bubble = document.createElement("div");
    bubble.className = "message" + (m.mine ? " mine" : "");

    const text = document.createElement("div");
    text.textContent = m.text;

    const time = document.createElement("div");
    time.className = "msgtime";
    time.textContent = m.time;

    bubble.append(text, time);
    messages.append(bubble);
  });

  messages.scrollTop = messages.scrollHeight;
}

function openChat(c) {
  selectedChat = c;

  $("headName").textContent = c.name;
  $("headAvatar").textContent = c.avatar;
  $("headStatus").textContent = c.status;

  renderMessages(c);
  renderChats($("search").value);

  app.classList.add("showchat");
}

$("search").addEventListener("input", e => {
  renderChats(e.target.value);
});

$("composer").addEventListener("submit", e => {
  e.preventDefault();

  const input = $("messageInput");
  const text = input.value.trim();

  if (!text || !selectedChat) return;

  const now = new Date();
  const time = now.toLocaleTimeString("tg-TJ", {
    hour: "2-digit",
    minute: "2-digit"
  });

  selectedChat.msgs.push({
    text,
    mine: true,
    time
  });

  selectedChat.preview = text;
  selectedChat.time = time;

  input.value = "";

  renderMessages(selectedChat);
  renderChats($("search").value);
});

$("back").onclick = () => {
  app.classList.remove("showchat");
};

$("newChat").onclick = () => {
  const name = prompt("Номи чати нав:");

  if (!name || !name.trim()) return;

  const c = {
    id: Date.now(),
    name: name.trim(),
    avatar: "👤",
    preview: "Чати нав",
    time: "",
    status: "Чати нав",
    msgs: []
  };

  chats.unshift(c);
  renderChats();
  openChat(c);
};

renderChats();

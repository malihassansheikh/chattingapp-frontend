export const APP_NAME = "Ali Talks";

const RAW_URL =
  import.meta.env.VITE_SOCKET_URL ||
  "chattingappserver-production-f6c452c2.up.railway.app";

// Same server as before; just makes sure the URL always has a scheme.
export const SOCKET_URL = /^(https?|wss?):\/\//.test(RAW_URL)
  ? RAW_URL
  : /^(localhost|127\.)/.test(RAW_URL)
    ? `http://${RAW_URL}`
    : `https://${RAW_URL}`;

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

export const uid = () =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the app keeps working in memory */
  }
}

const GRADIENTS = [
  ["#8b5cf6", "#6d28d9"],
  ["#ec4899", "#be185d"],
  ["#06b6d4", "#0e7490"],
  ["#f59e0b", "#b45309"],
  ["#10b981", "#047857"],
  ["#6366f1", "#4338ca"],
  ["#f43f5e", "#be123c"],
  ["#14b8a6", "#0f766e"],
];

export function gradientFor(name = "") {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
}

export const initialOf = (name = "") => (name.trim()[0] || "?").toUpperCase();

export const formatTime = (ts) =>
  new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const dayStart = (ts) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export const dayKey = (ts) => dayStart(ts);

export function dayLabel(ts) {
  const diff = Math.round((dayStart(Date.now()) - dayStart(ts)) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return new Date(ts).toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: diff > 300 ? "numeric" : undefined,
  });
}

export function listTime(ts) {
  if (!ts) return "";
  const diff = Math.round((dayStart(Date.now()) - dayStart(ts)) / 86400000);
  if (diff === 0) return formatTime(ts);
  if (diff === 1) return "Yesterday";
  return new Date(ts).toLocaleDateString([], { day: "numeric", month: "short" });
}

export function previewText(msg, me) {
  if (!msg) return "";
  const who = msg.username === me ? "You" : msg.name || msg.username;
  const body =
    msg.type === "image"
      ? "📷 Photo"
      : msg.type === "video"
        ? "🎥 Video"
        : msg.text;
  return `${who}: ${body}`;
}

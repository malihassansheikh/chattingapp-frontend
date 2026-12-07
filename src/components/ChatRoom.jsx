import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Avatar from "./Avatar";
import TypingDots from "./TypingDots";
import { dayKey, dayLabel, formatTime, gradientFor } from "../utils";
import {
  ArrowDownIcon,
  BackIcon,
  CheckCheckIcon,
  CheckIcon,
  ClipIcon,
  CloseIcon,
  ImageOffIcon,
  MoreIcon,
  PhoneIcon,
  SendIcon,
  SmileIcon,
  VideoIcon,
} from "./icons";

const EMOJIS =
  "😀 😃 😄 😁 😆 😅 😂 🤣 🙂 😉 😊 😇 🥰 😍 🤩 😘 😋 😜 🤪 😎 🤓 🥳 😏 😒 😔 😢 😭 😤 😡 🤯 😱 🤔 🤗 🤫 🙄 😴 🤒 🥶 🥵 👍 👎 👏 🙌 🙏 💪 👋 🤝 ✌️ 🤞 👌 🫶 ❤️ 🧡 💛 💚 💙 💜 🖤 💔 🔥 ✨ ⭐ 🎉 🎂 🎁 💯 ✅ ❌ 👀 🌹 ☕ 🍕".split(" ");

const headBtn =
  "grid h-10 w-10 flex-none place-items-center rounded-xl text-slate-400 transition hover:bg-ink-700 hover:text-white active:scale-95";

// sent = one grey tick, delivered = two grey ticks, seen = two blue ticks
function Ticks({ state }) {
  if (state === "seen")
    return <CheckCheckIcon className="h-4 w-4 text-seen" aria-label="Seen" />;
  if (state === "delivered")
    return <CheckCheckIcon className="h-4 w-4 text-white/60" aria-label="Delivered" />;
  return <CheckIcon className="h-4 w-4 text-white/60" aria-label="Sent" />;
}

function MessageBody({ msg, onOpenImage }) {
  if (msg.type === "image" || msg.type === "video") {
    if (!msg.data) {
      return (
        <div className="flex items-center gap-2.5 px-2.5 py-2.5 text-[13px] text-slate-300">
          <ImageOffIcon />
          <span>{msg.type === "image" ? "Photo" : "Video"} not stored after reload</span>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-1.5">
        {msg.type === "image" ? (
          <button
            type="button"
            onClick={() => onOpenImage(msg.data)}
            className="block overflow-hidden rounded-xl"
          >
            <img
              src={msg.data}
              alt={msg.text || "Shared image"}
              className="block max-h-72 w-full bg-black object-cover transition duration-300 hover:scale-[1.02]"
            />
          </button>
        ) : (
          <video src={msg.data} controls className="block max-h-72 w-full rounded-xl bg-black" />
        )}
        {msg.text && <span className="px-2 text-[12.5px] opacity-80">{msg.text}</span>}
      </div>
    );
  }
  return <span className="whitespace-pre-wrap">{msg.text}</span>;
}

function statusLine(chat, connected) {
  if (!connected) return { text: "Connecting…", cls: "" };
  const t = chat.typingUsers;
  if (t.length) {
    const multi = chat.onlineUsers.length > 1 || t.length > 1;
    return {
      text: multi ? `${t.slice(0, 2).join(", ")} ${t.length > 1 ? "are" : "is"} typing...` : "typing...",
      cls: "typing",
    };
  }
  const o = chat.onlineUsers;
  if (o.length === 0) return { text: "Offline", cls: "" };
  if (o.length === 1) return { text: `${o[0].name} is online`, cls: "online" };
  const rest = o.length - 2;
  return {
    text: `${o[0].name}, ${o[1].name}${rest > 0 ? ` and ${rest} more` : ""} online`,
    cls: "online",
  };
}

export default function ChatRoom({
  chat,
  me,
  connected,
  onBack,
  onSend,
  onSendMedia,
  onTyping,
  onStopTyping,
  onLeave,
  notify,
  onCall,
  onJoinCall,
  activeCall,
  inCall,
}) {
  const [text, setText] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [atBottom, setAtBottom] = useState(true);
  const [newCount, setNewCount] = useState(0);

  const listRef = useRef(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const emojiRef = useRef(null);
  const menuRef = useRef(null);
  const nearRef = useRef(true);
  const prevLen = useRef(chat.messages.length);

  const messages = chat.messages;
  const status = statusLine(chat, connected);

  const scrollToBottom = useCallback((smooth = true) => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  useLayoutEffect(() => scrollToBottom(false), [scrollToBottom]);

  // auto-scroll on new messages (always for mine, only when near the bottom for others)
  useEffect(() => {
    const added = messages.length - prevLen.current;
    prevLen.current = messages.length;
    if (added <= 0) return;
    const last = messages[messages.length - 1];
    if (last.username === me || nearRef.current) scrollToBottom(true);
    else setNewCount((c) => c + added);
  }, [messages, me, scrollToBottom]);

  const typingKey = chat.typingUsers.join("|");
  useEffect(() => {
    if (typingKey && nearRef.current) scrollToBottom(true);
  }, [typingKey, scrollToBottom]);

  const onScroll = () => {
    const el = listRef.current;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    nearRef.current = near;
    setAtBottom(near);
    if (near) setNewCount(0);
  };

  // close popovers on outside click / Escape
  useEffect(() => {
    const onDown = (e) => {
      if (emojiOpen && !emojiRef.current?.contains(e.target)) setEmojiOpen(false);
      if (menuOpen && !menuRef.current?.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setEmojiOpen(false);
        setMenuOpen(false);
        setLightbox(null);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [emojiOpen, menuOpen]);

  useEffect(() => () => onStopTyping(), [onStopTyping]);

  const items = useMemo(() => {
    const out = [];
    let lastDay = null;
    messages.forEach((m, i) => {
      const day = dayKey(m.time);
      if (day !== lastDay) {
        out.push({ kind: "day", key: `d${day}`, label: dayLabel(m.time) });
        lastDay = day;
      }
      const prev = messages[i - 1];
      const next = messages[i + 1];
      const joins = (a, b) =>
        a && b && dayKey(a.time) === dayKey(b.time) && a.username === b.username &&
        Math.abs(b.time - a.time) < 5 * 60 * 1000;
      out.push({ kind: "msg", m, first: !joins(prev, m), last: !joins(m, next) });
    });
    return out;
  }, [messages]);

  const handleChange = (e) => {
    const v = e.target.value;
    setText(v);
    if (v.trim()) onTyping();
    else onStopTyping();
  };

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSend(text);
    setText("");
    onStopTyping();
    setEmojiOpen(false);
    inputRef.current?.focus();
  };

  const addEmoji = (emo) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    setText(text.slice(0, start) + emo + text.slice(end));
    onTyping();
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + emo.length, start + emo.length);
    });
  };

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const err = await onSendMedia(file);
    if (err) notify(err);
  };

  return (
    <section className="relative flex min-h-0 min-w-0 flex-col bg-ink-950 animate-slide md:animate-none">
      <header className="z-10 flex items-center gap-1.5 border-b border-ink-700 bg-ink-900/90 px-3 py-2.5 backdrop-blur md:px-4">
        <button onClick={onBack} aria-label="Back to chats" className={`${headBtn} md:hidden`}>
          <BackIcon />
        </button>
        <div className="mr-1.5">
          <Avatar
            name={chat.name}
            size={42}
            online={connected && chat.onlineUsers.length > 0}
            ring="ring-ink-900"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold leading-tight">{chat.name}</h2>
          <span
            className={`block truncate text-[13px] leading-tight ${
              status.cls === "online"
                ? "text-online"
                : status.cls === "typing"
                  ? "font-medium text-brand-300"
                  : "text-slate-400"
            }`}
          >
            {status.text}
          </span>
        </div>
        <button
          onClick={() => onCall("audio")}
          title="Voice call"
          aria-label="Voice call"
          className={headBtn}
        >
          <PhoneIcon />
        </button>
        <button
          onClick={() => onCall("video")}
          title="Video call"
          aria-label="Video call"
          className={headBtn}
        >
          <VideoIcon />
        </button>
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="More options"
            aria-expanded={menuOpen}
            className={headBtn}
          >
            <MoreIcon />
          </button>
          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-11 z-20 min-w-44 animate-fade rounded-xl border border-ink-500/60 bg-ink-700 p-1.5 shadow-2xl shadow-black/60"
            >
              <button
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  if (window.confirm(`Leave “${chat.name}”? Its local history will be removed.`)) onLeave();
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-400 transition hover:bg-white/5"
              >
                Leave chat
              </button>
            </div>
          )}
        </div>
      </header>

      {activeCall && !inCall && (
        <div className="z-10 flex animate-fade items-center gap-3 border-b border-ink-700 bg-brand-600/15 px-3 py-2.5 md:px-4">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-online/20 text-online">
            {activeCall.mode === "video" ? <VideoIcon className="h-[18px] w-[18px]" /> : <PhoneIcon className="h-[18px] w-[18px]" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-semibold leading-tight">
              {activeCall.mode === "video" ? "Video" : "Voice"} call in progress
            </p>
            <p className="truncate text-xs text-slate-400">Join to talk with the group</p>
          </div>
          <button
            onClick={onJoinCall}
            className="flex-none rounded-xl bg-online px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 active:scale-95"
          >
            Join
          </button>
        </div>
      )}

      <div
        ref={listRef}
        onScroll={onScroll}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-2 pt-4 sm:px-6 lg:px-10"
      >
        {messages.length === 0 && (
          <div className="m-auto text-center text-slate-400">
            <p>No messages in “{chat.name}” yet.</p>
            <p className="mt-1">Say hello 👋</p>
          </div>
        )}

        {items.map((it) => {
          if (it.kind === "day") {
            return (
              <div key={it.key} className="mb-2 mt-4 flex justify-center">
                <span className="rounded-full bg-ink-800 px-3 py-1 text-xs font-medium text-slate-400">
                  {it.label}
                </span>
              </div>
            );
          }
          const { m, first, last } = it;
          const own = m.username === me;
          const state = own
            ? chat.seenUpTo >= m.time
              ? "seen"
              : chat.deliveredUpTo >= m.time
                ? "delivered"
                : "sent"
            : null;
          const media = (m.type === "image" || m.type === "video") && m.data;
          const shape = own
            ? `rounded-br-md ${first ? "" : "rounded-tr-md"}`
            : `rounded-bl-md ${first ? "" : "rounded-tl-md"}`;
          return (
            <div
              key={m.id}
              className={`flex animate-pop items-end gap-2 ${own ? "justify-end" : ""} ${
                first ? "mt-3" : "mt-0.5"
              }`}
            >
              {!own && (
                <div className="w-[30px] flex-none">
                  {last && <Avatar name={m.name || m.username} size={30} ring="ring-ink-950" />}
                </div>
              )}
              <div
                className={`max-w-[82%] rounded-2xl shadow-sm sm:max-w-[68%] [overflow-wrap:anywhere] ${shape} ${
                  media ? "p-1.5" : "px-3 pb-1.5 pt-2"
                } ${
                  own
                    ? "bg-gradient-to-br from-brand-500 to-brand-700 text-white"
                    : "bg-ink-700 text-slate-100"
                }`}
              >
                {!own && first && (
                  <span
                    className={`mb-0.5 block text-[13px] font-semibold ${media ? "px-2 pt-1" : ""}`}
                    style={{ color: gradientFor(m.name || m.username)[0] }}
                  >
                    {m.name || m.username}
                  </span>
                )}
                <MessageBody msg={m} onOpenImage={setLightbox} />
                <span
                  className={`mt-1 flex items-center justify-end gap-1 text-[11px] leading-none ${
                    own ? "text-white/65" : "text-slate-400"
                  } ${media ? "px-2 pb-0.5" : ""}`}
                >
                  {formatTime(m.time)}
                  {own && <Ticks state={state} />}
                </span>
              </div>
            </div>
          );
        })}

        {chat.typingUsers.length > 0 && (
          <div className="mt-3 flex animate-pop items-end gap-2">
            <div className="w-[30px] flex-none" />
            <div
              className="rounded-2xl rounded-bl-md bg-ink-700 px-4 py-3"
              aria-label="Someone is typing"
            >
              <TypingDots />
            </div>
          </div>
        )}
      </div>

      {!atBottom && (
        <button
          onClick={() => scrollToBottom(true)}
          aria-label="Scroll to latest message"
          className="absolute bottom-24 right-4 z-10 grid h-11 w-11 animate-fade place-items-center rounded-full border border-ink-500/60 bg-ink-700 text-slate-100 shadow-xl shadow-black/50 transition hover:bg-ink-600 sm:right-6"
        >
          <ArrowDownIcon />
          {newCount > 0 && (
            <span className="absolute -right-1.5 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1.5 text-[11px] font-bold text-white">
              {newCount}
            </span>
          )}
        </button>
      )}

      <form
        onSubmit={submit}
        className="mx-3 mb-3 flex items-center gap-1 rounded-2xl border border-ink-600 bg-ink-850 p-1.5 transition focus-within:border-brand-500/60 focus-within:ring-4 focus-within:ring-brand-500/10 sm:mx-6"
      >
        <div className="relative" ref={emojiRef}>
          <button
            type="button"
            onClick={() => setEmojiOpen((o) => !o)}
            aria-label="Emoji"
            aria-expanded={emojiOpen}
            className={headBtn}
          >
            <SmileIcon />
          </button>
          {emojiOpen && (
            <div
              role="listbox"
              aria-label="Emoji picker"
              className="absolute bottom-12 left-0 z-20 grid max-h-60 w-[300px] max-w-[calc(100vw-32px)] animate-fade grid-cols-8 gap-0.5 overflow-y-auto rounded-2xl border border-ink-500/60 bg-ink-700 p-2.5 shadow-2xl shadow-black/60"
            >
              {EMOJIS.map((emo) => (
                <button
                  type="button"
                  key={emo}
                  onClick={() => addEmoji(emo)}
                  className="rounded-lg py-1 text-xl leading-tight transition hover:bg-white/10"
                >
                  {emo}
                </button>
              ))}
            </div>
          )}
        </div>

        <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={pickFile} />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          title="Send image or video"
          aria-label="Attach image or video"
          className={headBtn}
        >
          <ClipIcon />
        </button>

        <input
          ref={inputRef}
          type="text"
          placeholder="Type a message"
          value={text}
          onChange={handleChange}
          onBlur={onStopTyping}
          autoComplete="off"
          autoFocus
          className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-[15px] outline-none placeholder:text-slate-500"
        />

        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="Send message"
          className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-brand-600 text-white shadow-md shadow-brand-700/30 transition hover:bg-brand-500 active:scale-95 disabled:bg-ink-600 disabled:text-slate-500 disabled:shadow-none"
        >
          <SendIcon />
        </button>
      </form>

      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[70] grid animate-fade place-items-center bg-black/90 p-5"
        >
          <button
            aria-label="Close"
            onClick={() => setLightbox(null)}
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
          >
            <CloseIcon />
          </button>
          <img
            src={lightbox}
            alt="Full size"
            onClick={(e) => e.stopPropagation()}
            className="max-h-full max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </section>
  );
}

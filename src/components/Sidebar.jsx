import { useMemo, useState } from "react";
import Avatar from "./Avatar";
import Logo from "./Logo";
import TypingDots from "./TypingDots";
import { APP_NAME, listTime, previewText } from "../utils";
import { LogoutIcon, PlusIcon, SearchIcon } from "./icons";

export default function Sidebar({
  profile,
  chats,
  active,
  connected,
  onlineEveryone,
  onSelect,
  onNew,
  onLogout,
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const unreadChats = chats.filter((c) => c.unread > 0).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chats.filter((c) => {
      if (filter === "unread" && c.unread === 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.messages.some((m) => m.type === "text" && m.text?.toLowerCase().includes(q))
      );
    });
  }, [chats, query, filter]);

  return (
    <aside
      className={`${active ? "hidden md:flex" : "flex"} min-h-0 flex-col border-r border-ink-700 bg-ink-900`}
    >
      <header className="flex items-center gap-3 px-4 pb-3 pt-4">
        <Logo size={36} />
        <h1 className="flex-1 text-lg font-bold tracking-tight">{APP_NAME}</h1>
        <button
          onClick={onNew}
          title="New chat"
          aria-label="New chat"
          className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white shadow-md shadow-brand-700/30 transition hover:bg-brand-500 active:scale-95"
        >
          <PlusIcon />
        </button>
      </header>

      <div className="px-4">
        <label className="flex items-center gap-2.5 rounded-xl border border-transparent bg-ink-800 px-3.5 text-slate-500 transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15">
          <SearchIcon className="h-[18px] w-[18px]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats or messages"
            aria-label="Search chats"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-500"
          />
        </label>

        <div className="mt-3 flex gap-2">
          {[
            ["all", "All"],
            ["unread", unreadChats ? `Unread ${unreadChats}` : "Unread"],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={
                filter === key
                  ? "rounded-full bg-brand-600/20 px-3.5 py-1.5 text-xs font-semibold text-brand-300"
                  : "rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-400 transition hover:bg-ink-800 hover:text-slate-200"
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {onlineEveryone.length > 0 && !query && filter === "all" && (
        <div className="mt-3 border-b border-ink-700 px-4 pb-3" aria-label="Online now">
          <p className="mb-2 text-xs font-medium text-slate-500">Online now</p>
          <div className="flex gap-3.5 overflow-x-auto pb-1">
            {onlineEveryone.map((u) => (
              <div key={u.username} className="flex w-14 flex-none flex-col items-center gap-1.5">
                <Avatar name={u.name} size={44} online ring="ring-ink-900" />
                <span className="w-full truncate text-center text-xs text-slate-400">
                  {u.name.split(" ")[0]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {chats.length === 0 && (
          <div className="px-6 py-12 text-center">
            <p className="font-semibold">No chats yet</p>
            <p className="mb-4 mt-1 text-sm text-slate-400">Join a room to start talking.</p>
            <button
              onClick={onNew}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-500"
            >
              Join a room
            </button>
          </div>
        )}
        {chats.length > 0 && filtered.length === 0 && (
          <p className="px-6 py-12 text-center text-sm text-slate-400">
            {query ? `No chats match “${query}”.` : "You’re all caught up."}
          </p>
        )}

        {filtered.map((c) => {
          const typingNow = c.typingUsers.length > 0;
          const isActive = c.name === active;
          return (
            <button
              key={c.name}
              onClick={() => onSelect(c.name)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                isActive ? "bg-brand-600/15 ring-1 ring-brand-500/30" : "hover:bg-ink-800"
              }`}
            >
              <Avatar
                name={c.name}
                size={48}
                online={c.onlineUsers.length > 0}
                ring={isActive ? "ring-ink-800" : "ring-ink-900"}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">{c.name}</span>
                  <span
                    className={`flex-none text-xs ${
                      c.unread ? "font-semibold text-brand-300" : "text-slate-500"
                    }`}
                  >
                    {listTime(c.last?.time)}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <span
                    className={`truncate text-sm ${
                      typingNow ? "font-medium text-brand-300" : "text-slate-400"
                    }`}
                  >
                    {typingNow ? (
                      <span className="inline-flex items-center gap-2">
                        typing... <TypingDots />
                      </span>
                    ) : c.last ? (
                      previewText(c.last, profile.username)
                    ) : (
                      "No messages yet"
                    )}
                  </span>
                  {c.unread > 0 && (
                    <span className="grid h-5 min-w-5 flex-none place-items-center rounded-full bg-brand-600 px-1.5 text-[11px] font-bold text-white">
                      {c.unread > 99 ? "99+" : c.unread}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <footer className="flex items-center gap-3 border-t border-ink-700 px-4 py-3">
        <Avatar name={profile.name} size={38} online={connected} ring="ring-ink-900" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold">{profile.name}</p>
          <p className={`text-xs ${connected ? "text-online" : "text-amber-400"}`}>
            {connected ? "Connected" : "Connecting…"}
          </p>
        </div>
        <button
          onClick={onLogout}
          title="Sign out"
          aria-label="Sign out"
          className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-ink-700 hover:text-white"
        >
          <LogoutIcon />
        </button>
      </footer>
    </aside>
  );
}

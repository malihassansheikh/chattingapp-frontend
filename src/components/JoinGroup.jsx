import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "./icons";

// "New chat" dialog: join (or create) a room by name.
const JoinGroup = ({ onJoin, onClose }) => {
  const [room, setRoom] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = (e) => {
    e.preventDefault();
    if (!room.trim()) return;
    onJoin(room.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 grid animate-fade place-items-center bg-black/65 p-5 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <form
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-title"
        className="relative w-full max-w-[400px] animate-rise rounded-3xl border border-ink-600/70 bg-ink-850 p-6 shadow-2xl shadow-black/50"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3.5 top-3.5 grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-ink-600 hover:text-white"
        >
          <CloseIcon />
        </button>
        <h3 id="join-title" className="text-xl font-bold tracking-tight">
          Join a chat room
        </h3>
        <p className="mb-5 mt-1 text-sm text-slate-400">
          Everyone who joins the same room name ends up in the same chat. Room names are case-sensitive.
        </p>
        <label className="mb-4 block">
          <span className="mb-1.5 block text-xs font-medium text-slate-400">Room name</span>
          <input
            ref={ref}
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="e.g. friends"
            maxLength={40}
            className="w-full rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-3 text-sm outline-none transition placeholder:text-slate-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
          />
        </label>
        <button
          type="submit"
          disabled={!room.trim()}
          className="w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Join room
        </button>
      </form>
    </div>
  );
};

export default JoinGroup;

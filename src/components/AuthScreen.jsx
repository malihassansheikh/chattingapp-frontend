import { useState } from "react";
import { APP_NAME, loadJSON, saveJSON } from "../utils";
import Logo from "./Logo";
import TypingDots from "./TypingDots";
import { CheckCheckIcon } from "./icons";

const USERNAME_RE = /^[a-zA-Z0-9_.-]{2,20}$/;

const FEATURES = [
  "Join any room by name and chat in real time",
  "See who is online, who is typing and who has read your message",
  "Share photos and videos right in the conversation",
];

const inputCls =
  "w-full rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15";

export default function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");

  const switchMode = (m) => {
    setMode(m);
    setError("");
  };

  const submit = (e) => {
    e.preventDefault();
    const u = username.trim();
    if (!USERNAME_RE.test(u)) {
      setError("Username must be 2–20 characters: letters, numbers, . _ -");
      return;
    }
    const profiles = loadJSON("chat:profiles", {});
    let displayName;
    if (mode === "signup") {
      displayName = name.trim();
      if (!displayName) {
        setError("Enter the name people will see.");
        return;
      }
      profiles[u] = { name: displayName };
      saveJSON("chat:profiles", profiles);
    } else {
      displayName = profiles[u]?.name || u;
    }
    const profile = { username: u, name: displayName };
    saveJSON("chat:session", profile);
    onAuth(profile);
  };

  return (
    <div className="grid h-dvh grid-cols-1 overflow-y-auto bg-ink-950 lg:grid-cols-[1.1fr_1fr]">
      {/* brand panel */}
      <section className="relative hidden flex-col justify-center overflow-hidden border-r border-ink-700 bg-gradient-to-br from-ink-800 via-ink-900 to-ink-950 px-16 py-14 lg:flex">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-600/20 blur-3xl" />
        <div className="relative max-w-md">
          <div className="flex items-center gap-3">
            <Logo size={44} />
            <span className="text-xl font-semibold tracking-tight">{APP_NAME}</span>
          </div>
          <h1 className="mt-10 text-4xl font-bold leading-tight tracking-tight">
            Conversations that stay in sync.
          </h1>
          <ul className="mt-6 space-y-3 text-[15px] text-slate-400">
            {FEATURES.map((f) => (
              <li key={f} className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 flex-none rounded-full bg-brand-400" />
                {f}
              </li>
            ))}
          </ul>

          <div className="mt-10 flex max-w-xs flex-col gap-1.5 rounded-2xl border border-ink-600/70 bg-ink-900/60 p-4">
            <div className="w-fit rounded-2xl rounded-bl-md bg-ink-700 px-3.5 py-2 text-sm">
              Is the report ready?
            </div>
            <div className="ml-auto w-fit rounded-2xl rounded-br-md bg-gradient-to-br from-brand-500 to-brand-700 px-3.5 py-2 text-sm">
              Sending it now
              <span className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-white/65">
                9:41 <CheckCheckIcon className="h-4 w-4 text-seen" />
              </span>
            </div>
            <div className="w-fit rounded-2xl rounded-bl-md bg-ink-700 px-4 py-3">
              <TypingDots />
            </div>
          </div>
        </div>
      </section>

      {/* form */}
      <section className="grid place-items-center px-5 py-10">
        <form
          onSubmit={submit}
          noValidate
          className="w-full max-w-[400px] animate-rise rounded-3xl border border-ink-600/70 bg-ink-850 p-7 shadow-2xl shadow-black/40"
        >
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <Logo size={38} />
            <span className="text-lg font-semibold tracking-tight">{APP_NAME}</span>
          </div>

          <h2 className="text-2xl font-bold tracking-tight">
            {mode === "login" ? "Welcome back" : "Create your profile"}
          </h2>
          <p className="mb-6 mt-1 text-sm text-slate-400">
            {mode === "login"
              ? "Sign in with your username to open your chats."
              : "Choose a display name and a username to get started."}
          </p>

          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-ink-800 p-1" role="tablist">
            {[
              ["login", "Login"],
              ["signup", "Sign up"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                onClick={() => switchMode(key)}
                className={
                  mode === key
                    ? "rounded-lg bg-ink-600 py-2 text-sm font-semibold text-white shadow"
                    : "rounded-lg py-2 text-sm font-semibold text-slate-400 transition hover:text-slate-200"
                }
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "signup" && (
            <label className="mb-4 block">
              <span className="mb-1.5 block text-xs font-medium text-slate-400">Display name</span>
              <input
                className={inputCls}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ali Hassan"
                maxLength={30}
                autoComplete="name"
              />
            </label>
          )}

          <label className="mb-4 block">
            <span className="mb-1.5 block text-xs font-medium text-slate-400">Username</span>
            <input
              className={inputCls}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. ali_hassan"
              maxLength={20}
              autoComplete="username"
              autoCapitalize="none"
              autoFocus
            />
          </label>

          {error && (
            <p className="mb-3 text-sm text-red-400" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-700/30 transition hover:bg-brand-500 active:scale-[0.99]"
          >
            {mode === "login" ? "Sign in" : "Create profile"}
          </button>

          <p className="mt-5 text-center text-sm text-slate-400">
            {mode === "login" ? "New here?" : "Already have a profile?"}{" "}
            <button
              type="button"
              className="font-semibold text-brand-300 hover:underline"
              onClick={() => switchMode(mode === "login" ? "signup" : "login")}
            >
              {mode === "login" ? "Sign up" : "Login"}
            </button>
          </p>
          <p className="mt-2 text-center text-xs text-slate-500">Your profile is saved on this device.</p>
        </form>
      </section>
    </div>
  );
}

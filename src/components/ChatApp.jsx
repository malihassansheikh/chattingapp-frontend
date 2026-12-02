import { useCallback, useEffect, useRef, useState } from "react";
import Sidebar from "./Sidebar";
import ChatRoom from "./ChatRoom";
import JoinGroup from "./JoinGroup";
import Logo from "./Logo";
import useChat from "../hooks/useChat";
import { APP_NAME } from "../utils";

export default function ChatApp({ profile, onLogout }) {
  const chat = useChat(profile);
  const [showJoin, setShowJoin] = useState(false);
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const current = chat.chats.find((c) => c.name === chat.active);
  const { stopTyping, notifyTyping, sendText, sendMedia, leaveRoom } = chat;
  const roomName = current?.name;

  const handleStop = useCallback(() => roomName && stopTyping(roomName), [roomName, stopTyping]);

  return (
    <div className="mx-auto grid h-dvh w-full max-w-[1440px] grid-cols-1 overflow-hidden bg-ink-900 md:grid-cols-[320px_minmax(0,1fr)] lg:grid-cols-[370px_minmax(0,1fr)] xl:my-5 xl:h-[min(900px,calc(100dvh-40px))] xl:rounded-2xl xl:border xl:border-ink-600/70 xl:shadow-2xl xl:shadow-black/50">
      <Sidebar
        profile={profile}
        chats={chat.chats}
        active={chat.active}
        connected={chat.connected}
        onlineEveryone={chat.onlineEveryone}
        onSelect={chat.setActive}
        onNew={() => setShowJoin(true)}
        onLogout={onLogout}
      />

      {current ? (
        <ChatRoom
          key={current.name}
          chat={current}
          me={profile.username}
          connected={chat.connected}
          onBack={() => chat.setActive(null)}
          onSend={(t) => sendText(current.name, t)}
          onSendMedia={(f) => sendMedia(current.name, f)}
          onTyping={() => notifyTyping(current.name)}
          onStopTyping={handleStop}
          onLeave={() => leaveRoom(current.name)}
          notify={notify}
        />
      ) : (
        <section className="hidden flex-col items-center justify-center bg-ink-950 p-6 text-center md:flex">
          <Logo size={72} />
          <h2 className="mt-6 text-2xl font-bold tracking-tight">{APP_NAME} for the web</h2>
          <p className="mb-5 mt-2 max-w-sm text-slate-400">
            Select a chat from the list, or join a room to start talking.
          </p>
          <button
            onClick={() => setShowJoin(true)}
            className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-500"
          >
            Join a room
          </button>
        </section>
      )}

      {showJoin && (
        <JoinGroup
          onClose={() => setShowJoin(false)}
          onJoin={(name) => {
            chat.joinRoom(name);
            setShowJoin(false);
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-7 left-1/2 z-[60] animate-toast rounded-xl border border-ink-500/60 bg-ink-700 px-4 py-2.5 text-sm shadow-2xl shadow-black/60"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import Avatar from "./Avatar";
import { FlipCameraIcon, MicIcon, MicOffIcon, PhoneIcon, VideoIcon, VideoOffIcon } from "./icons";
import { formatDuration } from "../utils";

/*
  Everything you see during a call:
   - the full-screen "incoming call" sheet
   - the full-screen call (remote tiles, my own small preview, controls)
  Both fill the whole screen on phones (dvh + safe-area padding for notches and
  the home bar) and sit centered / larger on desktop.
*/

const safeTop = { paddingTop: "max(14px, env(safe-area-inset-top))" };
const safeBottom = { paddingBottom: "max(22px, env(safe-area-inset-bottom))" };

const roundBtn =
  "grid h-14 w-14 flex-none place-items-center rounded-full backdrop-blur transition active:scale-95 sm:h-16 sm:w-16";

// ----------------------------------------------------------- media elements --
function RemoteTile({ peer, mode, className = "" }) {
  const ref = useRef(null);
  const [blocked, setBlocked] = useState(false);
  const isVideo = mode === "video";
  const showVideo = isVideo && peer.video && peer.videoTracks > 0;

  // (re)attach the stream whenever a track is added, then start playback
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== peer.stream) el.srcObject = peer.stream;
    el.play().then(
      () => setBlocked(false),
      () => setBlocked(true), // the browser wants a tap before it plays sound
    );
  }, [peer.stream, peer.tracks]);

  const note =
    peer.connection === "reconnecting"
      ? "Reconnecting…"
      : peer.connection === "failed"
        ? "Connection lost"
        : peer.tracks === 0
          ? "Connecting…"
          : null;

  return (
    <div className={`relative overflow-hidden bg-ink-800 ${className}`}>
      {isVideo ? (
        <video
          ref={ref}
          autoPlay
          playsInline
          className={`absolute inset-0 h-full w-full object-cover transition-opacity ${
            showVideo ? "opacity-100" : "opacity-0"
          }`}
        />
      ) : (
        <audio ref={ref} autoPlay />
      )}

      {!showVideo && (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-b from-ink-700 to-ink-850">
          <Avatar name={peer.name} size={96} ring="ring-ink-800" />
        </div>
      )}

      <div className="absolute bottom-3 left-3 flex max-w-[80%] items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[13px] font-medium backdrop-blur">
        {!peer.audio && <MicOffIcon className="h-3.5 w-3.5 text-red-400" />}
        <span className="truncate">{peer.name}</span>
      </div>

      {note && (
        <div className="absolute inset-x-0 top-1/2 mt-16 text-center text-[13px] text-white/70">{note}</div>
      )}

      {blocked && (
        <button
          type="button"
          onClick={() => ref.current?.play().then(() => setBlocked(false), () => {})}
          className="absolute inset-0 grid place-items-center bg-black/60 text-sm font-semibold"
        >
          Tap to enable sound
        </button>
      )}
    </div>
  );
}

function LocalVideo({ stream, mirror, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      muted
      playsInline
      className={`object-cover ${className}`}
      style={mirror ? { transform: "scaleX(-1)" } : undefined}
    />
  );
}

// ------------------------------------------------------------- incoming call --
function Incoming({ incoming, onAccept, onDecline }) {
  const video = incoming.mode === "video";
  return (
    <div
      role="alertdialog"
      aria-label="Incoming call"
      className="fixed inset-0 z-[80] flex h-dvh animate-fade flex-col items-center justify-between bg-gradient-to-b from-ink-800 via-ink-900 to-ink-950 px-6 text-center"
      style={{ ...safeTop, ...safeBottom }}
    >
      <p className="mt-4 text-sm font-medium uppercase tracking-widest text-slate-400">
        Incoming {video ? "video" : "voice"} call
      </p>

      <div className="flex flex-col items-center">
        <span className="rounded-full animate-callring">
          <Avatar name={incoming.room} size={124} ring="ring-ink-900" />
        </span>
        <h2 className="mt-8 max-w-full truncate text-2xl font-bold tracking-tight sm:text-3xl">
          {incoming.room}
        </h2>
        <p className="mt-2 max-w-full truncate text-slate-400">
          {incoming.from.name || incoming.from.username} is calling…
        </p>
      </div>

      <div className="mb-4 flex w-full max-w-xs items-start justify-around">
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={onDecline}
            aria-label="Decline call"
            className="grid h-[68px] w-[68px] place-items-center rounded-full bg-red-500 text-white shadow-lg shadow-red-900/40 transition hover:bg-red-400 active:scale-95"
          >
            <PhoneIcon className="h-7 w-7 rotate-[135deg]" />
          </button>
          <span className="text-sm text-slate-400">Decline</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={onAccept}
            aria-label="Accept call"
            autoFocus
            className="grid h-[68px] w-[68px] animate-pulse place-items-center rounded-full bg-online text-white shadow-lg shadow-green-900/40 transition hover:brightness-110 active:scale-95"
          >
            {video ? <VideoIcon className="h-7 w-7" /> : <PhoneIcon className="h-7 w-7" />}
          </button>
          <span className="text-sm text-slate-400">Accept</span>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------- active call --
function useNow(active) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function statusText(call, peers, connectedAt, now) {
  if (peers.length === 0) return call.initiator ? "Ringing…" : "Connecting…";
  if (peers.some((p) => p.connection === "reconnecting")) return "Reconnecting…";
  if (!connectedAt) return "Connecting…";
  return formatDuration(now - connectedAt);
}

const gridFor = (n) => {
  if (n <= 1) return "grid-cols-1 grid-rows-1";
  if (n === 2) return "grid-cols-1 grid-rows-2 landscape:grid-cols-2 landscape:grid-rows-1";
  return "grid-cols-2 grid-rows-2";
};

function Active({ api }) {
  const {
    call, peers, localStream, muted, cameraOff, hasVideo, facing, canFlip, connectedAt,
    toggleMute, toggleCamera, flipCamera, hangUp,
  } = api;
  const now = useNow(connectedAt != null);
  const isVideo = call.mode === "video";
  const waiting = peers.length === 0;
  const selfFull = isVideo && hasVideo && waiting; // alone: my camera is the background
  const status = statusText(call, peers, connectedAt, now);

  return (
    <div className="fixed inset-0 z-[80] flex h-dvh animate-fade flex-col bg-ink-950 text-white">
      {/* stage (ends above the control bar so labels never hide behind it) */}
      <div
        className="absolute inset-x-0 top-0"
        style={{ bottom: "calc(max(22px, env(safe-area-inset-bottom)) + 76px)" }}
      >
        {waiting ? (
          selfFull ? (
            <>
              <LocalVideo
                stream={localStream}
                mirror={facing === "user"}
                className={`h-full w-full ${cameraOff ? "opacity-0" : ""}`}
              />
              <div className="absolute inset-0 bg-black/35" />
            </>
          ) : (
            <div className="h-full w-full bg-gradient-to-b from-ink-800 via-ink-900 to-ink-950" />
          )
        ) : (
          <div className={`grid h-full w-full gap-0.5 bg-ink-950 ${gridFor(peers.length)}`}>
            {peers.map((p, i) => (
              <RemoteTile
                key={p.id}
                peer={p}
                mode={call.mode}
                className={peers.length === 3 && i === 2 ? "col-span-2" : ""}
              />
            ))}
          </div>
        )}
      </div>

      {waiting && (
        <div className="relative z-[1] m-auto flex flex-col items-center px-6 text-center">
          <span className="rounded-full animate-callring">
            <Avatar name={call.room} size={112} ring="ring-ink-900" />
          </span>
          <h2 className="mt-7 max-w-full truncate text-2xl font-bold tracking-tight">{call.room}</h2>
          <p className="mt-1.5 text-slate-300">{status}</p>
        </div>
      )}

      {/* top bar */}
      <header
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 bg-gradient-to-b from-black/60 to-transparent px-4 pb-8"
        style={safeTop}
      >
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold leading-tight">{call.room}</h2>
          <p className="mt-0.5 text-[13px] tabular-nums text-white/75">
            {isVideo ? "Video call" : "Voice call"} · {status}
          </p>
        </div>
        <span className="rounded-full bg-black/40 px-2.5 py-1 text-xs font-medium text-white/80 backdrop-blur">
          {peers.length + 1} in call
        </span>
      </header>

      {/* my own preview */}
      {isVideo && hasVideo && !selfFull && (
        <div
          className="absolute right-3 z-10 h-36 w-24 overflow-hidden rounded-2xl border border-white/20 bg-ink-800 shadow-xl shadow-black/50 sm:right-5 sm:h-48 sm:w-36"
          style={{ top: "calc(env(safe-area-inset-top, 0px) + 68px)" }}
        >
          <LocalVideo
            stream={localStream}
            mirror={facing === "user"}
            className={`h-full w-full ${cameraOff ? "opacity-0" : ""}`}
          />
          {cameraOff && (
            <div className="absolute inset-0 grid place-items-center text-white/60">
              <VideoOffIcon className="h-6 w-6" />
            </div>
          )}
        </div>
      )}

      {/* controls */}
      <div
        className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-center gap-4 bg-ink-950 px-4 pt-3 sm:gap-6"
        style={safeBottom}
      >
        <button
          onClick={toggleMute}
          aria-label={muted ? "Unmute microphone" : "Mute microphone"}
          aria-pressed={muted}
          className={`${roundBtn} ${muted ? "bg-white text-ink-900" : "bg-white/15 text-white hover:bg-white/25"}`}
        >
          {muted ? <MicOffIcon className="h-6 w-6" /> : <MicIcon className="h-6 w-6" />}
        </button>

        {isVideo && hasVideo && (
          <button
            onClick={toggleCamera}
            aria-label={cameraOff ? "Turn camera on" : "Turn camera off"}
            aria-pressed={cameraOff}
            className={`${roundBtn} ${cameraOff ? "bg-white text-ink-900" : "bg-white/15 text-white hover:bg-white/25"}`}
          >
            {cameraOff ? <VideoOffIcon className="h-6 w-6" /> : <VideoIcon className="h-6 w-6" />}
          </button>
        )}

        {isVideo && hasVideo && canFlip && (
          <button
            onClick={flipCamera}
            aria-label="Switch camera"
            className={`${roundBtn} bg-white/15 text-white hover:bg-white/25`}
          >
            <FlipCameraIcon className="h-6 w-6" />
          </button>
        )}

        <button
          onClick={hangUp}
          aria-label="End call"
          className={`${roundBtn} bg-red-500 text-white shadow-lg shadow-red-900/40 hover:bg-red-400`}
        >
          <PhoneIcon className="h-7 w-7 rotate-[135deg]" />
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------- export --
export default function CallScreen({ api }) {
  if (api.call) return <Active api={api} />;
  if (api.incoming) {
    return (
      <Incoming
        incoming={api.incoming}
        onAccept={api.acceptIncoming}
        onDecline={api.declineIncoming}
      />
    );
  }
  return null;
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ICE_SERVERS } from "../utils";

/*
  Audio / video calls over WebRTC.

  Media goes straight between the devices (through a TURN relay only when a
  direct path is impossible). The backend only relays small "signaling"
  messages (call:* socket events): who is in the call, plus the WebRTC
  offers / answers / ICE candidates.

  Group calls are a mesh: everybody holds one connection to everybody else, so
  keep them small (the server allows 4 people). The person who JOINS a call
  sends the offers to the people already in it, so two offers never cross.
*/

const RING_MS = 45000; // how long an incoming call rings on screen
const ACK_MS = 8000; // how long we wait for the server to answer

// ---------------------------------------------------------------- ringtone --
// Generated with Web Audio, so no sound files are needed.
function createRinger() {
  let ctx = null;
  let timer = null;

  const beep = (freqs, dur, at = 0) => {
    if (!ctx) return;
    const t0 = ctx.currentTime + at;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.16, t0 + 0.03);
    gain.gain.setValueAtTime(0.16, t0 + dur - 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    gain.connect(ctx.destination);
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      osc.connect(gain);
      osc.start(t0);
      osc.stop(t0 + dur);
    });
  };

  const stop = () => {
    clearInterval(timer);
    timer = null;
    try {
      navigator.vibrate?.(0);
    } catch {
      /* not supported */
    }
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  };

  const start = (kind) => {
    stop();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      ctx.resume?.();
    } catch {
      ctx = null;
    }
    const incoming = kind === "incoming";
    const play = () => {
      if (incoming) {
        beep([440, 480], 0.4, 0);
        beep([440, 480], 0.4, 0.55);
        try {
          navigator.vibrate?.([350, 200, 350]);
        } catch {
          /* not supported */
        }
      } else {
        beep([425], 0.9, 0); // soft "ringing" tone for the caller
      }
    };
    play();
    timer = setInterval(play, incoming ? 2600 : 3200);
  };

  return { start, stop };
}

// ------------------------------------------------------------------ helpers --
const mediaErrorText = (err) => {
  switch (err?.name) {
    case "Unsupported":
      return "Calls need a secure (https) connection and a modern browser.";
    case "NotAllowedError":
    case "SecurityError":
      return "Allow microphone / camera access in your browser to make calls.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No microphone or camera was found on this device.";
    case "NotReadableError":
    case "TrackStartError":
      return "Your microphone or camera is being used by another app.";
    default:
      return "Could not access your microphone or camera.";
  }
};

const serverErrorText = {
  "not-in-room": "You are not in that room.",
  "already-in-call": "You are already in a call.",
  "no-call": "That call has already ended.",
  full: "This call is full (4 people maximum).",
  timeout: "The server did not respond. Make sure the latest backend is deployed.",
};

const endedText = {
  declined: "Call declined",
  "no-answer": "No answer",
  ended: "Call ended",
};

// Ask for the microphone (+ camera for video calls). If the camera is the only
// thing that fails, carry on with voice only.
async function getLocalMedia(mode, facing = "user") {
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia || !window.RTCPeerConnection) {
    throw Object.assign(new Error("Unsupported"), { name: "Unsupported" });
  }
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  if (mode !== "video") {
    return { stream: await md.getUserMedia({ audio, video: false }), videoFailed: false };
  }
  try {
    const stream = await md.getUserMedia({
      audio,
      video: {
        facingMode: facing,
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30, max: 30 },
      },
    });
    return { stream, videoFailed: false };
  } catch {
    return { stream: await md.getUserMedia({ audio, video: false }), videoFailed: true };
  }
}

// emit with an acknowledgement, but never wait forever
function emitAck(socket, event, payload) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ ok: false, error: "timeout" }), ACK_MS);
    socket.emit(event, payload, (res) => {
      clearTimeout(timer);
      resolve(res || { ok: false, error: "timeout" });
    });
  });
}

// ------------------------------------------------------------------- hook ---
export default function useCall({ socket, connected, me, myName, rooms, notify }) {
  const [call, setCall] = useState(null); // { room, mode, startedAt, initiator }
  const [incoming, setIncoming] = useState(null); // { room, mode, from, startedAt }
  const [activeCalls, setActiveCalls] = useState({}); // room -> { mode, startedAt }
  const [peers, setPeers] = useState([]);
  const [localStream, setLocalStream] = useState(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [hasVideo, setHasVideo] = useState(false);
  const [facing, setFacing] = useState("user");
  const [canFlip, setCanFlip] = useState(false);
  const [connectedAt, setConnectedAt] = useState(null);

  const callRef = useRef(null);
  const incomingRef = useRef(null);
  const peersRef = useRef(new Map());
  const localRef = useRef(null);
  const busyRef = useRef(false);
  const flipBusyRef = useRef(false);
  const wakeRef = useRef(null);
  const incomingTimer = useRef(null);
  const ringer = useMemo(() => createRinger(), []);
  const roomsKey = rooms.join("\n");

  // ---- small utilities ----------------------------------------------------
  const syncPeers = useCallback(() => {
    setPeers(
      [...peersRef.current.values()].map((r) => ({
        id: r.id,
        username: r.username,
        name: r.name,
        stream: r.stream,
        tracks: r.stream.getTracks().length,
        videoTracks: r.stream.getVideoTracks().length,
        connection: r.connection,
        audio: r.audio,
        video: r.video,
      })),
    );
  }, []);

  const setActive = useCallback((room, info) => {
    setActiveCalls((prev) => {
      if (!info) {
        if (!(room in prev)) return prev;
        const next = { ...prev };
        delete next[room];
        return next;
      }
      return { ...prev, [room]: { mode: info.mode, startedAt: info.startedAt } };
    });
  }, []);

  const clearIncoming = useCallback(() => {
    clearTimeout(incomingTimer.current);
    incomingRef.current = null;
    setIncoming(null);
    ringer.stop();
  }, [ringer]);

  const acquireWake = useCallback(async () => {
    try {
      if (navigator.wakeLock && (!wakeRef.current || wakeRef.current.released)) {
        wakeRef.current = await navigator.wakeLock.request("screen");
      }
    } catch {
      /* optional nicety */
    }
  }, []);

  const releaseWake = useCallback(() => {
    wakeRef.current?.release?.().catch(() => {});
    wakeRef.current = null;
  }, []);

  // closes everything that belongs to the current call
  const teardown = useCallback(() => {
    peersRef.current.forEach((r) => {
      clearTimeout(r.timer);
      if (r.pc) {
        r.pc.onicecandidate = null;
        r.pc.ontrack = null;
        r.pc.onconnectionstatechange = null;
        r.pc.close();
      }
    });
    peersRef.current.clear();
    localRef.current?.getTracks().forEach((t) => t.stop());
    localRef.current = null;
    callRef.current = null;
    ringer.stop();
    releaseWake();
    setCall(null);
    setPeers([]);
    setLocalStream(null);
    setMuted(false);
    setCameraOff(false);
    setHasVideo(false);
    setFacing("user");
    setCanFlip(false);
    setConnectedAt(null);
  }, [ringer, releaseWake]);

  const sendSignal = useCallback(
    (to, data) => {
      const c = callRef.current;
      if (c && socket) socket.emit("call:signal", { room: c.room, to, data });
    },
    [socket],
  );

  // tell the others whether my mic / camera are on
  const broadcastState = useCallback(() => {
    const c = callRef.current;
    const l = localRef.current;
    if (!c || !l || !socket) return;
    socket.emit("call:state", {
      room: c.room,
      audio: l.getAudioTracks().some((t) => t.enabled),
      video: l.getVideoTracks().some((t) => t.enabled),
    });
  }, [socket]);

  // ---- peers (one RTCPeerConnection per other person) -----------------------
  const ensurePeer = useCallback((info) => {
    let r = peersRef.current.get(info.id);
    if (!r) {
      r = {
        id: info.id,
        username: info.username || "",
        name: info.name || info.username || "Participant",
        pc: null,
        stream: new MediaStream(),
        pending: [], // ICE candidates that arrived before the offer/answer
        polite: true, // the person who answers gives way if both offer at once
        making: false,
        restarts: 0,
        timer: null,
        connection: "connecting",
        audio: true,
        video: callRef.current?.mode === "video",
      };
      peersRef.current.set(info.id, r);
    } else {
      if (info.name) r.name = info.name;
      if (info.username) r.username = info.username;
    }
    return r;
  }, []);

  const createPC = useCallback(
    (r) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      r.pc = pc;

      // try to repair a broken path (wifi -> mobile data, short drop, ...)
      const restartIce = async () => {
        if (r.pc !== pc || pc.signalingState !== "stable") return;
        if (r.restarts >= 3) {
          r.connection = "failed";
          syncPeers();
          return;
        }
        r.restarts += 1;
        r.making = true;
        try {
          await pc.setLocalDescription(await pc.createOffer({ iceRestart: true }));
          sendSignal(r.id, { type: "offer", sdp: pc.localDescription.sdp });
        } catch (err) {
          console.warn("ICE restart failed", err);
        } finally {
          r.making = false;
        }
      };

      pc.onicecandidate = (e) => {
        if (e.candidate) sendSignal(r.id, { type: "candidate", candidate: e.candidate.toJSON() });
      };
      pc.ontrack = (e) => {
        if (!r.stream.getTracks().includes(e.track)) r.stream.addTrack(e.track);
        syncPeers();
      };
      pc.onconnectionstatechange = () => {
        clearTimeout(r.timer);
        const s = pc.connectionState;
        if (s === "connected") {
          r.connection = "connected";
          r.restarts = 0;
          setConnectedAt((t) => t ?? Date.now());
        } else if (s === "disconnected") {
          r.connection = "reconnecting";
          r.timer = setTimeout(restartIce, 4000);
        } else if (s === "failed") {
          r.connection = "reconnecting";
          restartIce();
        } else if (s === "connecting") {
          if (r.connection !== "connected") r.connection = "connecting";
        }
        syncPeers();
      };
      return pc;
    },
    [sendSignal, syncPeers],
  );

  const addLocalTracks = useCallback((r) => {
    const l = localRef.current;
    if (l) l.getTracks().forEach((t) => r.pc.addTrack(t, l));
  }, []);

  const flushPending = useCallback(async (r) => {
    const queued = r.pending.splice(0);
    for (const cand of queued) {
      try {
        await r.pc.addIceCandidate(cand);
      } catch (err) {
        console.warn("addIceCandidate failed", err);
      }
    }
  }, []);

  // I joined: send an offer to somebody who is already in the call
  const callPeer = useCallback(
    async (r) => {
      const pc = r.pc || createPC(r);
      r.polite = false;
      addLocalTracks(r);
      // no camera of my own, but still want to see theirs
      if (callRef.current?.mode === "video" && !localRef.current?.getVideoTracks().length) {
        pc.addTransceiver("video", { direction: "recvonly" });
      }
      r.making = true;
      try {
        await pc.setLocalDescription(await pc.createOffer());
        sendSignal(r.id, { type: "offer", sdp: pc.localDescription.sdp });
      } catch (err) {
        console.warn("createOffer failed", err);
      } finally {
        r.making = false;
      }
    },
    [createPC, addLocalTracks, sendSignal],
  );

  const handleSignal = useCallback(
    async ({ room, from, data }) => {
      const c = callRef.current;
      if (!c || c.room !== room || !data) return;
      const r = ensurePeer({ id: from });
      try {
        if (data.type === "offer") {
          const pc = r.pc || createPC(r);
          const collision = r.making || pc.signalingState !== "stable";
          if (collision && !r.polite) return; // we both offered: my offer wins
          await pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
          await flushPending(r);
          // first negotiation: attach my tracks to the lines of their offer
          if (!pc.getSenders().some((s) => s.track)) addLocalTracks(r);
          await pc.setLocalDescription(await pc.createAnswer());
          sendSignal(from, { type: "answer", sdp: pc.localDescription.sdp });
        } else if (data.type === "answer") {
          if (r.pc?.signalingState === "have-local-offer") {
            await r.pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
            await flushPending(r);
          }
        } else if (data.type === "candidate" && data.candidate) {
          if (r.pc?.remoteDescription) {
            await r.pc.addIceCandidate(data.candidate).catch(() => {});
          } else {
            r.pending.push(data.candidate);
          }
        }
      } catch (err) {
        console.warn("call signal error", err);
      }
    },
    [ensurePeer, createPC, flushPending, addLocalTracks, sendSignal],
  );

  const removePeer = useCallback(
    (id) => {
      const r = peersRef.current.get(id);
      if (!r) return null;
      clearTimeout(r.timer);
      r.pc?.close();
      peersRef.current.delete(id);
      syncPeers();
      return r;
    },
    [syncPeers],
  );

  // ---- local media ----------------------------------------------------------
  const attachLocal = useCallback(
    (stream, mode) => {
      localRef.current = stream;
      setLocalStream(stream);
      setHasVideo(stream.getVideoTracks().length > 0);
      setMuted(false);
      setCameraOff(false);
      setFacing("user");
      setCanFlip(false);
      if (mode === "video") {
        navigator.mediaDevices
          .enumerateDevices()
          .then((d) => setCanFlip(d.filter((x) => x.kind === "videoinput").length > 1))
          .catch(() => {});
      }
      acquireWake();
    },
    [acquireWake],
  );

  // ---- actions ----------------------------------------------------------------
  const startCall = useCallback(
    async (room, mode) => {
      if (!socket || !connected) return notify("You are offline. Reconnecting…");
      if (callRef.current || incomingRef.current || busyRef.current) {
        return notify("You are already in a call.");
      }
      busyRef.current = true;
      try {
        let media;
        try {
          media = await getLocalMedia(mode);
        } catch (err) {
          return notify(mediaErrorText(err));
        }
        const { stream, videoFailed } = media;
        const finalMode = stream.getVideoTracks().length ? "video" : "audio";
        if (videoFailed) notify("Camera not available. Starting a voice call instead.");

        const ack = await emitAck(socket, "call:start", {
          room,
          mode: finalMode,
          username: me,
          name: myName,
        });
        if (!ack.ok) {
          stream.getTracks().forEach((t) => t.stop());
          if (ack.error === "already-active") {
            setActive(room, ack.call);
            return notify("A call is already running in this room. Tap Join.");
          }
          return notify(serverErrorText[ack.error] || "Could not start the call.");
        }

        const info = { room, mode: finalMode, startedAt: ack.call.startedAt, initiator: true };
        callRef.current = info;
        setCall(info);
        attachLocal(stream, finalMode);
        ringer.start("ringback");
      } finally {
        busyRef.current = false;
      }
    },
    [socket, connected, me, myName, notify, attachLocal, setActive, ringer],
  );

  const joinActive = useCallback(
    async (room) => {
      if (!socket || !connected) return notify("You are offline. Reconnecting…");
      if (callRef.current || busyRef.current) return notify("You are already in a call.");
      busyRef.current = true;
      clearIncoming();
      try {
        // learn what kind of call it is before asking for the camera
        const status = await emitAck(socket, "call:status", { room });
        if (!status.call) {
          setActive(room, null);
          return notify(serverErrorText[status.error] || serverErrorText["no-call"]);
        }
        const mode = status.call.mode;

        let media;
        try {
          media = await getLocalMedia(mode);
        } catch (err) {
          return notify(mediaErrorText(err));
        }
        const { stream, videoFailed } = media;
        if (videoFailed) notify("Camera not available. Joining with voice only.");

        const ack = await emitAck(socket, "call:join", { room, username: me, name: myName });
        if (!ack.ok) {
          stream.getTracks().forEach((t) => t.stop());
          if (ack.error === "no-call") setActive(room, null);
          return notify(serverErrorText[ack.error] || "Could not join the call.");
        }

        const info = { room, mode: ack.call.mode, startedAt: ack.call.startedAt, initiator: false };
        callRef.current = info;
        setCall(info);
        attachLocal(stream, info.mode);
        for (const p of ack.call.peers) ensurePeer(p);
        syncPeers();
        broadcastState();
        await Promise.all(ack.call.peers.map((p) => callPeer(peersRef.current.get(p.id))));
      } finally {
        busyRef.current = false;
      }
    },
    [socket, connected, me, myName, notify, clearIncoming, setActive, attachLocal, ensurePeer, syncPeers, broadcastState, callPeer],
  );

  const acceptIncoming = useCallback(() => {
    const inc = incomingRef.current;
    if (inc) joinActive(inc.room);
  }, [joinActive]);

  const declineIncoming = useCallback(() => {
    const inc = incomingRef.current;
    if (!inc) return;
    socket?.emit("call:decline", { room: inc.room, username: me, name: myName });
    clearIncoming();
  }, [socket, me, myName, clearIncoming]);

  const hangUp = useCallback(() => {
    const c = callRef.current;
    if (!c) return;
    socket?.emit("call:leave", { room: c.room });
    teardown();
    // the call may carry on without me -> keep a "Join" banner for it
    socket?.emit("call:status", { room: c.room }, (res) => setActive(c.room, res?.call));
  }, [socket, teardown, setActive]);

  const toggleMute = useCallback(() => {
    const tracks = localRef.current?.getAudioTracks() || [];
    if (!tracks.length) return;
    const nowOn = !tracks[0].enabled;
    tracks.forEach((t) => (t.enabled = nowOn));
    setMuted(!nowOn);
    broadcastState();
  }, [broadcastState]);

  const toggleCamera = useCallback(() => {
    const tracks = localRef.current?.getVideoTracks() || [];
    if (!tracks.length) return;
    const nowOn = !tracks[0].enabled;
    tracks.forEach((t) => (t.enabled = nowOn));
    setCameraOff(!nowOn);
    broadcastState();
  }, [broadcastState]);

  // front <-> back camera. The new track replaces the old one on every
  // connection, so nobody has to renegotiate.
  const flipCamera = useCallback(async () => {
    const l = localRef.current;
    const old = l?.getVideoTracks()[0];
    if (!l || !old || flipBusyRef.current) return;
    flipBusyRef.current = true;
    const wasOff = !old.enabled;
    const swap = async (facingMode) => {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      const track = s.getVideoTracks()[0];
      track.enabled = !wasOff;
      const next = new MediaStream([...l.getAudioTracks(), track]);
      localRef.current = next;
      setLocalStream(next);
      setFacing(facingMode);
      for (const r of peersRef.current.values()) {
        const sender = r.pc?.getSenders().find((x) => x.track?.kind === "video");
        sender?.replaceTrack(track).catch(() => {});
      }
    };
    try {
      old.stop(); // some phones cannot open two cameras at once
      await swap(facing === "user" ? "environment" : "user");
    } catch {
      try {
        await swap(facing); // put the old camera back
      } catch {
        /* nothing more we can do */
      }
      notify("Could not switch the camera.");
    } finally {
      flipBusyRef.current = false;
    }
  }, [facing, notify]);

  // ---- socket events ----------------------------------------------------------
  useEffect(() => {
    if (!socket) return undefined;

    const onIncoming = ({ room, mode, from, startedAt }) => {
      setActive(room, { mode, startedAt });
      if (!from || from.username === me) return; // my own call, from another tab
      if (callRef.current || incomingRef.current) return; // busy: the room shows a Join banner
      incomingRef.current = { room, mode, from, startedAt };
      setIncoming(incomingRef.current);
      ringer.start("incoming");
      clearTimeout(incomingTimer.current);
      incomingTimer.current = setTimeout(clearIncoming, RING_MS);
    };

    const onActive = ({ room, mode, startedAt }) => setActive(room, { mode, startedAt });

    const onPeerJoined = ({ room, peer }) => {
      const c = callRef.current;
      if (!c || c.room !== room) return;
      ensurePeer(peer);
      syncPeers();
      ringer.stop(); // somebody picked up
      broadcastState(); // so the newcomer sees my mic / camera state
    };

    const onPeerLeft = ({ room, id }) => {
      const c = callRef.current;
      if (!c || c.room !== room) return;
      const r = removePeer(id);
      if (r) notify(`${r.name} left the call`);
    };

    const onDeclined = ({ room, name, username }) => {
      const c = callRef.current;
      if (c && c.room === room && peersRef.current.size === 0) {
        notify(`${name || username} declined`);
      }
    };

    const onPeerState = ({ room, id, audio, video }) => {
      const c = callRef.current;
      const r = peersRef.current.get(id);
      if (!c || c.room !== room || !r) return;
      r.audio = audio;
      r.video = video;
      syncPeers();
    };

    const onEnded = ({ room, reason }) => {
      setActive(room, null);
      if (callRef.current?.room === room) {
        teardown();
        notify(endedText[reason] || "Call ended");
      }
      const inc = incomingRef.current;
      if (inc && inc.room === room) {
        clearIncoming();
        notify(`Missed call in “${room}”`);
      }
    };

    const onDisconnect = () => {
      clearIncoming();
      if (callRef.current) {
        teardown();
        notify("Connection lost. Call ended.");
      }
    };

    socket.on("call:incoming", onIncoming);
    socket.on("call:active", onActive);
    socket.on("call:peer-joined", onPeerJoined);
    socket.on("call:peer-left", onPeerLeft);
    socket.on("call:declined", onDeclined);
    socket.on("call:peer-state", onPeerState);
    socket.on("call:signal", handleSignal);
    socket.on("call:ended", onEnded);
    socket.on("disconnect", onDisconnect);
    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:active", onActive);
      socket.off("call:peer-joined", onPeerJoined);
      socket.off("call:peer-left", onPeerLeft);
      socket.off("call:declined", onDeclined);
      socket.off("call:peer-state", onPeerState);
      socket.off("call:signal", handleSignal);
      socket.off("call:ended", onEnded);
      socket.off("disconnect", onDisconnect);
    };
  }, [
    socket, me, notify, ringer, setActive, clearIncoming, ensurePeer, syncPeers,
    broadcastState, removePeer, teardown, handleSignal,
  ]);

  // after (re)connecting, find out which of my rooms have a call running
  useEffect(() => {
    if (!socket || !connected || !roomsKey) return;
    roomsKey.split("\n").forEach((room) => {
      socket.emit("call:status", { room }, (res) => {
        if (callRef.current?.room === room) return;
        setActive(room, res?.call);
      });
    });
  }, [socket, connected, roomsKey, setActive]);

  // the browser releases the screen lock when the tab is hidden; take it back
  useEffect(() => {
    const onVis = () => {
      if (!document.hidden && callRef.current) acquireWake();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [acquireWake]);

  // leaving the chat screen (logout) must switch the camera / mic off
  useEffect(
    () => () => {
      clearTimeout(incomingTimer.current);
      teardown();
    },
    [teardown],
  );

  return {
    call,
    incoming,
    activeCalls,
    peers,
    localStream,
    muted,
    cameraOff,
    hasVideo,
    facing,
    canFlip,
    connectedAt,
    startCall,
    joinActive,
    acceptIncoming,
    declineIncoming,
    hangUp,
    toggleMute,
    toggleCamera,
    flipCamera,
  };
}

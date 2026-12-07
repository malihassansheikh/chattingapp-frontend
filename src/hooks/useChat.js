import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { MAX_MEDIA_BYTES, SOCKET_URL, loadJSON, saveJSON, uid } from "../utils";

/*
  The backend only knows three socket events:
    emit "join" (room), emit "leave" (room), emit "send" (packet) -> everyone in
    packet.room receives "message" (packet).

  Everything else (typing, online status, seen ticks) rides on that same
  "send" -> "message" relay as small control packets:
    { type: "typing" | "presence" | "delivered" | "seen", room, username, ... }
  They are never shown as chat messages.
*/

const PRESENCE_TTL = 32000;
const TYPING_TTL = 4000;
const HEARTBEAT = 12000;
const MAX_STORED = 300;

const emptyRoom = () => ({ messages: [], unread: 0, seenUpTo: 0, deliveredUpTo: 0 });

const pruneMap = (prev, ttl, tsOf) => {
  const now = Date.now();
  let changed = false;
  const next = {};
  for (const room of Object.keys(prev)) {
    const kept = {};
    for (const [user, v] of Object.entries(prev[room])) {
      if (now - tsOf(v) < ttl) kept[user] = v;
      else changed = true;
    }
    next[room] = kept;
  }
  return changed ? next : prev;
};

const forStorage = (data) => {
  const out = {};
  for (const [room, d] of Object.entries(data)) {
    out[room] = {
      ...d,
      messages: d.messages.map((m) =>
        m.data ? { ...m, data: undefined, expired: true } : m,
      ),
    };
  }
  return out;
};

export default function useChat(profile) {
  const me = profile.username;
  const myName = profile.name || profile.username;
  const roomsKey = `chat:rooms:${me}`;
  const dataKey = `chat:data:${me}`;

  const [rooms, setRooms] = useState(() => loadJSON(roomsKey, []));
  const [data, setData] = useState(() => loadJSON(dataKey, {}));
  const [active, setActive] = useState(null);
  const [presence, setPresence] = useState({});
  const [typing, setTyping] = useState({});
  const [connected, setConnected] = useState(false);
  const [socket, setSocket] = useState(null); // shared with the call hook
  const [visible, setVisible] = useState(!document.hidden);

  const socketRef = useRef(null);
  const roomsRef = useRef(rooms.map((r) => r.name));
  const activeRef = useRef(null);
  const visibleRef = useRef(!document.hidden);
  const seenSentRef = useRef({});
  const typingSentRef = useRef({ at: 0, room: null });
  const typingTimerRef = useRef(null);

  useEffect(() => {
    roomsRef.current = rooms.map((r) => r.name);
  }, [rooms]);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  const clearUnread = useCallback((room) => {
    setData((prev) =>
      prev[room]?.unread
        ? { ...prev, [room]: { ...prev[room], unread: 0 } }
        : prev,
    );
  }, []);

  useEffect(() => {
    const onVis = () => {
      const v = !document.hidden;
      setVisible(v);
      if (v && activeRef.current) clearUnread(activeRef.current);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [clearUnread]);

  const control = useCallback(
    (room, extra) => ({
      room,
      username: me,
      name: myName,
      time: Date.now(),
      ...extra,
    }),
    [me, myName],
  );

  // ---- socket lifecycle ----
  useEffect(() => {
    const socket = io(SOCKET_URL);
    socketRef.current = socket;

    const announce = (hello) =>
      roomsRef.current.forEach((r) =>
        socket.emit(
          "send",
          control(r, { type: "presence", status: "online", hello }),
        ),
      );

    const goOffline = () =>
      roomsRef.current.forEach((r) =>
        socket.emit(
          "send",
          control(r, { type: "presence", status: "offline" }),
        ),
      );

    const handlePacket = (p) => {
      if (!p || !p.room || !roomsRef.current.includes(p.room)) return;
      const room = p.room;
      const from = p.username;
      const mine = from === me;

      switch (p.type) {
        case "typing":
          if (mine) return;
          setTyping((prev) => {
            const r = { ...(prev[room] || {}) };
            if (p.stop) delete r[from];
            else r[from] = { ts: Date.now(), name: p.name || from };
            return { ...prev, [room]: r };
          });
          return;

        case "presence":
          if (mine) return;
          setPresence((prev) => {
            const r = { ...(prev[room] || {}) };
            if (p.status === "offline") delete r[from];
            else r[from] = { ts: Date.now(), name: p.name || from };
            return { ...prev, [room]: r };
          });
          if (p.hello && p.status !== "offline") {
            socket.emit(
              "send",
              control(room, { type: "presence", status: "online" }),
            );
          }
          return;

        case "delivered":
          if (mine) return;
          setData((prev) => {
            const d = prev[room] || emptyRoom();
            if ((p.upTo || 0) <= (d.deliveredUpTo || 0)) return prev;
            return { ...prev, [room]: { ...d, deliveredUpTo: p.upTo } };
          });
          return;

        case "seen":
          if (mine) return;
          setData((prev) => {
            const d = prev[room] || emptyRoom();
            if ((p.upTo || 0) <= d.seenUpTo) return prev;
            return { ...prev, [room]: { ...d, seenUpTo: p.upTo } };
          });
          return;

        default: {
          const msg = {
            ...p,
            id: p.id || uid(),
            time: p.time || Date.now(),
            type: p.type || "text",
          };
          setData((prev) => {
            const d = prev[room] || emptyRoom();
            if (d.messages.some((m) => m.id === msg.id)) return prev;
            const counts =
              !mine && !(activeRef.current === room && visibleRef.current);
            return {
              ...prev,
              [room]: {
                ...d,
                messages: [...d.messages, msg].slice(-MAX_STORED),
                unread: counts ? d.unread + 1 : d.unread,
              },
            };
          });
          if (!mine) {
            // tell the sender this message reached me (double tick)
            socket.emit("send", control(room, { type: "delivered", upTo: msg.time }));
            setTyping((prev) => {
              if (!prev[room]?.[from]) return prev;
              const r = { ...prev[room] };
              delete r[from];
              return { ...prev, [room]: r };
            });
            setPresence((prev) => ({
              ...prev,
              [room]: {
                ...(prev[room] || {}),
                [from]: { ts: Date.now(), name: p.name || from },
              },
            }));
          }
        }
      }
    };

    socket.on("connect", () => {
      setConnected(true);
      setSocket(socket);
      roomsRef.current.forEach((r) => socket.emit("join", r));
      announce(true);
    });
    socket.on("disconnect", () => {
      setConnected(false);
      setPresence({});
      setTyping({});
    });
    socket.on("message", handlePacket);

    const heartbeat = setInterval(() => announce(false), HEARTBEAT);
    const prune = setInterval(() => {
      setTyping((p) => pruneMap(p, TYPING_TTL, (v) => v.ts));
      setPresence((p) => pruneMap(p, PRESENCE_TTL, (v) => v.ts));
    }, 2000);
    window.addEventListener("beforeunload", goOffline);

    return () => {
      clearInterval(heartbeat);
      clearInterval(prune);
      window.removeEventListener("beforeunload", goOffline);
      goOffline();
      socket.off("message", handlePacket);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [me, control]);

  // ---- tell the others which of their messages I have seen ----
  useEffect(() => {
    if (!active || !visible) return;
    const d = data[active];
    if (!d) return;
    let latest = 0;
    for (const m of d.messages) if (m.username !== me) latest = Math.max(latest, m.time);
    if (latest > (seenSentRef.current[active] || 0) && connected) {
      seenSentRef.current[active] = latest;
      socketRef.current?.emit(
        "send",
        control(active, { type: "seen", upTo: latest }),
      );
    }
  }, [active, visible, data, connected, me, control]);

  // ---- persist (media payloads are not stored, only text) ----
  useEffect(() => {
    const t = setTimeout(() => {
      saveJSON(roomsKey, rooms);
      saveJSON(dataKey, forStorage(data));
    }, 400);
    return () => clearTimeout(t);
  }, [rooms, data, roomsKey, dataKey]);

  // ---- actions ----
  const joinRoom = useCallback(
    (raw) => {
      const name = raw.trim();
      if (!name) return;
      setRooms((prev) =>
        prev.some((r) => r.name === name)
          ? prev
          : [{ name, joinedAt: Date.now() }, ...prev],
      );
      if (!roomsRef.current.includes(name)) {
        roomsRef.current = [...roomsRef.current, name];
        const s = socketRef.current;
        s?.emit("join", name);
        s?.emit("send", control(name, { type: "presence", status: "online", hello: true }));
      }
      setActive(name);
    },
    [control],
  );

  const leaveRoom = useCallback(
    (name) => {
      const s = socketRef.current;
      s?.emit("send", control(name, { type: "presence", status: "offline" }));
      s?.emit("leave", name);
      roomsRef.current = roomsRef.current.filter((r) => r !== name);
      setRooms((prev) => prev.filter((r) => r.name !== name));
      setData((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
      setActive((a) => (a === name ? null : a));
    },
    [control],
  );

  const sendText = useCallback(
    (room, text) => {
      const t = text.trim();
      if (!t) return;
      socketRef.current?.emit("send", {
        type: "text",
        text: t,
        room,
        username: me,
        name: myName,
        id: uid(),
        time: Date.now(),
      });
    },
    [me, myName],
  );

  // resolves to an error string, or null when sent
  const sendMedia = useCallback(
    (room, file) =>
      new Promise((resolve) => {
        const isImage = file.type.startsWith("image/");
        const isVideo = file.type.startsWith("video/");
        if (!isImage && !isVideo) return resolve("Please choose an image or video file.");
        if (file.size > MAX_MEDIA_BYTES)
          return resolve("File is too large. Maximum size is 5 MB.");
        const reader = new FileReader();
        reader.onload = () => {
          socketRef.current?.emit("send", {
            type: isImage ? "image" : "video",
            text: file.name,
            data: reader.result,
            room,
            username: me,
            name: myName,
            id: uid(),
            time: Date.now(),
          });
          resolve(null);
        };
        reader.onerror = () => resolve("Could not read that file.");
        reader.readAsDataURL(file);
      }),
    [me, myName],
  );

  const stopTyping = useCallback(
    (room) => {
      clearTimeout(typingTimerRef.current);
      if (typingSentRef.current.room === room && typingSentRef.current.at) {
        typingSentRef.current = { at: 0, room };
        socketRef.current?.emit("send", control(room, { type: "typing", stop: true }));
      }
    },
    [control],
  );

  const notifyTyping = useCallback(
    (room) => {
      const now = Date.now();
      const s = typingSentRef.current;
      if (s.room !== room || now - s.at > 2500) {
        typingSentRef.current = { at: now, room };
        socketRef.current?.emit("send", control(room, { type: "typing" }));
      }
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => stopTyping(room), 2200);
    },
    [control, stopTyping],
  );

  // ---- derived view model ----
  const chats = useMemo(() => {
    return rooms
      .map((r, idx) => {
        const d = data[r.name] || emptyRoom();
        const last = d.messages[d.messages.length - 1];
        return {
          name: r.name,
          messages: d.messages,
          seenUpTo: d.seenUpTo,
          deliveredUpTo: d.deliveredUpTo || 0,
          unread: d.unread,
          last,
          sortKey: last?.time ?? r.joinedAt ?? 0,
          idx,
          onlineUsers: Object.entries(presence[r.name] || {}).map(([username, v]) => ({
            username,
            name: v.name,
          })),
          typingUsers: Object.values(typing[r.name] || {}).map((v) => v.name),
        };
      })
      .sort((a, b) => b.sortKey - a.sortKey || a.idx - b.idx);
  }, [rooms, data, presence, typing]);

  const onlineEveryone = useMemo(() => {
    const map = new Map();
    chats.forEach((c) => c.onlineUsers.forEach((u) => map.set(u.username, u)));
    return [...map.values()];
  }, [chats]);

  const selectChat = useCallback(
    (name) => {
      setActive(name);
      if (name) clearUnread(name);
    },
    [clearUnread],
  );

  return {
    me,
    chats,
    active,
    setActive: selectChat,
    connected,
    socket,
    onlineEveryone,
    joinRoom,
    leaveRoom,
    sendText,
    sendMedia,
    notifyTyping,
    stopTyping,
  };
}

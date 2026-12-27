"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { SOCKET_URL } from "./config";

type Handlers = Record<string, (payload: never) => void>;

let socket: Socket | null = null;
let users = 0;
let owner: string | null = null;
let readToken: () => Promise<string | null> = async () => null;

function acquire(userId: string | null) {
  // Never reuse a connection that was opened for a different user
  if (socket && owner !== userId) {
    socket.disconnect();
    socket.connect();
  }
  owner = userId;
  users++;
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      // Called on every (re)connect, because Clerk tokens only last a minute
      auth: (cb) => void readToken().then((token) => cb(token ? { token } : {}), () => cb({})),
    });
    const s = socket;
    const retry = () => setTimeout(() => socket === s && !s.connected && s.connect(), 5000);
    // Socket.IO doesn't reconnect by itself after the server refuses or drops a client
    s.on("connect_error", () => !s.active && retry());
    s.on("disconnect", (reason) => reason === "io server disconnect" && retry());
  }
  return socket;
}

function release() {
  if (--users === 0) {
    socket?.disconnect();
    socket = null;
  }
}

/** Subscribes to live events over one shared, authenticated connection. */
export function useRealtime(handlers: Handlers, { trackingNumber, enabled = true }: { trackingNumber?: string; enabled?: boolean } = {}) {
  const { getToken, isLoaded, userId } = useAuth();
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  const events = Object.keys(handlers).sort().join(",");

  useEffect(() => {
    if (!isLoaded || !enabled) return;
    readToken = () => getToken();
    const s = acquire(userId ?? null);
    const bound = events.split(",").map((name) => [name, (payload: never) => latest.current[name]?.(payload)] as const);
    bound.forEach(([name, fn]) => s.on(name, fn as (payload: unknown) => void));

    const join = () => trackingNumber && s.emit("joinShipmentRoom", trackingNumber);
    if (s.connected) join();
    s.on("connect", join);
    return () => {
      bound.forEach(([name, fn]) => s.off(name, fn as (payload: unknown) => void));
      s.off("connect", join);
      release();
    };
  }, [events, trackingNumber, enabled, isLoaded, userId, getToken]);
}

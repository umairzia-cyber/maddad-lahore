import { EventEmitter } from "events";

export type RealtimeEventType = "notification" | "bid" | "chat" | "booking" | "job";

export type RealtimeEvent = {
  type: RealtimeEventType;
  userId?: string;
  jobId?: string;
  ts: number;
};

const g = globalThis as unknown as { __maddadEvents?: EventEmitter };

function bus(): EventEmitter {
  if (!g.__maddadEvents) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(250);
    g.__maddadEvents = emitter;
  }
  return g.__maddadEvents;
}

/** Publish a lightweight realtime invalidation event to local SSE subscribers. */
export function emitRealtimeEvent(ev: Omit<RealtimeEvent, "ts">): void {
  const payload: RealtimeEvent = { ...ev, ts: Date.now() };
  bus().emit("event", payload);
}

/** Subscribe to realtime events; returns an unsubscribe cleanup function. */
export function onRealtimeEvent(listener: (ev: RealtimeEvent) => void): () => void {
  const emitter = bus();
  emitter.on("event", listener);
  return () => {
    emitter.off("event", listener);
  };
}

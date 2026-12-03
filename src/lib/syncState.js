import { useSyncExternalStore } from "react";

let state = { syncedAt: null, syncing: false, offline: false, error: null };
const listeners = new Set();

export function setSyncState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn(state));
}

export function getSyncState() {
  return state;
}

export function useSyncStatus() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSyncState,
    getSyncState,
  );
}
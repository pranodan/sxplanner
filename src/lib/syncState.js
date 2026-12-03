import { useEffect, useState } from "react";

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
  const [value, setValue] = useState(state);
  useEffect(() => {
    const listener = (next) => setValue(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return value;
}
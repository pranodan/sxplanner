import { useCallback, useEffect, useState } from "react";
import {
  createCase as createCaseFn,
  deleteCase as deleteCaseFn,
  getCase as getCaseFn,
  listCases,
  updateCase as updateCaseFn,
} from "@/lib/server-fns";
import { useAuth } from "@/lib/AuthContext";
import { setSyncState } from "@/lib/syncState";

const CACHE_KEY = "kist.cases.v2";

function readCache(key) {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function useClinical() {
  const { user } = useAuth();
  const cacheKey = user?.id ? `${CACHE_KEY}:${user.id}` : null;
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cachedAt, setCachedAt] = useState(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setCases([]);
      setLoading(false);
      setSyncState({ syncing: false, error: null, offline: false });
      return;
    }
    setSyncState({ syncing: true, error: null });
    try {
      const items = await listCases();
      if (!Array.isArray(items)) throw new Error("The case service returned an invalid response.");
      setCases(items);
      const at = new Date().toISOString();
      setCachedAt(at);
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ at, cases: items }));
      } catch {
        // The local cache is best-effort; Google Sheets remains the source of truth.
      }
      setSyncState({ syncing: false, syncedAt: at, error: null, offline: false });
    } catch (err) {
      const cache = readCache(cacheKey);
      if (cache) {
        setCases(cache.cases || []);
        setCachedAt(cache.at || null);
      } else {
        setCases([]);
        setCachedAt(null);
      }
      setSyncState({ syncing: false, error: err?.message || "Sync failed", offline: true });
    } finally {
      setLoading(false);
    }
  }, [cacheKey, user]);

  useEffect(() => {
    const cache = readCache(cacheKey);
    if (cache) {
      setCases(cache.cases || []);
      setCachedAt(cache.at || null);
    }
    refresh();
  }, [cacheKey, refresh]);

  useEffect(() => {
    const refreshOnFocus = () => refresh();
    window.addEventListener("focus", refreshOnFocus);
    const interval = window.setInterval(refresh, 60_000);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      window.clearInterval(interval);
    };
  }, [refresh]);

  return { cases, loading, refresh, cachedAt };
}

export function createCase(data) {
  return createCaseFn({ data });
}

export function updateCase(id, data) {
  return updateCaseFn({ data: { id, data } });
}

export function deleteCase(id) {
  return deleteCaseFn({ data: { id } });
}

export function getCase(id) {
  return getCaseFn({ data: { id } });
}

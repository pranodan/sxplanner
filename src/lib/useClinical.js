import { useCallback, useEffect, useRef, useState } from "react";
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
  const { user, activeDataSource } = useAuth();
  const dataSource = activeDataSource || "kist";
  const cacheKey = user?.id ? `${CACHE_KEY}:${user.id}:${dataSource}` : null;
  const [cases, setCases] = useState([]);
  const [casesSource, setCasesSource] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cachedAt, setCachedAt] = useState(null);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    if (!user) {
      setCases([]);
      setCasesSource(dataSource);
      setLoading(false);
      setSyncState({ syncing: false, error: null, offline: false });
      return;
    }
    setSyncState({ syncing: true, error: null });
    try {
      const items = await listCases({ data: { dataSource } });
      if (currentRequestId !== requestId.current) return;
      if (!Array.isArray(items)) throw new Error("The case service returned an invalid response.");
      setCases(items);
      setCasesSource(dataSource);
      const at = new Date().toISOString();
      setCachedAt(at);
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ at, cases: items }));
      } catch {
        // The local cache is best-effort; Google Sheets remains the source of truth.
      }
      setSyncState({ syncing: false, syncedAt: at, error: null, offline: false });
    } catch (err) {
      if (currentRequestId !== requestId.current) return;
      const cache = readCache(cacheKey);
      if (cache) {
        setCases(cache.cases || []);
        setCachedAt(cache.at || null);
        setCasesSource(dataSource);
      } else {
        setCases([]);
        setCachedAt(null);
        setCasesSource(dataSource);
      }
      setSyncState({ syncing: false, error: err?.message || "Sync failed", offline: true });
    } finally {
      if (currentRequestId === requestId.current) setLoading(false);
    }
  }, [cacheKey, dataSource, user]);

  useEffect(() => {
    const cache = readCache(cacheKey);
    if (cache) {
      setCases(cache.cases || []);
      setCachedAt(cache.at || null);
      setCasesSource(dataSource);
    } else {
      setCases([]);
      setCachedAt(null);
      setCasesSource(dataSource);
    }
    refresh();
  }, [cacheKey, dataSource, refresh]);

  useEffect(() => {
    const refreshOnFocus = () => refresh();
    window.addEventListener("focus", refreshOnFocus);
    const interval = window.setInterval(refresh, 60_000);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      window.clearInterval(interval);
    };
  }, [refresh]);

  const sourceLoaded = casesSource === dataSource;
  return {
    cases: sourceLoaded ? cases : [],
    loading: loading || !sourceLoaded,
    refresh,
    cachedAt: sourceLoaded ? cachedAt : null,
    dataSource,
  };
}

export function createCase(data, dataSource) {
  return createCaseFn({ data: { ...data, dataSource } });
}

export function updateCase(id, data, dataSource) {
  return updateCaseFn({ data: { id, data, dataSource } });
}

export function deleteCase(id, dataSource) {
  return deleteCaseFn({ data: { id, dataSource } });
}

export function getCase(id, dataSource) {
  return getCaseFn({ data: { id, dataSource } });
}

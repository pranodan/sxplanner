import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";

export const authQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async () => {
    if (typeof window === "undefined") return { user: null, error: null };

    const supabase = getSupabaseClient();
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const session = sessionData.session;
    if (!session) return { user: null, error: null };

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, email, full_name, approved, role, mapped_consultant_name, can_view_all_cases, data_sources, calendar_click_behavior, background_image_url")
      .eq("id", session.user.id)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!profile) {
      return { user: null, error: { type: "user_not_registered", message: "Application profile not found." } };
    }
    if (!profile.approved) {
      return { user: null, error: { type: "user_not_registered", message: "Application access is pending approval." } };
    }

    const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError) throw assuranceError;
    if (assurance.nextLevel === "aal2" && assurance.currentLevel !== "aal2") {
      return { user: null, error: { type: "mfa_required", message: "Complete multi-factor authentication." } };
    }

    return {
      user: {
        ...profile,
        email: session.user.email || profile.email,
      },
      error: null,
    };
  },
  staleTime: Infinity,
  retry: false,
});

const AuthContext = createContext(null);
const ACTIVE_SOURCE_KEY = "sxplanner.active-source";
const CASE_VIEW_KEY = "sxplanner.only-my-cases";

function allowedSources(user) {
  const sources = Array.isArray(user?.data_sources)
    ? user.data_sources.filter((source) => source === "kist" || source === "akb")
    : [];
  return sources.length ? sources : ["kist"];
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data, error, isPending } = useQuery(authQuery);
  const [sourceSelection, setSourceSelection] = useState(null);
  const [caseViewSelection, setCaseViewSelection] = useState(null);

  useEffect(() => {
    const { data: authListener } = getSupabaseClient().auth.onAuthStateChange(() => {
      window.setTimeout(() => queryClient.invalidateQueries({ queryKey: authQuery.queryKey }), 0);
    });
    return () => authListener.subscription.unsubscribe();
  }, [queryClient]);

  const value = useMemo(() => {
    const user = data?.user ?? null;
    const sources = allowedSources(user);
    let savedSource = sourceSelection?.userId === user?.id ? sourceSelection?.source ?? null : null;
    if (!savedSource && user?.id && typeof window !== "undefined") {
      try {
        savedSource = window.localStorage.getItem(`${ACTIVE_SOURCE_KEY}:${user.id}`);
      } catch {
        savedSource = null;
      }
    }
    const activeDataSource = sources.includes(savedSource)
      ? savedSource
      : sources.includes("kist") ? "kist" : sources[0];
    let onlyMyCases = caseViewSelection?.userId === user?.id
      ? caseViewSelection?.onlyMyCases ?? null
      : null;
    if (onlyMyCases === null && user?.id && typeof window !== "undefined") {
      try {
        onlyMyCases = window.localStorage.getItem(`${CASE_VIEW_KEY}:${user.id}`) === "true";
      } catch {
        onlyMyCases = false;
      }
    }

    return {
      user: data?.user ?? null,
      isAuthenticated: Boolean(data?.user),
      isLoadingAuth: isPending,
      dataSources: sources,
      activeDataSource,
      onlyMyCases: onlyMyCases === true,
      setOnlyMyCases: (value) => {
        const nextValue = Boolean(value);
        if (user?.id && typeof window !== "undefined") {
          try {
            window.localStorage.setItem(`${CASE_VIEW_KEY}:${user.id}`, String(nextValue));
          } catch {
            // The case-view preference is best-effort; permissions are checked separately.
          }
        }
        setCaseViewSelection({ userId: user?.id, onlyMyCases: nextValue });
      },
      setActiveDataSource: (source) => {
        if (!sources.includes(source)) throw new Error("You do not have access to that data source.");
        if (user?.id && typeof window !== "undefined") {
          try {
            window.localStorage.setItem(`${ACTIVE_SOURCE_KEY}:${user.id}`, source);
          } catch {
            // The active source preference is best-effort; authorization is checked on the server.
          }
        }
        setSourceSelection({ userId: user?.id, source });
      },
      authError: data?.error ?? (error ? { type: "unknown", message: error.message || "Failed to load session" } : null),
      refresh: () => queryClient.fetchQuery({ ...authQuery, staleTime: 0 }),
      logout: async () => {
        const { error: signOutError } = await getSupabaseClient().auth.signOut();
        if (signOutError) throw signOutError;
        queryClient.setQueryData(authQuery.queryKey, { user: null, error: null });
        window.location.assign("/login");
      },
      navigateToLogin: () => {
        const url = new URL("/login", window.location.origin);
        url.searchParams.set("returnTo", window.location.href);
        window.location.assign(url.href);
      },
    };
  }, [caseViewSelection, data, error, isPending, queryClient, sourceSelection]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}

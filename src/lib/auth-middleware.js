import { createMiddleware } from "@tanstack/react-start";
import { getRequest, setResponseStatus } from "@tanstack/react-start/server";
import { getSupabaseUserClient } from "@/lib/supabase.server";
import { getSupabaseClient } from "@/lib/supabase";

export const supabaseAuthMiddleware = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const { data, error } = await getSupabaseClient().auth.getSession();
    if (error) throw error;
    const token = data.session?.access_token;
    return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
  })
  .server(async ({ next }) => {
    const authorization = getRequest().headers.get("authorization") || "";
    const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) {
      setResponseStatus(401);
      throw new Error("Authentication required.");
    }

    const supabase = getSupabaseUserClient(token);
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData.user) {
      setResponseStatus(401);
      throw new Error("Your session is invalid or expired.");
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, email, full_name, approved, role, mapped_consultant_name, can_view_all_cases, data_sources, calendar_click_behavior, background_image_url")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (profileError) throw new Error("Could not load your application profile.");
    if (!profile) {
      setResponseStatus(403);
      throw new Error("Your account is not registered for this application.");
    }
    if (!profile.approved) {
      setResponseStatus(403);
      throw new Error("Your application access is pending approval.");
    }

    return next({
      context: {
        accessToken: token,
        user: {
          ...profile,
          email: authData.user.email || profile.email,
        },
      },
    });
  });

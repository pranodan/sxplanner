import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAuthMiddleware } from "@/lib/auth-middleware";
import { getSupabaseAdminClient } from "@/lib/supabase.server";
import {
  createSheetCase,
  deleteSheetCase,
  getSheetCase,
  listSheetCases,
  updateSheetCase,
} from "@/lib/google-sheets.server";

const caseFields = {
  patient_name: z.string().trim().min(1).max(200),
  patient_age: z.string().max(40).optional(),
  sex: z.string().max(30).optional(),
  consultant: z.string().max(200),
  chronic_diseases: z.array(z.string().max(100)).max(30).optional(),
  chronic_disease_other: z.string().max(500).optional(),
  diagnosis: z.string().max(2000).optional(),
  surgery_date: z.string().date(),
  side: z.string().max(30).optional(),
  procedure: z.string().max(2000),
  anesthesia: z.string().max(100).optional(),
  npo_status: z.string().max(100).optional(),
  graft_harvest: z.array(z.string().max(100)).max(30).optional(),
  graft_other: z.string().max(500).optional(),
  contact_number: z.string().max(60).optional(),
  financial_coverage: z.string().max(100).optional(),
  package_type: z.string().max(200).optional(),
  referral_application: z.string().max(500).optional(),
  implant: z.string().max(500).optional(),
};

const createCaseSchema = z.object(caseFields).strict();
const updateCaseSchema = z.object({
  id: z.string().min(1).max(200),
  data: z.object(caseFields).partial().strict(),
}).strict();

const profilePatchSchema = z.object({
  calendar_click_behavior: z.enum(["day_list", "direct_case"]).optional(),
  background_image_url: z.string().max(2048).optional(),
}).strict();

const userPatchSchema = z.object({
  id: z.string().uuid(),
  approved: z.boolean().optional(),
  role: z.enum(["user", "admin"]).optional(),
  mapped_consultant_name: z.string().max(200).nullable().optional(),
  can_view_all_cases: z.boolean().optional(),
}).strict();

function requireAdmin(user) {
  if (user.role !== "admin") throw new Error("Administrator access is required.");
}

export const listCases = createServerFn({ method: "GET" })
  .middleware([supabaseAuthMiddleware])
  .handler(({ context }) => listSheetCases(context.user));

export const getCase = createServerFn({ method: "GET" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({ id: z.string().min(1).max(200) }).strict())
  .handler(({ data, context }) => getSheetCase(data.id, context.user));

export const createCase = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(createCaseSchema)
  .handler(({ data, context }) => createSheetCase(data, context.user));

export const updateCase = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(updateCaseSchema)
  .handler(({ data, context }) => updateSheetCase(data.id, data.data, context.user));

export const deleteCase = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({ id: z.string().min(1).max(200) }).strict())
  .handler(({ data, context }) => deleteSheetCase(data.id, context.user));

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(profilePatchSchema)
  .handler(async ({ data, context }) => {
    const supabase = getSupabaseAdminClient();
    const { data: profile, error } = await supabase
      .from("profiles")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", context.user.id)
      .select()
      .single();
    if (error) throw new Error("Could not save your profile settings.");
    return profile;
  });

export const listUsers = createServerFn({ method: "GET" })
  .middleware([supabaseAuthMiddleware])
  .handler(async ({ context }) => {
    requireAdmin(context.user);
    const { data, error } = await getSupabaseAdminClient()
      .from("profiles")
      .select("id, email, full_name, approved, role, mapped_consultant_name, can_view_all_cases")
      .order("email");
    if (error) throw new Error("Could not load team members.");
    return data;
  });

export const updateUserProfile = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(userPatchSchema)
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const { id, ...patch } = data;
    const { data: profile, error } = await getSupabaseAdminClient()
      .from("profiles")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id, email, full_name, approved, role, mapped_consultant_name, can_view_all_cases")
      .single();
    if (error) throw new Error("Could not update team access.");
    return profile;
  });

export const inviteUser = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({
    email: z.string().email().max(320),
    role: z.enum(["user", "admin"]),
  }).strict())
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const supabase = getSupabaseAdminClient();
    const { data: invitation, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(data.email);
    if (inviteError) throw new Error("Could not send the invitation.");
    if (!invitation.user) throw new Error("Supabase did not return the invited user.");

    const { error: profileError } = await supabase.from("profiles").upsert({
      id: invitation.user.id,
      email: data.email,
      approved: true,
      role: data.role,
    });
    if (profileError) throw new Error("Invitation was sent, but the application profile could not be created.");
    return { id: invitation.user.id, email: data.email };
  });

export const getPrintTemplate = createServerFn({ method: "GET" })
  .middleware([supabaseAuthMiddleware])
  .handler(async () => {
    const { data, error } = await getSupabaseAdminClient()
      .from("print_templates")
      .select("id, name, is_active, version, schema_json")
      .eq("is_active", true)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error("Could not load the print template.");
    return data;
  });

export const savePrintTemplate = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({
    name: z.string().trim().min(1).max(200),
    schema_json: z.record(z.string(), z.unknown()),
  }).strict())
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const supabase = getSupabaseAdminClient();
    const { data: active, error: loadError } = await supabase
      .from("print_templates")
      .select("version")
      .eq("is_active", true)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (loadError) throw new Error("Could not load the current print template.");

    const { error: deactivateError } = await supabase
      .from("print_templates")
      .update({ is_active: false })
      .eq("is_active", true);
    if (deactivateError) throw new Error("Could not update the active print template.");

    const { data: saved, error: saveError } = await supabase
      .from("print_templates")
      .insert({
        name: data.name,
        is_active: true,
        version: (active?.version || 0) + 1,
        schema_json: data.schema_json,
      })
      .select("id, name, is_active, version, schema_json")
      .single();
    if (saveError) throw new Error("Could not save the print template.");
    return saved;
  });

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAuthMiddleware } from "@/lib/auth-middleware";
import { getSupabaseAdminClient, getSupabaseUserClient, verifySupabasePassword } from "@/lib/supabase.server";
import {
  createSheetCase,
  deleteSheetCase,
  getSheetCase,
  listSheetCases,
  listSheetConsultants,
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

const profilePatchSchema = z.object({
  background_image_url: z.string().max(2048),
}).strict();
const appSettingsSchema = z.object({
  app_name: z.string().trim().min(1).max(80),
  agenda_title: z.string().trim().min(1).max(80),
  show_cases_tab: z.boolean(),
  show_analytics_tab: z.boolean(),
  daily_workload_limit: z.number().int().min(0).max(100),
  duplicate_match_fields: z.array(z.enum(["patient_name", "surgery_date", "procedure", "contact_number"])).min(1).max(4),
  consultants: z.record(
    z.string().max(200),
    z.object({
      color: z.string().regex(/^#[\da-fA-F]{6}$/),
      display_name: z.string().trim().min(1).max(80),
    }).strict(),
  ),
}).strict();

const userPatchSchema = z.object({
  id: z.string().uuid(),
  approved: z.boolean().optional(),
  role: z.enum(["user", "admin"]).optional(),
  mapped_consultant_name: z.string().max(200).nullable().optional(),
  can_view_all_cases: z.boolean().optional(),
  data_sources: z.array(z.enum(["kist", "akb"])).min(1).max(2)
    .refine((sources) => new Set(sources).size === sources.length, "Duplicate data sources are not allowed.")
    .optional(),
}).strict();
const sourceSchema = z.object({ dataSource: z.enum(["kist", "akb"]) }).strict();
const SUPERADMIN_OWNER_EMAIL = "cbjdsports@gmail.com";

function requireAdmin(user) {
  if (user.role !== "admin") throw new Error("Administrator access is required.");
}

function requireOwnerSuperadmin(user) {
  requireAdmin(user);
  if (user.email?.trim().toLowerCase() !== SUPERADMIN_OWNER_EMAIL) {
    throw new Error("Only the protected Superadmin account can transfer its role.");
  }
}

export const listCases = createServerFn({ method: "GET" })
  .middleware([supabaseAuthMiddleware])
  .validator(sourceSchema)
  .handler(({ data, context }) => listSheetCases(data.dataSource, context.user, context.accessToken));

export const listConsultantOptions = createServerFn({ method: "GET" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({ dataSource: z.literal("akb") }).strict())
  .handler(({ data, context }) => {
    requireAdmin(context.user);
    return listSheetConsultants(data.dataSource, context.user);
  });

export const getCase = createServerFn({ method: "GET" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({ id: z.string().min(1).max(200), dataSource: z.enum(["kist", "akb"]) }).strict())
  .handler(({ data, context }) => getSheetCase(data.id, data.dataSource, context.user, context.accessToken));

export const createCase = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({ dataSource: z.enum(["kist", "akb"]), ...caseFields }).strict())
  .handler(({ data, context }) => {
    const { dataSource, ...record } = data;
    return createSheetCase(record, dataSource, context.user, context.accessToken);
  });

export const updateCase = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({
    id: z.string().min(1).max(200),
    dataSource: z.enum(["kist", "akb"]),
    data: z.object(caseFields).partial().strict(),
  }).strict())
  .handler(({ data, context }) => updateSheetCase(data.id, data.data, data.dataSource, context.user, context.accessToken));

export const deleteCase = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({ id: z.string().min(1).max(200), dataSource: z.enum(["kist", "akb"]) }).strict())
  .handler(({ data, context }) => deleteSheetCase(data.id, data.dataSource, context.user, context.accessToken));

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(profilePatchSchema)
  .handler(async ({ data, context }) => {
    const supabase = getSupabaseUserClient(context.accessToken);
    const { data: profile, error } = await supabase.rpc("update_my_background_image", {
      p_background_image_url: data.background_image_url,
    });
    if (error) throw new Error("Could not save your profile settings.");
    return profile;
  });

export const getAppSettings = createServerFn({ method: "GET" })
  .middleware([supabaseAuthMiddleware])
  .handler(async ({ context }) => {
    const { data, error } = await getSupabaseUserClient(context.accessToken)
      .from("app_settings")
      .select("settings")
      .eq("id", 1)
      .single();
    if (error) throw new Error("Could not load app settings.");
    return data.settings;
  });

export const saveAppSettings = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(appSettingsSchema)
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const { data: saved, error } = await getSupabaseUserClient(context.accessToken)
      .from("app_settings")
      .upsert({ id: 1, settings: data, updated_at: new Date().toISOString() }, { onConflict: "id" })
      .select("settings")
      .single();
    if (error) throw new Error("Could not save app settings.");
    return saved.settings;
  });

export const listUsers = createServerFn({ method: "GET" })
  .middleware([supabaseAuthMiddleware])
  .handler(async ({ context }) => {
    requireAdmin(context.user);
    const { data, error } = await getSupabaseUserClient(context.accessToken)
      .from("profiles")
      .select("id, email, full_name, approved, role, mapped_consultant_name, can_view_all_cases, data_sources")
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
    if (patch.role === "user") {
      const { data: target, error: targetError } = await getSupabaseAdminClient()
        .from("profiles")
        .select("email")
        .eq("id", id)
        .maybeSingle();
      if (targetError) throw new Error("Could not verify the account role change.");
      if (
        target?.email?.trim().toLowerCase() === SUPERADMIN_OWNER_EMAIL ||
        (id === context.user.id && context.user.email?.trim().toLowerCase() === SUPERADMIN_OWNER_EMAIL)
      ) {
        throw new Error("Use the protected Superadmin transfer flow to step down.");
      }
    }
    const { data: profile, error } = await getSupabaseUserClient(context.accessToken)
      .from("profiles")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id, email, full_name, approved, role, mapped_consultant_name, can_view_all_cases, data_sources")
      .single();
    if (error) throw new Error("Could not update team access.");
    return profile;
  });

export const verifySuperadminPassword = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({ password: z.string().min(1).max(1024) }).strict())
  .handler(async ({ data, context }) => {
    requireOwnerSuperadmin(context.user);
    await verifySupabasePassword(context.user.email, data.password, context.user.id);
    return { verified: true };
  });

export const transferSuperadmin = createServerFn({ method: "POST" })
  .middleware([supabaseAuthMiddleware])
  .validator(z.object({
    password: z.string().min(1).max(1024),
    successorId: z.string().uuid(),
  }).strict())
  .handler(async ({ data, context }) => {
    requireOwnerSuperadmin(context.user);
    await verifySupabasePassword(context.user.email, data.password, context.user.id);
    if (data.successorId === context.user.id) {
      throw new Error("Choose another approved user as the successor.");
    }

    const admin = getSupabaseAdminClient();
    const { data: successor, error: successorError } = await admin
      .from("profiles")
      .select("id, email, full_name, approved")
      .eq("id", data.successorId)
      .maybeSingle();
    if (successorError) throw new Error("Could not verify the selected successor.");
    if (!successor || successor.approved !== true) {
      throw new Error("The selected successor must be an approved user.");
    }

    const timestamp = new Date().toISOString();
    const { data: promoted, error: promoteError } = await admin
      .from("profiles")
      .update({ role: "admin", updated_at: timestamp })
      .eq("id", successor.id)
      .select("id, role")
      .single();
    if (promoteError || promoted?.role !== "admin") {
      throw new Error("Could not promote the selected successor. Your role was not changed.");
    }

    const { data: owner, error: demoteError } = await admin
      .from("profiles")
      .update({ role: "user", updated_at: new Date().toISOString() })
      .eq("id", context.user.id)
      .select("id, email, full_name, role")
      .single();
    if (demoteError) {
      throw new Error("The successor is now a Superadmin, but your role could not be changed. Both accounts currently retain Superadmin access.");
    }

    return {
      successor: { id: successor.id, email: successor.email, full_name: successor.full_name, role: "admin" },
      owner,
    };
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
  .handler(async ({ context }) => {
    const { data, error } = await getSupabaseUserClient(context.accessToken)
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
    const { data: saved, error: saveError } = await getSupabaseUserClient(context.accessToken)
      .rpc("save_active_print_template", {
        p_name: data.name,
        p_schema: data.schema_json,
      });
    if (saveError) throw new Error("Could not save the print template.");
    return saved;
  });

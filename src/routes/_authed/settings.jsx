import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, ImagePlus, Loader2, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { consultantMeta } from "@/lib/clinical";
import { getSupabaseClient } from "@/lib/supabase";
import { updateMyProfile } from "@/lib/server-fns";
import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/settings")({
  component: SettingsPage,
});

const BEHAVIOURS = [
  { value: "day_list", title: "Open the day list first", description: "Tapping a date shows that day's cases, then you open a case." },
  { value: "direct_case", title: "Open the case directly", description: "Tapping a day with a single case jumps straight to the patient record." },
];

function SettingsPage() {
  const { user, refresh, logout } = useAuth();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const behavior = user?.calendar_click_behavior || "day_list";

  const setBehavior = async (value) => {
    setSaving(true);
    try {
      await updateMyProfile({ data: { calendar_click_behavior: value } });
      await refresh();
      toast.success("Calendar behaviour updated");
    } catch (err) {
      toast.error(err?.message || "Could not save this preference");
    } finally {
      setSaving(false);
    }
  };

  const uploadBackground = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
        throw new Error("Choose an image smaller than 5 MB.");
      }
      const supabase = getSupabaseClient();
      const { error: uploadError } = await supabase.storage
        .from("profile-backgrounds")
        .upload(`${user.id}/background`, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("profile-backgrounds").getPublicUrl(`${user.id}/background`);
      await updateMyProfile({ data: { background_image_url: data.publicUrl } });
      await refresh();
      toast.success("Background updated");
    } catch (err) {
      toast.error(err?.message || "Could not upload the image");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const clearBackground = async () => {
    setUploading(true);
    try {
      const { error: removeError } = await getSupabaseClient()
        .storage.from("profile-backgrounds")
        .remove([`${user.id}/background`]);
      if (removeError) throw removeError;
      await updateMyProfile({ data: { background_image_url: "" } });
      await refresh();
      toast.success("Background removed");
    } catch (err) {
      toast.error(err?.message || "Could not remove the image");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="font-heading text-[clamp(1.4rem,3.5vw,2rem)] font-bold leading-tight">Settings</h1>
        <p className="text-[11px] text-muted-foreground">Your account, calendar behaviour and appearance.</p>
      </div>

      <section className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0F172A] text-sm font-bold text-white">
            {(user?.full_name || "KS").replace(/(Prof\.|Dr\.)\s*/g, "").slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-bold">{user?.full_name || "Staff member"}</p>
            <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
          </div>
          <span className="ml-auto rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-accent-foreground">
            {user?.role === "admin" ? "Superadmin" : "User"}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
          <div className="rounded-lg bg-[#F8FAFC] px-2.5 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Mapped consultant</p>
            <p className="mt-0.5 font-semibold">{user?.mapped_consultant_name || "Not mapped"}</p>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] px-2.5 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Case visibility</p>
            <p className="mt-0.5 font-semibold">
              {user?.role === "admin" || user?.can_view_all_cases ? "All cases" : "My consultant only"}
            </p>
          </div>
        </div>
        {user?.mapped_consultant_name ? (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: consultantMeta(user.mapped_consultant_name).color }} />
            Colour-coded on the calendar
          </p>
        ) : null}
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h2 className="flex items-center gap-1.5 font-heading text-sm font-bold">
          <CalendarDays className="h-4 w-4 text-primary" /> Calendar tap behaviour
        </h2>
        <div className="mt-2 space-y-2">
          {BEHAVIOURS.map((option) => (
            <button
              key={option.value}
              type="button"
              disabled={saving}
              onClick={() => setBehavior(option.value)}
              className={cn(
                "flex w-full items-start gap-2.5 rounded-[10px] border p-3 text-left transition-colors",
                behavior === option.value ? "border-primary bg-accent/60" : "border-[#E2E8F0] bg-white hover:border-primary/40"
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
                  behavior === option.value ? "border-primary" : "border-[#CBD5E1]"
                )}
              >
                {behavior === option.value ? <span className="h-2 w-2 rounded-full bg-primary" /> : null}
              </span>
              <span>
                <span className="block text-[12.5px] font-semibold">{option.title}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">{option.description}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h2 className="flex items-center gap-1.5 font-heading text-sm font-bold">
          <ImagePlus className="h-4 w-4 text-primary" /> Background image
        </h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">A soft overlay keeps every screen readable.</p>
        {user?.background_image_url ? (
          <div className="mt-2 overflow-hidden rounded-lg border border-[#E2E8F0]">
            <Image src={user.background_image_url} alt="Your background" fittingType="fill" className="h-32 w-full" />
          </div>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/*" onChange={uploadBackground} className="hidden" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-[12px] font-semibold"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
            {user?.background_image_url ? "Replace image" : "Upload image"}
          </button>
          {user?.background_image_url ? (
            <button
              type="button"
              onClick={clearBackground}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-red-50 px-3.5 text-[12px] font-semibold text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          ) : null}
        </div>
      </section>

      {user?.role === "admin" ? (
        <Link
          to="/admin"
          className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-card p-3.5 text-[12.5px] font-semibold hover:bg-secondary"
        >
          <ShieldCheck className="h-4 w-4 text-primary" /> Team access & print template
        </Link>
      ) : null}

      <button
        type="button"
        onClick={() => logout().catch((err) => toast.error(err?.message || "Could not sign out"))}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#E2E8F0] bg-white text-[13px] font-semibold text-foreground"
      >
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </div>
  );
}
import { useCallback, useEffect, useState } from "react";
import { Loader2, MailPlus, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { CONSULTANT_NAMES, consultantMeta } from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";
import { useAuth } from "@/lib/AuthContext";
import { inviteUser, listUsers, updateUserProfile } from "@/lib/server-fns";
import { Switch } from "@/components/ui/switch";

const selectCls = "h-9 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-2 text-[12px] outline-none focus:border-primary";

export default function UserManager() {
  const { settings } = useAppSettings();
  const { user: currentUser, refresh } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("user");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      setUsers(await listUsers());
    } catch (err) {
      const message = err?.message || "Could not load team members";
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const patch = async (id, data) => {
    try {
      const updated = await updateUserProfile({ data: { id, ...data } });
      setUsers((prev) => prev.map((user) => (user.id === id ? { ...user, ...updated } : user)));
      if (id === currentUser?.id) await refresh();
      toast.success("Access updated");
    } catch (err) {
      toast.error(err?.message || "Could not update access");
    }
  };

  const invite = async (event) => {
    event.preventDefault();
    if (!inviteEmail.trim()) return;
    setBusy(true);
    try {
      await inviteUser({ data: { email: inviteEmail.trim(), role: inviteRole } });
      toast.success("Invitation sent");
      setInviteEmail("");
      await load();
    } catch (err) {
      toast.error(err?.message || "Could not send the invitation");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={invite} className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h2 className="font-heading text-sm font-bold">Invite a team member</h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">They receive an email invite and join with the role you pick.</p>
        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="name@hospital.org"
            className="h-10 min-w-0 flex-1 rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-[13px] outline-none focus:border-primary"
          />
          <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)} className="h-10 rounded-[10px] border border-[#E2E8F0] bg-white px-2.5 text-[12px]">
            <option value="user">Consultant</option>
            <option value="admin">Superadmin</option>
          </select>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-[12px] font-semibold text-white disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MailPlus className="h-3.5 w-3.5" />} Invite
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-[#E2E8F0] bg-card">
        <div className="border-b border-[#E2E8F0] px-3.5 py-3">
          <h2 className="font-heading text-sm font-bold">Team access</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Assign KIST, AKB Center, or both. Users with both can switch their active workspace.
          </p>
        </div>

        {loading ? (
          <p className="px-3.5 py-6 text-center text-xs text-muted-foreground">Loading team…</p>
        ) : loadError ? (
          <p role="alert" className="px-3.5 py-6 text-center text-xs text-destructive">{loadError}</p>
        ) : (
          <ul className="divide-y divide-[#E2E8F0]">
            {users.map((u) => (
              <li key={u.id} className="px-3.5 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-bold text-secondary-foreground">
                      {u.role === "admin" ? <ShieldCheck className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold">{u.full_name || u.email}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{u.email}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground">
                      <Switch checked={u.approved === true} onCheckedChange={(approved) => patch(u.id, { approved })} />
                      Approved
                    </label>
                    <select value={u.role || "user"} onChange={(e) => patch(u.id, { role: e.target.value })} className="h-8 w-28 rounded-full border border-[#E2E8F0] bg-white px-2 text-[11px] font-semibold outline-none focus:border-primary">
                      <option value="user">User</option>
                      <option value="admin">Superadmin</option>
                    </select>
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_180px_auto] sm:items-center">
                  <input
                    list={`consultants-${u.id}`}
                    aria-label={`Mapped consultant for ${u.full_name || u.email}`}
                    value={u.mapped_consultant_name || ""}
                    onChange={(e) => setUsers((prev) => prev.map((user) => (
                      user.id === u.id ? { ...user, mapped_consultant_name: e.target.value } : user
                    )))}
                    onBlur={(e) => patch(u.id, { mapped_consultant_name: e.target.value || null })}
                    placeholder="No consultant mapped"
                    className={`${selectCls} uppercase`}
                  />
                  <datalist id={`consultants-${u.id}`}>
                    {CONSULTANT_NAMES.map((name) => (
                      <option key={name} value={name}>{consultantMeta(name, settings).short}</option>
                    ))}
                  </datalist>
                  <select
                    aria-label={`Data access for ${u.full_name || u.email}`}
                    value={
                      u.data_sources?.includes("kist") && u.data_sources?.includes("akb")
                        ? "both"
                        : u.data_sources?.includes("akb") ? "akb" : "kist"
                    }
                    onChange={(e) => patch(u.id, {
                      data_sources: e.target.value === "both" ? ["kist", "akb"] : [e.target.value],
                    })}
                    className={selectCls}
                  >
                    <option value="kist">KIST only</option>
                    <option value="akb">AKB Center only</option>
                    <option value="both">Both workspaces</option>
                  </select>
                  <label className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                    <Switch
                      checked={u.can_view_all_cases === true}
                      onCheckedChange={(checked) => patch(u.id, { can_view_all_cases: checked })}
                    />
                    View all cases
                  </label>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
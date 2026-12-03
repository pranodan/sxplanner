import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Loader2, MailPlus, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { CONSULTANT_NAMES, consultantMeta } from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";
import { useAuth } from "@/lib/AuthContext";
import { inviteUser, listConsultantOptions, listUsers, transferSuperadmin, updateUserProfile, verifySuperadminPassword } from "@/lib/server-fns";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const selectCls = "h-9 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-2 text-[12px] outline-none focus:border-primary";

export default function UserManager() {
  const navigate = useNavigate();
  const { settings } = useAppSettings();
  const { user: currentUser, refresh } = useAuth();
  const {
    data: akbConsultants = [],
    error: consultantOptionsError,
    isPending: loadingAkbConsultants,
    refetch: refetchAkbConsultants,
  } = useQuery({
    queryKey: ["admin", "consultant-options", "akb"],
    queryFn: () => listConsultantOptions({ data: { dataSource: "akb" } }),
    enabled: currentUser?.role === "admin",
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("user");
  const [busy, setBusy] = useState(false);
  const [successionOpen, setSuccessionOpen] = useState(false);
  const [successionStep, setSuccessionStep] = useState("password");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [successorId, setSuccessorId] = useState("");
  const [successionBusy, setSuccessionBusy] = useState(false);
  const [successionError, setSuccessionError] = useState("");
  const consultantNames = [...new Set([
    ...CONSULTANT_NAMES,
    ...Object.keys(settings.consultants || {}),
    ...akbConsultants,
  ])].sort((left, right) => left.localeCompare(right));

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

  const openSuccessionFlow = () => {
    setSuccessionStep("password");
    setOwnerPassword("");
    setSuccessorId("");
    setSuccessionError("");
    setSuccessionOpen(true);
  };

  const handleSuccessionOpenChange = (open) => {
    setSuccessionOpen(open);
    if (!open) {
      setOwnerPassword("");
      setSuccessorId("");
      setSuccessionError("");
      setSuccessionStep("password");
    }
  };

  const verifyOwnerPassword = async (event) => {
    event.preventDefault();
    setSuccessionError("");
    setSuccessionBusy(true);
    try {
      await verifySuperadminPassword({ data: { password: ownerPassword } });
      setSuccessionStep("successor");
    } catch (err) {
      setSuccessionError(err?.message || "The password could not be verified.");
    } finally {
      setSuccessionBusy(false);
    }
  };

  const transferOwnerRole = async (event) => {
    event.preventDefault();
    setSuccessionError("");
    setSuccessionBusy(true);
    try {
      await transferSuperadmin({ data: { password: ownerPassword, successorId } });
      handleSuccessionOpenChange(false);
      toast.success("Superadmin role transferred.");
      await refresh();
      await navigate({ to: "/", replace: true });
    } catch (err) {
      setSuccessionError(err?.message || "Could not transfer the Superadmin role.");
    } finally {
      setSuccessionBusy(false);
    }
  };

  return (
    <>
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
          {loadingAkbConsultants ? (
            <p className="mt-1 text-[10px] text-muted-foreground">Loading AKB consultant names…</p>
          ) : consultantOptionsError ? (
            <p role="alert" className="mt-1 text-[10px] text-destructive">
              Could not load AKB consultant names.{" "}
              <button type="button" onClick={() => refetchAkbConsultants()} className="font-semibold underline">
                Retry
              </button>
            </p>
          ) : null}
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
                    {u.email?.trim().toLowerCase() === "cbjdsports@gmail.com" ? (
                      u.id === currentUser?.id ? (
                        <button
                          type="button"
                          onClick={openSuccessionFlow}
                          className="h-8 rounded-full border border-amber-300 bg-amber-50 px-3 text-[10px] font-bold text-amber-900"
                        >
                          Transfer &amp; step down
                        </button>
                      ) : (
                        <span className="rounded-full border border-[#E2E8F0] bg-secondary px-3 py-1.5 text-[10px] font-bold">
                          Protected Superadmin
                        </span>
                      )
                    ) : (
                      <select value={u.role || "user"} onChange={(e) => patch(u.id, { role: e.target.value })} className="h-8 w-28 rounded-full border border-[#E2E8F0] bg-white px-2 text-[11px] font-semibold outline-none focus:border-primary">
                        <option value="user">User</option>
                        <option value="admin">Superadmin</option>
                      </select>
                    )}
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
                    {consultantNames.map((name) => (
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
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Consultant mappings may be shared by multiple users.
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
    <Dialog open={successionOpen} onOpenChange={handleSuccessionOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Transfer Superadmin role</DialogTitle>
          <DialogDescription>
            Confirm your password first. Then choose an approved successor; they will be promoted before your account is stepped down.
          </DialogDescription>
        </DialogHeader>
        {successionStep === "password" ? (
          <form onSubmit={verifyOwnerPassword} className="space-y-3">
            <label className="block space-y-1 text-[11px] font-semibold">
              Current account password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={ownerPassword}
                onChange={(event) => setOwnerPassword(event.target.value)}
                className={selectCls}
              />
            </label>
            {successionError ? <p role="alert" className="text-[11px] text-destructive">{successionError}</p> : null}
            <DialogFooter>
              <button
                type="button"
                onClick={() => handleSuccessionOpenChange(false)}
                className="h-9 rounded-full border border-[#E2E8F0] px-4 text-[11px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={successionBusy || !ownerPassword}
                className="inline-flex h-9 items-center gap-2 rounded-full bg-primary px-4 text-[11px] font-semibold text-white disabled:opacity-60"
              >
                {successionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Verify password
              </button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={transferOwnerRole} className="space-y-3">
            <label className="block space-y-1 text-[11px] font-semibold">
              Choose the next Superadmin
              <select
                required
                value={successorId}
                onChange={(event) => setSuccessorId(event.target.value)}
                className={selectCls}
              >
                <option value="">Select an approved user</option>
                {users
                  .filter((candidate) => candidate.id !== currentUser?.id && candidate.approved === true)
                  .map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.full_name || candidate.email} — {candidate.email}
                    </option>
                  ))}
              </select>
            </label>
            {!users.some((candidate) => candidate.id !== currentUser?.id && candidate.approved === true) ? (
              <p className="text-[11px] text-amber-800">There are no other approved users to promote.</p>
            ) : null}
            {successionError ? <p role="alert" className="text-[11px] text-destructive">{successionError}</p> : null}
            <DialogFooter>
              <button
                type="button"
                onClick={() => {
                  setSuccessionStep("password");
                  setSuccessionError("");
                }}
                className="h-9 rounded-full border border-[#E2E8F0] px-4 text-[11px] font-semibold"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={successionBusy || !successorId}
                className="inline-flex h-9 items-center gap-2 rounded-full bg-primary px-4 text-[11px] font-semibold text-white disabled:opacity-60"
              >
                {successionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Assign Superadmin and step down
              </button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
    </>
  );
}
import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { deleteCase, getCase, updateCase } from "@/lib/useClinical";
import { usePrintTemplate } from "@/lib/usePrintTemplate";
import CaseDetail from "@/components/cases/CaseDetail";
import CaseForm from "@/components/cases/CaseForm";
import PrintPreview from "@/components/print/PrintPreview";
import AKBPrintPreview from "@/components/print/AKBPrintPreview";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authed/cases/$caseId")({
  component: CaseDetailPage,
});

function CaseDetailPage() {
  const { caseId } = Route.useParams();
  const { user, activeDataSource } = useAuth();
  const navigate = useNavigate();
  const { template } = usePrintTemplate();
  const [caseItem, setCaseItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCaseItem(null);
    setEditing(false);
    setPrinting(false);
    getCase(caseId, activeDataSource)
      .then((record) => active && setCaseItem(record))
      .catch(() => active && setCaseItem(null))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [caseId, activeDataSource]);

  const isOwner = caseItem && user && caseItem.created_by_id === user.id;
  const canEdit = user?.role === "admin" || isOwner;
  const canDelete = canEdit;

  const save = async (payload) => {
    setSaving(true);
    try {
      const updated = await updateCase(caseId, payload, activeDataSource);
      setCaseItem(updated);
      setEditing(false);
      toast.success("Case updated");
    } catch (err) {
      toast.error(err?.message || "Could not update this case");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      await deleteCase(caseId, activeDataSource);
      toast.success("Case deleted");
      navigate({ to: "/calendar" });
    } catch (err) {
      toast.error(err?.message || "Could not delete this case");
    }
  };

  if (loading) {
    return <p className="py-16 text-center text-xs text-muted-foreground">Loading case…</p>;
  }

  if (!caseItem) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm font-semibold">This case is not available</p>
        <p className="mt-1 text-xs text-muted-foreground">It may belong to another consultant's schedule.</p>
        <button type="button" onClick={() => navigate({ to: "/calendar" })} className="mt-3 rounded-full bg-primary px-4 py-2 text-[12px] font-semibold text-white">
          Back to calendar
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate({ to: "/calendar", search: { date: caseItem.surgery_date } })}
          aria-label="Back to calendar"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-muted-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h1 className="font-heading text-base font-bold">{activeDataSource === "akb" ? "AKB Center case" : "KIST case"}</h1>
      </div>

      {editing ? (
        <CaseForm initial={caseItem} onSubmit={save} onCancel={() => setEditing(false)} submitting={saving} />
      ) : (
        <CaseDetail
          caseItem={caseItem}
          canEdit={canEdit}
          canDelete={canDelete}
          onEdit={() => setEditing(true)}
          onDelete={() => setConfirmOpen(true)}
          onPrint={() => setPrinting(true)}
        />
      )}

      {printing ? (
        activeDataSource === "akb"
          ? <AKBPrintPreview caseItem={caseItem} onClose={() => setPrinting(false)} />
          : <PrintPreview caseItem={caseItem} template={template} onClose={() => setPrinting(false)} />
      ) : null}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this case?</AlertDialogTitle>
            <AlertDialogDescription>
              {caseItem.patient_name?.toUpperCase()}'s record on {caseItem.surgery_date} will be removed from the schedule. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep case</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
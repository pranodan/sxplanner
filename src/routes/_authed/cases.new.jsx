import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { createCase, useClinical } from "@/lib/useClinical";
import { useAuth } from "@/lib/AuthContext";
import CaseForm from "@/components/cases/CaseForm";

export const Route = createFileRoute("/_authed/cases/new")({
  component: NewCasePage,
});

function NewCasePage() {
  const navigate = useNavigate();
  const { cases, dataSource } = useClinical();
  const { activeDataSource } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const submit = async (payload) => {
    setSubmitting(true);
    try {
      await createCase(payload, dataSource);
      toast.success("Case saved to the schedule");
      navigate({ to: "/calendar", search: { date: payload.surgery_date } });
    } catch (err) {
      toast.error(err?.message || "Could not save this case");
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate({ to: "/" })}
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-muted-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="font-heading text-lg font-bold leading-tight">{activeDataSource === "akb" ? "New AKB Center entry" : "New KIST entry"}</h1>
          <p className="text-[11px] text-muted-foreground">
            {activeDataSource === "akb" ? "Fields are tailored to the AKB Center sheet." : "All fields required except package type."}
          </p>
        </div>
      </div>

      <CaseForm
        existingCases={cases}
        onSubmit={submit}
        onCancel={() => navigate({ to: "/" })}
        submitting={submitting}
      />
    </div>
  );
}
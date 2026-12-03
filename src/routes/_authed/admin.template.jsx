import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { usePrintTemplate } from "@/lib/usePrintTemplate";
import { useClinical } from "@/lib/useClinical";
import TemplateEditor from "@/components/admin/TemplateEditor";
import PrintReport from "@/components/print/PrintReport";

export const Route = createFileRoute("/_authed/admin/template")({
  component: TemplatePage,
});

const SAMPLE = {
  patient_name: "Sita Gurung",
  patient_age: "54",
  sex: "Female",
  consultant: "Prof. Dr. Amit Joshi",
  chronic_diseases: ["HTM"],
  diagnosis: "Grade IV osteoarthritis",
  surgery_date: new Date().toISOString().slice(0, 10),
  side: "Left",
  procedure: "Total knee arthroplasty",
  anesthesia: "SAB",
  npo_status: "MNPO",
  graft_harvest: ["Hamstring"],
  contact_number: "9800000000",
  financial_coverage: "Insurance",
  package_type: "",
  referral_application: "OPD referral",
  implant: "TKA prosthesis size 3",
  created_date: new Date().toISOString(),
};

function TemplatePage() {
  const { template, loading, save } = usePrintTemplate();
  const { cases } = useClinical();
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(template);

  useEffect(() => {
    setDraft(template);
  }, [template]);

  const previewCase = cases[0] || SAMPLE;

  const handleSave = async (next) => {
    setSaving(true);
    try {
      await save(next);
      toast.success("Print template saved");
    } catch (err) {
      toast.error(err?.message || "Could not save the template");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="py-10 text-center text-xs text-muted-foreground">Loading template…</p>;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <TemplateEditor template={draft} onChange={setDraft} onSave={handleSave} saving={saving} />
      <div>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Live preview</p>
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
          <PrintReport caseItem={previewCase} template={draft} />
        </div>
      </div>
    </div>
  );
}
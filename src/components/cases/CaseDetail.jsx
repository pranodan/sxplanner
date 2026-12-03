import { AlertTriangle, Pencil, Phone, Printer, Share2, Trash2 } from "lucide-react";
import { chronicSummary, consultantMeta, fmtLong, graftSummary, missingFields } from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";
import { useAuth } from "@/lib/AuthContext";
import { shareSummary } from "@/lib/export";
import { toast } from "sonner";

function Row({ label, value, wide }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-[13.5px] font-medium leading-snug text-foreground uppercase">{value || "—"}</p>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
      <h2 className="mb-3 font-heading text-[13px] font-bold uppercase tracking-wide text-primary">{title}</h2>
      <div className="grid grid-cols-2 gap-x-3 gap-y-3">{children}</div>
    </section>
  );
}

export default function CaseDetail({ caseItem, canEdit, canDelete, onEdit, onDelete, onPrint }) {
  const { settings } = useAppSettings();
  const { activeDataSource } = useAuth();
  const isAkb = activeDataSource === "akb";
  const meta = consultantMeta(caseItem.consultant, settings);
  const missing = missingFields(caseItem);

  const share = async () => {
    const text = [
      `${activeDataSource === "akb" ? "AKB Center" : settings.app_name} — ${caseItem.patient_name}`,
      `${caseItem.patient_age} yrs · ${caseItem.sex} · ${caseItem.side}`,
      `Consultant: ${meta.short}`,
      `Date: ${fmtLong(caseItem.surgery_date)}`,
      `Procedure: ${caseItem.procedure}`,
      `Diagnosis: ${caseItem.diagnosis}`,
      `Anaesthesia: ${caseItem.anesthesia} · NPO ${caseItem.npo_status}`,
      `Contact: ${caseItem.contact_number}`,
    ].join("\n");
    const result = await shareSummary(`Case — ${caseItem.patient_name}`.toUpperCase(), text.toUpperCase());
    if (result === "copied") toast.success("Case summary copied");
    if (result === "unsupported") toast.error("Sharing is not available on this device");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E2E8F0] bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide" style={{ backgroundColor: `${meta.color}14`, color: meta.color }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
              {meta.short}
            </span>
            <h1 className="mt-2 font-heading text-[22px] font-bold leading-tight uppercase">{caseItem.patient_name}</h1>
            <p className="mt-1 text-xs text-muted-foreground uppercase">
              {[caseItem.patient_age && `${caseItem.patient_age} yrs`, caseItem.sex, caseItem.side && `${caseItem.side} side`].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-1 text-[13px] font-semibold text-foreground uppercase">{fmtLong(caseItem.surgery_date)}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {caseItem.contact_number ? (
              <a
                href={`tel:${caseItem.contact_number}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3 text-[12px] font-semibold text-white"
              >
                <Phone className="h-3.5 w-3.5" /> Call
              </a>
            ) : null}
          </div>
        </div>

        {missing.length > 0 ? (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
            <AlertTriangle className="h-3.5 w-3.5" /> Missing: {missing.join(", ")}
          </p>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button type="button" onClick={onPrint} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-secondary text-[12px] font-semibold text-secondary-foreground hover:bg-accent">
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button type="button" onClick={share} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-secondary text-[12px] font-semibold text-secondary-foreground hover:bg-accent">
            <Share2 className="h-3.5 w-3.5" /> Share
          </button>
          {canEdit ? (
            <button type="button" onClick={onEdit} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-secondary text-[12px] font-semibold text-secondary-foreground hover:bg-accent">
              <Pencil className="h-3.5 w-3.5" /> Edit
            </button>
          ) : null}
          {canDelete ? (
            <button type="button" onClick={onDelete} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-red-50 text-[12px] font-semibold text-red-600 hover:bg-red-100">
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          ) : null}
        </div>
      </div>

      <Section title="Patient">
        <Row label="Name of the patient" value={caseItem.patient_name} />
        <Row label="Age" value={caseItem.patient_age} />
        <Row label="Sex" value={caseItem.sex} />
        <Row label="Contact number" value={caseItem.contact_number} />
      </Section>

      <Section title="Clinical">
        <Row label="Diagnosis" value={caseItem.diagnosis} wide />
        <Row label="Chronic diseases" value={chronicSummary(caseItem)} />
        {!isAkb ? <Row label="Implant" value={caseItem.implant} /> : null}
      </Section>

      <Section title="Surgery">
        <Row label="Consultant in charge" value={meta.short} wide />
        <Row label="Date of surgery" value={fmtLong(caseItem.surgery_date)} />
        <Row label="Side to be operated" value={caseItem.side} />
        <Row label="Procedure" value={caseItem.procedure} wide />
        <Row label="Graft harvest" value={isAkb ? caseItem.graft_harvest?.join(", ") : graftSummary(caseItem)} />
        {isAkb ? <Row label="Any specific mention" value={caseItem.graft_other} wide /> : null}
      </Section>

      <Section title="Anaesthesia & logistics">
        <Row label="Type of anesthesia" value={caseItem.anesthesia} />
        <Row label="NPO status" value={caseItem.npo_status} />
        {!isAkb ? (
          <>
            <Row label="Financial coverage" value={caseItem.financial_coverage} />
            <Row label="Package type" value={caseItem.package_type} />
            <Row label="Referral application" value={caseItem.referral_application} wide />
          </>
        ) : null}
        <Row label="Timestamp" value={caseItem.created_date ? new Date(caseItem.created_date).toLocaleString("en-GB") : "—"} wide />
      </Section>
    </div>
  );
}
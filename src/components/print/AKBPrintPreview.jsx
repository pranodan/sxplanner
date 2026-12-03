import { useMemo, useState } from "react";
import { Printer, X } from "lucide-react";
import { chronicSummary, fmtLong, parseISO } from "@/lib/clinical";

const NEPALI_WEEKDAYS = ["आइतबार", "सोमबार", "मङ्गलबार", "बुधबार", "बिहिबार", "शुक्रबार", "शनिबार"];
const PRINT_MODES = [
  { value: "day-before", label: "One day prior admission" },
  { value: "same-day", label: "Same day admission" },
  { value: "custom", label: "Custom instructions" },
];

function nepaliWeekday(isoDate) {
  const date = parseISO(isoDate);
  return date ? NEPALI_WEEKDAYS[date.getDay()] : "";
}

function instructionsFor(mode, surgeryDate) {
  const surgeryDay = nepaliWeekday(surgeryDate);
  const admissionDay = surgeryDate ? nepaliWeekday(addDays(surgeryDate, -1)) : "";
  const admissionInstruction = mode === "same-day"
    ? `${surgeryDay} बिहान ७:३० बजे भित्र भर्ना हुनुहोस्।`
    : `${admissionDay} साँझ ५ बजे भित्र भर्ना हुनुहोस्।`;

  return [
    "चिह्न लगाएका अप्रेशन पूर्व गराइने नियमित जाँचहरू गराउनुहोस्।",
    "□ Complete Blood Count (CBC)",
    "□ PT, INR",
    "□ Renal Function Test (RFT)",
    "□ Liver Function Test (LFT)",
    "□ Random Blood Sugar (RBS)",
    "□ Serology (HIV, HBsAg, Anti-HCV)",
    "□ Urine RE/ME",
    "□ Chest X-ray PA view",
    "□ Electrocardiogram (ECG)",
    "जाँचहरूको नतिजा आएपछि एनेस्थियोलोजिस्ट चिकित्सकलाई भेट गर्नुहोस्।",
    admissionInstruction,
    `${admissionDay} राति १२ बजे देखि मुखबाट केही पनि नखानुहोस्।`,
    `${surgeryDay} अप्रेशन हुनेछ।`,
  ].join("\n");
}

function addDays(isoDate, days) {
  const date = parseISO(isoDate);
  if (!date) return "";
  date.setDate(date.getDate() + days);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export default function AKBPrintPreview({ caseItem, onClose }) {
  const [mode, setMode] = useState("day-before");
  const [customInstructions, setCustomInstructions] = useState("");
  const instructions = useMemo(
    () => mode === "custom" ? customInstructions : instructionsFor(mode, caseItem?.surgery_date),
    [caseItem?.surgery_date, customInstructions, mode],
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[rgba(15,23,42,0.65)] backdrop-blur-sm">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <p className="truncate font-heading text-sm font-semibold text-white">AKB Center print preview</p>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="akb-print-mode">Admission instructions</label>
          <select
            id="akb-print-mode"
            value={mode}
            onChange={(event) => setMode(event.target.value)}
            className="h-10 rounded-full border border-white/20 bg-white px-3 text-xs font-semibold text-slate-900"
          >
            {PRINT_MODES.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-semibold text-white"
          >
            <Printer className="h-4 w-4" /> Print
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AKB print preview"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      {mode === "custom" ? (
        <div className="no-print border-b border-white/10 px-4 py-3">
          <label htmlFor="akb-custom-instructions" className="mb-1 block text-xs font-semibold text-white">
            Custom pre-op instructions
          </label>
          <textarea
            id="akb-custom-instructions"
            value={customInstructions}
            onChange={(event) => setCustomInstructions(event.target.value)}
            rows={3}
            className="w-full rounded-lg border border-white/20 bg-white p-2 text-sm text-slate-900"
          />
        </div>
      ) : null}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6">
        <article className="print-sheet mx-auto max-w-[820px] bg-white px-6 py-7 text-slate-900 sm:px-10 sm:py-10">
          <style>{`
            @media print {
              @page:first { margin: 45mm 1in 1in; }
              @page { margin: 1in; }
              .akb-preop { break-inside: avoid; page-break-inside: avoid; }
            }
          `}</style>
          <header className="border-b border-slate-400 pb-3 text-center">
            <h1 className="font-heading text-xl font-bold uppercase">Surgical Admission Appointment</h1>
          </header>

          <section className="mt-5 break-inside-avoid">
            <h2 className="border-b border-slate-300 pb-1 text-sm font-bold uppercase">Patient Information</h2>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
              <p><strong>Patient Name</strong><br /><span className="uppercase">{caseItem.patient_name || "—"}</span></p>
              <p><strong>Age</strong><br /><span className="uppercase">{caseItem.patient_age || "—"}</span></p>
              <p><strong>Sex</strong><br /><span className="uppercase">{caseItem.sex || "—"}</span></p>
              <p><strong>Consultant in Charge</strong><br /><span className="uppercase">{caseItem.consultant || "—"}</span></p>
              <p className="sm:col-span-2"><strong>Chronic Diseases</strong><br /><span className="uppercase">{chronicSummary(caseItem) || "—"}</span></p>
            </div>
          </section>

          <section className="mt-5 break-inside-avoid">
            <h2 className="border-b border-slate-300 pb-1 text-sm font-bold uppercase">Surgery Details</h2>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
              <p><strong>Diagnosis</strong><br /><span className="uppercase">{caseItem.diagnosis || "—"}</span></p>
              <p><strong>Date of Surgery</strong><br /><span className="uppercase">{caseItem.surgery_date ? fmtLong(caseItem.surgery_date) : "—"}</span></p>
              <p><strong>Procedure</strong><br /><span className="uppercase">{caseItem.procedure || "—"}</span></p>
              <p><strong>Side to be Operated</strong><br /><span className="uppercase">{caseItem.side || "—"}</span></p>
              <p><strong>Type of Anesthesia</strong><br /><span className="uppercase">{caseItem.anesthesia || "—"}</span></p>
              <p><strong>NPO Status</strong><br /><span className="uppercase">{caseItem.npo_status || "—"}</span></p>
              <p><strong>Graft Harvest</strong><br /><span className="uppercase">{caseItem.graft_harvest?.join(", ") || "—"}</span></p>
              <p><strong>Specific Mention</strong><br /><span className="uppercase">{caseItem.graft_other || "—"}</span></p>
            </div>
          </section>

          <section className="akb-preop mt-5">
            <h2 className="border-b border-slate-300 pb-1 text-sm font-bold uppercase">Pre-Op Instructions</h2>
            <p className="mt-3 whitespace-pre-line border border-slate-900 p-3 text-sm leading-relaxed">
              {instructions || " "}
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}

import { useState } from "react";
import { AlertCircle, Loader2, Save } from "lucide-react";
import {
  ANESTHESIA_OPTIONS,
  CHRONIC_OPTIONS,
  CONSULTANT_NAMES,
  COVERAGE_OPTIONS,
  GRAFT_OPTIONS,
  NPO_OPTIONS,
  SEX_OPTIONS,
  SIDE_OPTIONS,
  todayISO,
  consultantMeta,
  caseRuleWarnings,
} from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";

const EMPTY = {
  patient_name: "",
  patient_age: "",
  sex: "",
  consultant: "",
  chronic_diseases: [],
  chronic_disease_other: "",
  diagnosis: "",
  surgery_date: todayISO(),
  side: "",
  procedure: "",
  anesthesia: "",
  npo_status: "",
  graft_harvest: [],
  graft_other: "",
  contact_number: "",
  financial_coverage: "",
  package_type: "",
  referral_application: "",
  implant: "",
};

function Field({ label, required, error, children, hint }) {
  return (
    <div>
      <label className="flex items-baseline gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
        {required ? <span className="text-red-500">*</span> : <span className="text-[9px] font-normal normal-case">(optional)</span>}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint && !error ? <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-red-600">
          <AlertCircle className="h-3 w-3" /> {error}
        </p>
      ) : null}
    </div>
  );
}

const inputCls =
  "h-11 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-foreground uppercase outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/15";

function Pills({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const active = value === option;
        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={cn(
              "min-h-[40px] rounded-full border px-3.5 text-[13px] font-medium uppercase transition-colors",
              active ? "border-primary bg-primary text-white" : "border-[#E2E8F0] bg-white text-foreground hover:border-primary/40"
            )}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

function Checks({ options, value, onChange }) {
  const toggle = (option) => {
    const has = value.includes(option);
    let next = has ? value.filter((v) => v !== option) : [...value, option];
    if (!has && option === "None") next = ["None"];
    if (!has && option !== "None") next = next.filter((v) => v !== "None");
    onChange(next);
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const active = value.includes(option);
        return (
          <button
            key={option}
            type="button"
            onClick={() => toggle(option)}
            className={cn(
              "min-h-[40px] rounded-full border px-3.5 text-[13px] font-medium uppercase transition-colors",
              active ? "border-primary bg-accent text-accent-foreground" : "border-[#E2E8F0] bg-white text-foreground hover:border-primary/40"
            )}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

export default function CaseForm({ initial, onSubmit, onCancel, submitting, existingCases = [] }) {
  const { settings } = useAppSettings();
  const { activeDataSource } = useAuth();
  const isAkb = activeDataSource === "akb";
  const [form, setForm] = useState(() => ({ ...EMPTY, ...(initial || {}) }));
  const [errors, setErrors] = useState({});
  const consultantOptions = [...new Set(existingCases.map((item) => item.consultant).filter(Boolean))];
  const warnings = initial ? [] : caseRuleWarnings(form, existingCases, settings);

  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    const required = [
      ["patient_name", "Patient name is required"],
      ["patient_age", "Age is required"],
      ["sex", "Select the patient's sex"],
      ["consultant", "Select the consultant in charge"],
      ["diagnosis", "Diagnosis is required"],
      ["surgery_date", "Date of surgery is required"],
      ["side", "Select the side to be operated"],
      ["procedure", "Procedure is required"],
      ["anesthesia", "Select the type of anesthesia"],
      ["npo_status", "Select the NPO status"],
      ["contact_number", "Contact number is required"],
    ];
    if (!isAkb) {
      required.push(
        ["financial_coverage", "Select the financial coverage"],
        ["referral_application", "Referral application is required"],
        ["implant", "Implant is required"],
      );
    }
    required.forEach(([key, message]) => {
      if (!String(form[key] || "").trim()) next[key] = message;
    });
    if (!form.chronic_diseases.length) next.chronic_diseases = "Select at least one option";
    if (form.chronic_diseases.includes("Any other (mention)") && !form.chronic_disease_other.trim()) {
      next.chronic_disease_other = "Mention the condition";
    }
    if (!form.graft_harvest.length) next.graft_harvest = "Select at least one option";
    if (form.graft_harvest.includes("Other (mention)") && !form.graft_other.trim()) {
      next.graft_other = "Mention the graft";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = (event) => {
    event.preventDefault();
    if (!validate()) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const payload = {
      ...form,
      patient_name: form.patient_name.trim(),
      patient_age: String(form.patient_age).trim(),
      diagnosis: form.diagnosis.trim(),
      procedure: form.procedure.trim(),
      contact_number: form.contact_number.trim(),
      referral_application: form.referral_application.trim(),
      implant: form.implant.trim(),
      package_type: form.package_type.trim(),
    };
    if (!payload.chronic_diseases.includes("Any other (mention)")) payload.chronic_disease_other = "";
    if (!isAkb && !payload.graft_harvest.includes("Other (mention)")) payload.graft_other = "";
    onSubmit(payload);
  };

  const errorCount = Object.keys(errors).length;

  return (
    <form onSubmit={submit} className="space-y-5 pb-24">
      {errorCount > 0 ? (
        <div className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2.5 text-[12px] font-medium text-red-700">
          {errorCount} field{errorCount === 1 ? "" : "s"} need attention before this case can be saved.
        </div>
      ) : null}
      {warnings.length > 0 ? (
        <div role="status" className="rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-800">
          <p className="font-semibold">Please review these scheduling warnings:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {warnings.map((warning) => <li key={warning}>{warning}</li>)}
          </ul>
          <p className="mt-1">You can still save this case.</p>
        </div>
      ) : null}

      <section className="space-y-3.5 rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h2 className="font-heading text-sm font-bold">Patient</h2>
        <Field label="Name of the patient" required error={errors.patient_name}>
          <input className={inputCls} value={form.patient_name} onChange={(e) => set("patient_name", e.target.value)} placeholder="Full name" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Age of the patient" required error={errors.patient_age}>
            <input className={inputCls} value={form.patient_age} onChange={(e) => set("patient_age", e.target.value)} placeholder="e.g. 54" inputMode="numeric" />
          </Field>
          <Field label="Contact number" required error={errors.contact_number}>
            <input className={inputCls} value={form.contact_number} onChange={(e) => set("contact_number", e.target.value)} placeholder="98XXXXXXXX" inputMode="tel" />
          </Field>
        </div>
        <Field label="Sex" required error={errors.sex}>
          <Pills options={SEX_OPTIONS} value={form.sex} onChange={(v) => set("sex", v)} />
        </Field>
      </section>

      <section className="space-y-3.5 rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h2 className="font-heading text-sm font-bold">Clinical</h2>
        <Field label="Diagnosis" required error={errors.diagnosis}>
          <input className={inputCls} value={form.diagnosis} onChange={(e) => set("diagnosis", e.target.value)} placeholder="e.g. Grade IV osteoarthritis" />
        </Field>
        <Field label="Any chronic diseases" required error={errors.chronic_diseases}>
          <Checks options={CHRONIC_OPTIONS} value={form.chronic_diseases} onChange={(v) => set("chronic_diseases", v)} />
        </Field>
        {form.chronic_diseases.includes("Any other (mention)") ? (
          <Field label="Mention the condition" required error={errors.chronic_disease_other}>
            <input className={inputCls} value={form.chronic_disease_other} onChange={(e) => set("chronic_disease_other", e.target.value)} placeholder="e.g. COPD" />
          </Field>
        ) : null}
        {!isAkb ? (
          <Field label="Implant" required error={errors.implant}>
            <input className={inputCls} value={form.implant} onChange={(e) => set("implant", e.target.value)} placeholder="e.g. TKA prosthesis size 3" />
          </Field>
        ) : null}
      </section>

      <section className="space-y-3.5 rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h2 className="font-heading text-sm font-bold">Surgery</h2>
        <Field label="Consultant in charge" required error={errors.consultant}>
          {isAkb ? (
            <>
              <input
                className={inputCls}
                list="akb-consultant-options"
                value={form.consultant}
                onChange={(e) => set("consultant", e.target.value)}
                placeholder="Consultant name"
              />
              <datalist id="akb-consultant-options">
                {consultantOptions.map((name) => <option key={name} value={name} />)}
              </datalist>
            </>
          ) : (
            <select className={inputCls} value={form.consultant} onChange={(e) => set("consultant", e.target.value)}>
              <option value="">Select consultant</option>
              {CONSULTANT_NAMES.map((name) => (
                <option key={name} value={name}>
                  {consultantMeta(name, settings).short}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Date of surgery" required error={errors.surgery_date}>
          <input type="date" className={inputCls} value={form.surgery_date} onChange={(e) => set("surgery_date", e.target.value)} />
        </Field>
        <Field label="Procedure" required error={errors.procedure}>
          <input className={inputCls} value={form.procedure} onChange={(e) => set("procedure", e.target.value)} placeholder="e.g. Total knee arthroplasty" />
        </Field>
        <Field label="Side to be operated" required error={errors.side}>
          <Pills options={SIDE_OPTIONS} value={form.side} onChange={(v) => set("side", v)} />
        </Field>
        <Field label="Graft harvest" required error={errors.graft_harvest}>
          <Checks options={GRAFT_OPTIONS} value={form.graft_harvest} onChange={(v) => set("graft_harvest", v)} />
        </Field>
        {form.graft_harvest.includes("Other (mention)") && !isAkb ? (
          <Field label="Mention the graft" required error={errors.graft_other}>
            <input className={inputCls} value={form.graft_other} onChange={(e) => set("graft_other", e.target.value)} placeholder="e.g. Achilles allograft" />
          </Field>
        ) : null}
        {isAkb ? (
          <Field label="Any specific mention">
            <input className={inputCls} value={form.graft_other} onChange={(e) => set("graft_other", e.target.value)} placeholder="Additional note" />
          </Field>
        ) : null}
      </section>

      <section className="space-y-3.5 rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h2 className="font-heading text-sm font-bold">Anaesthesia & logistics</h2>
        <Field label="Type of anesthesia" required error={errors.anesthesia}>
          <Pills options={ANESTHESIA_OPTIONS} value={form.anesthesia} onChange={(v) => set("anesthesia", v)} />
        </Field>
        <Field label="NPO status" required error={errors.npo_status}>
          <Pills options={NPO_OPTIONS} value={form.npo_status} onChange={(v) => set("npo_status", v)} />
        </Field>
        {!isAkb ? (
          <>
            <Field label="Financial coverage" required error={errors.financial_coverage}>
              <Pills options={COVERAGE_OPTIONS} value={form.financial_coverage} onChange={(v) => set("financial_coverage", v)} />
            </Field>
            <Field label="Package type" hint="Only optional field on this form">
              <input className={inputCls} value={form.package_type} onChange={(e) => set("package_type", e.target.value)} placeholder="e.g. Package B" />
            </Field>
            <Field label="Referral application" required error={errors.referral_application}>
              <input className={inputCls} value={form.referral_application} onChange={(e) => set("referral_application", e.target.value)} placeholder="Referring clinician / application" />
            </Field>
          </>
        ) : null}
      </section>

      <div className="fixed bottom-0 left-0 right-0 z-30 flex items-center gap-2 border-t border-[#E2E8F0] bg-white/95 px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-3 backdrop-blur-md md:static md:z-auto md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="h-11 flex-1 rounded-full border border-[#E2E8F0] bg-white text-sm font-semibold text-foreground md:flex-none md:px-6"
          >
            Cancel
          </button>
        ) : null}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-11 flex-[2] items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-white disabled:opacity-60 md:flex-none md:px-8"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {submitting ? "Saving…" : "Save case"}
        </button>
      </div>
    </form>
  );
}
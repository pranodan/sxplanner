import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { CONSULTANTS, CONSULTANT_NAMES, consultantMeta, DUPLICATE_FIELD_LABELS } from "@/lib/clinical";
import { useAuth } from "@/lib/AuthContext";
import {
  APP_SETTINGS_QUERY_KEY,
  normalizeAppSettings,
  useAppSettings,
} from "@/lib/appSettings";
import { saveAppSettings } from "@/lib/server-fns";
import { useClinical } from "@/lib/useClinical";

const inputCls =
  "h-10 w-full rounded-[9px] border border-[#E2E8F0] bg-white px-3 text-[12px] outline-none focus:border-primary";
const DUPLICATE_FIELDS = ["patient_name", "surgery_date", "procedure", "contact_number"];

export default function AppSettingsEditor() {
  const queryClient = useQueryClient();
  const { activeDataSource } = useAuth();
  const { cases } = useClinical();
  const { settings, isPending, error, refetch } = useAppSettings();
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [newAkbConsultant, setNewAkbConsultant] = useState("");

  const akbConsultants = useMemo(() => {
    const savedNames = Object.keys(draft?.consultants || {}).filter((name) => !CONSULTANT_NAMES.includes(name));
    const caseNames = activeDataSource === "akb" ? cases.map((item) => item.consultant).filter(Boolean) : [];
    return [...new Set([...savedNames, ...caseNames])].sort((a, b) => a.localeCompare(b));
  }, [activeDataSource, cases, draft?.consultants]);

  useEffect(() => {
    if (!isPending && !error) setDraft(settings);
  }, [error, isPending, settings]);

  const patch = (changes) => setDraft((current) => ({ ...current, ...changes }));
  const patchConsultant = (name, changes) =>
    setDraft((current) => ({
      ...current,
      consultants: {
        ...current.consultants,
        [name]: {
          ...current.consultants[name],
          color: current.consultants[name]?.color || consultantMeta(name, current).color,
          display_name: current.consultants[name]?.display_name || consultantMeta(name, current).short,
          ...changes,
        },
      },
    }));

  const addAkbConsultant = () => {
    const name = newAkbConsultant.trim().toUpperCase();
    if (!name || name.length > 200) return;
    if ([...akbConsultants, ...CONSULTANT_NAMES].some((existing) => existing.toUpperCase() === name)) {
      toast.error("That consultant is already listed.");
      return;
    }
    patchConsultant(name, { color: "#64748B", display_name: name });
    setNewAkbConsultant("");
  };

  const toggleDuplicateField = (field) => {
    const fields = draft.duplicate_match_fields.includes(field)
      ? draft.duplicate_match_fields.filter((item) => item !== field)
      : [...draft.duplicate_match_fields, field];
    patch({ duplicate_match_fields: fields });
  };

  const save = async (event) => {
    event.preventDefault();
    if (!draft.duplicate_match_fields.length) {
      toast.error("Choose at least one field for duplicate detection.");
      return;
    }

    setSaving(true);
    try {
      const saved = normalizeAppSettings(await saveAppSettings({ data: draft }));
      queryClient.setQueryData(APP_SETTINGS_QUERY_KEY, saved);
      setDraft(saved);
      toast.success("App settings saved");
    } catch (saveError) {
      toast.error(saveError?.message || "Could not save app settings");
    } finally {
      setSaving(false);
    }
  };

  if (isPending && !draft) {
    return <p className="py-8 text-center text-xs text-muted-foreground">Loading app settings…</p>;
  }

  if (error && !draft) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        <p>Could not load app settings.</p>
        <button type="button" onClick={() => refetch()} className="mt-2 font-semibold underline">
          Try again
        </button>
      </div>
    );
  }

  if (!draft) return null;

  return (
    <form onSubmit={save} className="space-y-4">
      <section className="rounded-xl border border-[#E2E8F0] bg-card p-4">
        <h2 className="font-heading text-sm font-bold">App-wide wording</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">
          These names are used throughout the app, calendar and printed reports.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-[11px] font-semibold">
            App name
            <input
              className={inputCls}
              maxLength={80}
              required
              value={draft.app_name}
              onChange={(event) => patch({ app_name: event.target.value })}
            />
          </label>
          <label className="space-y-1 text-[11px] font-semibold">
            Daily agenda title
            <input
              className={inputCls}
              maxLength={80}
              required
              value={draft.agenda_title}
              onChange={(event) => patch({ agenda_title: event.target.value })}
            />
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-card p-4">
        <h2 className="font-heading text-sm font-bold">Navigation tabs</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">Choose which tabs appear in the app navigation.</p>
        <div className="mt-3 flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-[12px] font-medium">
            <input
              type="checkbox"
              checked={draft.show_cases_tab}
              onChange={(event) => patch({ show_cases_tab: event.target.checked })}
            />
            Show Cases tab
          </label>
          <label className="flex items-center gap-2 text-[12px] font-medium">
            <input
              type="checkbox"
              checked={draft.show_analytics_tab}
              onChange={(event) => patch({ show_analytics_tab: event.target.checked })}
            />
            Show Analytics tab
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-card p-4">
        <h2 className="font-heading text-sm font-bold">Consultant labels and colors</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Display labels and colors are applied across schedules, cards and analytics. Original consultant names remain unchanged in records.
        </p>
        <h3 className="mt-4 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">KIST</h3>
        <div className="mt-2 space-y-2">
          {CONSULTANTS.map((consultant) => {
            const meta = consultantMeta(consultant.name, draft);
            const config = draft.consultants[consultant.name] || { color: meta.color, display_name: meta.short };
            return (
              <div
                key={consultant.name}
                className="grid grid-cols-[minmax(0,1fr)_minmax(100px,0.8fr)_52px] items-center gap-2 rounded-lg border border-[#E2E8F0] p-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold">{consultant.name}</p>
                  <input
                    className={`${inputCls} mt-1`}
                    aria-label={`Display name for ${consultant.name}`}
                    maxLength={80}
                    required
                    value={config.display_name}
                    onChange={(event) => patchConsultant(consultant.name, { display_name: event.target.value })}
                  />
                </div>
                <label className="text-[10px] font-semibold">
                  Color
                  <input
                    type="color"
                    aria-label={`Color for ${consultant.name}`}
                    className="mt-1 h-10 w-full cursor-pointer rounded-lg border border-[#E2E8F0] bg-white p-1"
                    value={config.color}
                    onChange={(event) => patchConsultant(consultant.name, { color: event.target.value })}
                  />
                </label>
                <span className="text-center text-[10px] text-muted-foreground">{config.color}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">AKB Center</h3>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Names are discovered from AKB cases when that workspace is active; you can also add one manually.
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <input
              className={inputCls}
              aria-label="New AKB Center consultant name"
              maxLength={200}
              value={newAkbConsultant}
              onChange={(event) => setNewAkbConsultant(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addAkbConsultant();
                }
              }}
              placeholder="Consultant name"
            />
            <button
              type="button"
              onClick={addAkbConsultant}
              disabled={!newAkbConsultant.trim()}
              className="h-10 shrink-0 rounded-full border border-[#E2E8F0] px-3 text-[11px] font-semibold disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </div>
        {akbConsultants.length ? (
          <div className="mt-2 space-y-2">
            {akbConsultants.map((name) => {
              const meta = consultantMeta(name, draft);
              const config = draft.consultants[name] || { color: meta.color, display_name: meta.short };
              return (
                <div
                  key={name}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(100px,0.8fr)_52px] items-center gap-2 rounded-lg border border-[#E2E8F0] p-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold">{name}</p>
                    <input
                      className={`${inputCls} mt-1`}
                      aria-label={`Display name for ${name}`}
                      maxLength={80}
                      required
                      value={config.display_name}
                      onChange={(event) => patchConsultant(name, { display_name: event.target.value })}
                    />
                  </div>
                  <label className="text-[10px] font-semibold">
                    Color
                    <input
                      type="color"
                      aria-label={`Color for ${name}`}
                      className="mt-1 h-10 w-full cursor-pointer rounded-lg border border-[#E2E8F0] bg-white p-1"
                      value={config.color}
                      onChange={(event) => patchConsultant(name, { color: event.target.value })}
                    />
                  </label>
                  <span className="text-center text-[10px] text-muted-foreground">{config.color}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-2 rounded-lg border border-dashed border-[#E2E8F0] px-3 py-4 text-center text-[11px] text-muted-foreground">
            No AKB consultants loaded yet. Switch to the AKB Center workspace or add a name above.
          </p>
        )}
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-card p-4">
        <h2 className="font-heading text-sm font-bold">Conflict and duplicate warnings</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Warnings never block saving. Set the workload threshold to 0 to turn off same-day workload warnings.
        </p>
        <label className="mt-3 block max-w-xs space-y-1 text-[11px] font-semibold">
          Warn when cases for a consultant on one day reach
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            className={inputCls}
            value={draft.daily_workload_limit}
            onChange={(event) => patch({ daily_workload_limit: Number(event.target.value) })}
          />
          <span className="block font-normal text-muted-foreground">Enter 0 to disable this warning.</span>
        </label>

        <fieldset className="mt-4">
          <legend className="text-[11px] font-semibold">Fields used to flag possible duplicates</legend>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DUPLICATE_FIELDS.map((field) => (
              <label key={field} className="flex items-center gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={draft.duplicate_match_fields.includes(field)}
                  onChange={() => toggleDuplicateField(field)}
                />
                {DUPLICATE_FIELD_LABELS[field]}
              </label>
            ))}
          </div>
          {!draft.duplicate_match_fields.length ? (
            <p className="mt-2 text-[10px] text-red-600">Select at least one field.</p>
          ) : null}
        </fieldset>
      </section>

      <button
        type="submit"
        disabled={saving || !draft.duplicate_match_fields.length || draft.daily_workload_limit < 0 || draft.daily_workload_limit > 100}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-white disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Save app settings
      </button>
    </form>
  );
}

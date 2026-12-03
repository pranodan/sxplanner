import { chronicSummary, fmtLong, graftSummary } from "@/lib/clinical";
import { consultantMeta } from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";
import { cn } from "@/lib/utils";

function valueOf(caseItem, key, settings) {
  if (!caseItem) return "—";
  if (key === "chronic_diseases") return chronicSummary(caseItem) || "—";
  if (key === "graft_harvest") return graftSummary(caseItem) || "—";
  if (key === "surgery_date") return caseItem.surgery_date ? fmtLong(caseItem.surgery_date) : "—";
  if (key === "created_date") return caseItem.created_date ? new Date(caseItem.created_date).toLocaleString("en-GB") : "—";
  if (key === "consultant") return consultantMeta(caseItem.consultant, settings).short;
  return caseItem[key] || "—";
}

const alignClass = { left: "text-left", center: "text-center", right: "text-right" };

export default function PrintReport({ caseItem, template }) {
  const { settings } = useAppSettings();
  const align = template?.sections?.[0]?.align;
  return (
    <div className="print-sheet mx-auto w-full max-w-[820px] bg-white px-6 py-7 text-[#0F172A] sm:px-10 sm:py-10">
      <header className="border-b-2 border-[#0D9488] pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0D9488]">{settings.app_name}</p>
            <h1 className="mt-1 font-heading text-[22px] font-bold leading-tight sm:text-[26px]">{template?.title || "Surgical Case Report"}</h1>
            {template?.subtitle ? <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{template.subtitle}</p> : null}
          </div>
          <div className="shrink-0 text-right text-[10px] text-slate-500">
            <p className="font-semibold text-slate-700">{caseItem?.surgery_date ? fmtLong(caseItem.surgery_date) : "—"}</p>
            {template?.showTimestamp ? <p className="mt-1">Recorded {valueOf(caseItem, "created_date")}</p> : null}
          </div>
        </div>
      </header>

      <div className="mt-5 space-y-5">
        {(template?.sections || []).map((section) => (
          <section key={section.id} className={cn("break-inside-avoid", alignClass[section.align || "left"])}>
            {section.title ? (
              <h2 className="mb-2 border-b border-slate-200 pb-1 font-heading text-[13px] font-bold uppercase tracking-wide text-[#0D9488]">
                {section.title}
              </h2>
            ) : null}
            <div className="space-y-1.5">
              {(section.blocks || []).map((block) => {
                if (block.type === "text") {
                  return (
                    <p key={block.id} className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-slate-700">
                      {block.text}
                    </p>
                  );
                }
                if (block.type === "line") {
                  return (
                    <div key={block.id} className="pt-1.5">
                      {block.label ? <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{block.label}</p> : null}
                      <div className="mt-3 border-b border-dotted border-slate-400" />
                      <div className="mt-4 border-b border-dotted border-slate-400" />
                    </div>
                  );
                }
                return (
                  <div key={block.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="w-full text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:w-44 sm:shrink-0">
                      {block.label || block.key}
                    </span>
                    <span className="flex-1 text-[13px] font-medium text-slate-900 uppercase">{valueOf(caseItem, block.key, settings)}</span>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <footer className="mt-8 flex items-end justify-between gap-4 border-t border-slate-200 pt-3 text-[9px] text-slate-400">
        <p>{settings.app_name} · confidential clinical document</p>
        <p className={alignClass[align || "left"]}>Signature: ______________________</p>
      </footer>
    </div>
  );
}
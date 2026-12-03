import { Link } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { consultantMeta, fmtShort } from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";
import { cn } from "@/lib/utils";

export default function CaseCard({ caseItem, showDate = false, duplicate = false, className }) {
  const { settings } = useAppSettings();
  const meta = consultantMeta(caseItem?.consultant, settings);
  return (
    <Link
      to="/cases/$caseId"
      params={{ caseId: caseItem.id }}
      className={cn(
        "group relative block rounded-xl border border-[#E2E8F0] bg-card p-3.5 transition-shadow hover:shadow-md",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: meta.color }} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate font-heading text-sm font-semibold text-foreground uppercase">{caseItem?.patient_name || "Unnamed patient"}</p>
            {showDate ? (
              <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                {fmtShort(caseItem?.surgery_date)}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground uppercase">
            {[caseItem?.patient_age && `${caseItem.patient_age} yrs`, caseItem?.sex, caseItem?.side].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-foreground/80 uppercase">{caseItem?.procedure || "Procedure not recorded"}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
              style={{ backgroundColor: `${meta.color}14`, color: meta.color }}
            >
              {meta.short}
            </span>
            {caseItem?.anesthesia ? (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground uppercase">{caseItem.anesthesia}</span>
            ) : null}
            {caseItem?.npo_status ? (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground uppercase">NPO {caseItem.npo_status}</span>
            ) : null}
            {duplicate ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                <AlertTriangle className="h-3 w-3" /> Possible duplicate
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </Link>
  );
}
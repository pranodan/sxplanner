import { consultantMeta } from "@/lib/clinical";
import { cn } from "@/lib/utils";

export default function ConsultantChip({ name, className, compact = false }) {
  const meta = consultantMeta(name);
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold", className)}
      style={{ backgroundColor: `${meta.color}14`, color: meta.color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      {compact ? meta.short : meta.name}
    </span>
  );
}
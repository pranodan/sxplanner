import { consultantMeta } from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";
import { cn } from "@/lib/utils";

export default function ConsultantChip({ name, className }) {
  const { settings } = useAppSettings();
  const meta = consultantMeta(name, settings);
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase", className)}
      style={{ backgroundColor: `${meta.color}14`, color: meta.color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      {meta.short}
    </span>
  );
}
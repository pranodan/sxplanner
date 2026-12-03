import { Printer, X } from "lucide-react";
import PrintReport from "@/components/print/PrintReport";

export default function PrintPreview({ caseItem, template, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[rgba(15,23,42,0.55)] backdrop-blur-sm">
      <div className="no-print flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <p className="truncate font-heading text-sm font-semibold text-white">Print preview</p>
        <div className="flex items-center gap-2">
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
            aria-label="Close print preview"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3 sm:p-6">
        <div className="mx-auto max-w-[860px] overflow-hidden rounded-xl bg-white shadow-2xl">
          <PrintReport caseItem={caseItem} template={template} />
        </div>
      </div>
    </div>
  );
}
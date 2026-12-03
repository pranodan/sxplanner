import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { getPrintTemplate, savePrintTemplate } from "@/lib/server-fns";
import { DEFAULT_TEMPLATE, parseTemplate } from "@/lib/printTemplate";

export function usePrintTemplate() {
  const { user, activeDataSource } = useAuth();
  const [record, setRecord] = useState(null);
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (activeDataSource !== "kist") {
        setRecord(null);
        setTemplate(DEFAULT_TEMPLATE);
        return;
      }
      const active = await getPrintTemplate();
      setRecord(active);
      setTemplate(active ? parseTemplate(active) : DEFAULT_TEMPLATE);
    } finally {
      setLoading(false);
    }
  }, [activeDataSource]);

  useEffect(() => {
    load().catch((error) => toast.error(error?.message || "Could not load the print template"));
  }, [load]);

  const save = async (nextTemplate) => {
    if (activeDataSource !== "kist") {
      throw new Error("The KIST print template is not used for AKB Center cases.");
    }
    const saved = await savePrintTemplate({
      data: {
        name: nextTemplate.title || "KIST Surgical Case Report",
        schema_json: nextTemplate,
      },
    });
    setRecord(saved);
    setTemplate(nextTemplate);
  };

  return {
    template,
    record,
    loading,
    save,
    reload: load,
    isAdmin: user?.role === "admin",
    dataSource: activeDataSource,
  };
}

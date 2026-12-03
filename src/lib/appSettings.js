import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { CONSULTANTS, DEFAULT_DUPLICATE_MATCH_FIELDS } from "@/lib/clinical";
import { useAuth } from "@/lib/AuthContext";
import { getAppSettings } from "@/lib/server-fns";

export const APP_SETTINGS_QUERY_KEY = ["app-settings"];

export const DEFAULT_APP_SETTINGS = {
  app_name: "KIST Surgical Command",
  agenda_title: "Daily agenda",
  show_cases_tab: true,
  show_analytics_tab: true,
  daily_workload_limit: 3,
  duplicate_match_fields: DEFAULT_DUPLICATE_MATCH_FIELDS,
  consultants: Object.fromEntries(
    CONSULTANTS.map((consultant) => [
      consultant.name,
      { color: consultant.color, display_name: consultant.short },
    ]),
  ),
};

export function normalizeAppSettings(value) {
  const saved = value && typeof value === "object" ? value : {};
  const consultants = Object.fromEntries(
    Object.entries(saved.consultants && typeof saved.consultants === "object" ? saved.consultants : {})
      .filter(([name, current]) => name.trim() && current && typeof current === "object")
      .map(([name, current]) => {
        const standard = CONSULTANTS.find((consultant) => consultant.name === name);
        return [
          name,
          {
            color: /^#[\da-f]{6}$/i.test(current.color || "") ? current.color : standard?.color || "#64748B",
            display_name:
              typeof current.display_name === "string" && current.display_name.trim()
                ? current.display_name.trim()
                : standard?.short || name,
          },
        ];
      }),
  );
  for (const consultant of CONSULTANTS) {
    consultants[consultant.name] = {
      color: consultants[consultant.name]?.color || consultant.color,
      display_name: consultants[consultant.name]?.display_name || consultant.short,
    };
  }
  const duplicateFields = Array.isArray(saved.duplicate_match_fields)
    ? saved.duplicate_match_fields.filter((field) =>
        ["patient_name", "surgery_date", "procedure", "contact_number"].includes(field),
      )
    : DEFAULT_DUPLICATE_MATCH_FIELDS;

  return {
    ...DEFAULT_APP_SETTINGS,
    ...saved,
    app_name: typeof saved.app_name === "string" && saved.app_name.trim()
      ? saved.app_name.trim()
      : DEFAULT_APP_SETTINGS.app_name,
    agenda_title: typeof saved.agenda_title === "string" && saved.agenda_title.trim()
      ? saved.agenda_title.trim()
      : DEFAULT_APP_SETTINGS.agenda_title,
    daily_workload_limit:
      Number.isInteger(saved.daily_workload_limit) && saved.daily_workload_limit >= 0
        ? saved.daily_workload_limit
        : DEFAULT_APP_SETTINGS.daily_workload_limit,
    duplicate_match_fields: duplicateFields.length ? duplicateFields : DEFAULT_DUPLICATE_MATCH_FIELDS,
    consultants,
  };
}

export function useAppSettings() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: APP_SETTINGS_QUERY_KEY,
    queryFn: getAppSettings,
    enabled: Boolean(user),
    staleTime: 60_000,
    retry: false,
  });
  const settings = useMemo(() => normalizeAppSettings(query.data), [query.data]);
  return { ...query, settings };
}

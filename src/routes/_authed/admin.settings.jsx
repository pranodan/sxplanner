import { createFileRoute } from "@tanstack/react-router";
import AppSettingsEditor from "@/components/admin/AppSettingsEditor";

export const Route = createFileRoute("/_authed/admin/settings")({
  component: AppSettingsEditor,
});

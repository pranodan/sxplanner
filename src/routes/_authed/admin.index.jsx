import { createFileRoute } from "@tanstack/react-router";
import UserManager from "@/components/admin/UserManager";

export const Route = createFileRoute("/_authed/admin/")({
  component: UserManager,
});
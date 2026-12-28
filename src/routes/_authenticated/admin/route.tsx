import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Hides the management pages from participants; the database enforces the same rule on every change.
export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (data !== true) throw redirect({ to: "/meus-bingos" });
  },
  component: AdminLayout,
});

function AdminLayout() {
  return <Outlet />;
}

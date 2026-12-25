import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

// The session lives in the browser, so this branch renders on the client only.
// This gate only protects the screens: the data itself is protected by database access rules.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) throw redirect({ to: "/auth" });
    return { user: { id: user.id, email: user.email ?? "" } };
  },
  component: () => <Outlet />,
});

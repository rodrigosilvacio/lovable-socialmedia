import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Runs once a day: closes jobs past their 30 days (with a notice to the author) and erases
// application materials 90 days after a job closed, then removes the files left behind.
export const Route = createFileRoute("/api/public/jobs/daily-maintenance")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { drainStorageQueue } = await import("@/lib/account.server");
        const { data, error } = await supabaseAdmin.rpc("run_daily_maintenance");
        if (error) {
          console.error("daily maintenance failed", error.message);
          return Response.json({ success: false }, { status: 500 });
        }
        const filesRemoved = await drainStorageQueue();
        return Response.json({ success: true, result: data, filesRemoved });
      },
    },
  },
});

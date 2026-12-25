import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Erases the caller's own account. The typed confirmation keeps a stray call from doing it. */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ confirmation: z.literal("EXCLUIR") }))
  .handler(async ({ context }) => {
    const { eraseAccount } = await import("@/lib/account.server");
    return eraseAccount(context.userId);
  });

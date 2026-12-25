import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Only the current photo of a profile visible to the caller can be shared. */
export const getAvatarUrl = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ path: z.string().regex(/^[0-9a-f-]{36}\/[a-zA-Z0-9-]+\.(jpg|jpeg|png|webp)$/) }))
  .handler(async ({ context, data }) => {
    const { canShareAvatar } = await import("@/lib/avatar.server");
    if (!await canShareAvatar(context.supabase, context.userId, data.path)) return null;
    // This privilege is scoped to the one path just authorized above.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage.from("avatars").createSignedUrl(data.path, 300);
    if (error) return null;
    return signed.signedUrl;
  });

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** The caller's RLS client decides visibility; never pass an admin client here. */
export async function canShareAvatar(client: SupabaseClient<Database>, userId: string, path: string): Promise<boolean> {
  if (path.split("/")[0] === userId) return true;
  const { data: profile, error } = await client.from("profiles")
    .select("id").eq("avatar_path", path).limit(1).maybeSingle();
  return !error && profile !== null;
}

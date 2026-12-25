import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { canShareAvatar } from "@/lib/avatar.server";

function fixture(data: { id: string } | null, error: object | null = null) {
  const maybeSingle = vi.fn(async () => ({ data, error }));
  const eq = vi.fn(() => ({ limit: () => ({ maybeSingle }) }));
  const from = vi.fn(() => ({ select: () => ({ eq }) }));
  return { client: { from } as unknown as SupabaseClient<Database>, from, eq };
}
describe("temporary avatar link authorization", () => {
  it("allows one's own uploaded photo even before profile completion", async () => {
    const f = fixture(null);
    expect(await canShareAvatar(f.client, "owner", "owner/photo.jpg")).toBe(true);
    expect(f.from).not.toHaveBeenCalled();
  });
  it("allows another person's current photo only if the caller can read that profile", async () => {
    const f = fixture({ id: "other" });
    expect(await canShareAvatar(f.client, "viewer", "other/current.jpg")).toBe(true);
    expect(f.eq).toHaveBeenCalledWith("avatar_path", "other/current.jpg");
  });
  it("refuses old photos and profiles hidden by blocks or incomplete registration", async () => {
    expect(await canShareAvatar(fixture(null).client, "viewer", "other/old.jpg")).toBe(false);
  });
  it("does not fall back to privileged signing when profile authorization fails", async () => {
    expect(await canShareAvatar(fixture(null, { message: "denied" }).client, "viewer", "other/current.jpg")).toBe(false);
  });
});

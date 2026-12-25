import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";

// Opt-in live tests: every row is created here by test accounts and found again by the ids returned.
// MEMBER_A and MEMBER_B have no profile yet; NEWCOMER never completes registration.
const env = process.env;
const ready = Boolean(env["READ_TEST_A_TOKEN"] && env["READ_TEST_B_TOKEN"] && env["READ_TEST_NEWCOMER_TOKEN"]);
function client(token: string) {
  return createClient<Database>(env["VITE_SUPABASE_URL"] ?? "http://localhost", env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? "test", {
    global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false, storageKey: `read-access-${crypto.randomUUID()}` },
  });
}
describe.skipIf(!ready)("who can read profiles, photos and mentions (live test fixtures)", () => {
  const a = client(env["READ_TEST_A_TOKEN"] ?? "");
  const b = client(env["READ_TEST_B_TOKEN"] ?? "");
  const newcomer = client(env["READ_TEST_NEWCOMER_TOKEN"] ?? "");
  const aId = env["READ_TEST_A"] ?? "";
  const bId = env["READ_TEST_B"] ?? "";
  const photo = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const oldPath = `${aId}/old-${crypto.randomUUID()}.jpg`;
  const currentPath = `${aId}/current-${crypto.randomUUID()}.jpg`;
  let jobId = "";
  let commentId = "";
  const sees = async (who: typeof a, id: string) => (await who.from("profiles").select("id").eq("id", id)).data?.length ?? -1;
  const signs = async (who: typeof a, path: string) => (await who.storage.from("avatars").createSignedUrl(path, 60)).error === null;
  const mentions = async (who: typeof a) => (await who.from("comment_mentions").select("user_id").eq("comment_id", commentId)).data?.length ?? -1;

  it("sets up two members, a photo history, a job and a comment with a mention", async () => {
    for (const [who, id, name] of [[a, aId, "Teste Leitura A"], [b, bId, "Teste Leitura B"]] as const) {
      const made = await who.from("profiles").upsert({ id, full_name: name, job_title: "Teste", city: "Teste", rules_version: 1, rules_accepted_at: new Date().toISOString() });
      expect(made.error).toBeNull();
    }
    expect((await a.from("user_blocks").delete().eq("blocker_id", aId).eq("blocked_id", bId)).error).toBeNull();
    for (const path of [oldPath, currentPath]) expect((await a.storage.from("avatars").upload(path, photo, { contentType: "image/jpeg" })).error).toBeNull();
    expect((await a.from("profiles").update({ avatar_path: currentPath }).eq("id", aId)).error).toBeNull();
    const job = await a.from("jobs").insert({ author_id: aId, title: "Vaga do teste de leitura", company: "Teste", location: "Teste", description: "Vaga criada pelo teste de acesso.", work_model: "remoto" }).select("id").single();
    expect(job.error).toBeNull();
    jobId = job.data?.id ?? "";
    const comment = await a.rpc("add_comment", { _job_id: jobId, _body: "Oi @Teste Leitura B", _mentions: [bId] });
    expect(comment.error).toBeNull();
    commentId = comment.data ?? "";
  });
  it("members read each other's profile; someone who has not finished registration reads none", async () => {
    expect(await sees(b, aId)).toBe(1);
    expect(await sees(a, bId)).toBe(1);
    expect(await sees(newcomer, aId)).toBe(0);
    expect((await newcomer.from("profiles").select("id").limit(5)).data).toEqual([]);
  });
  it("only the current photo of a readable profile can be opened by others", async () => {
    expect(await signs(b, currentPath)).toBe(false); // direct storage is owner-only; sharing is authorized server-side
    expect(await signs(b, oldPath)).toBe(false);
    expect(await signs(a, oldPath)).toBe(true);
    expect(await signs(newcomer, currentPath)).toBe(false);
  });
  it("mentions follow the comment they belong to", async () => {
    expect(await mentions(b)).toBe(1);
    expect(await mentions(newcomer)).toBe(1); // the comment itself is readable by any signed-in account
    const deletedId = commentId;
    expect((await a.from("job_comments").delete().eq("id", deletedId)).error).toBeNull();
    expect((await newcomer.from("comment_mentions").select("user_id").eq("comment_id", deletedId)).data).toEqual([]);
    const again = await a.rpc("add_comment", { _job_id: jobId, _body: "De novo @Teste Leitura B", _mentions: [bId] });
    commentId = again.data ?? "";
    expect(await mentions(b)).toBe(1);
  });
  it("a block hides the blocker's profile, photo and comment mentions from the blocked person only", async () => {
    expect((await a.from("user_blocks").insert({ blocker_id: aId, blocked_id: bId })).error).toBeNull();
    expect(await sees(b, aId)).toBe(0);
    expect(await signs(b, currentPath)).toBe(false);
    expect(await sees(a, bId)).toBe(1); // needed to list and undo the block
    expect(await mentions(b)).toBe(1); // still sees their own mention, not the blocked comment
    const cId = env["READ_TEST_NEWCOMER"] ?? "";
    expect((await newcomer.from("profiles").insert({ id: cId, full_name: "Teste Leitura C", job_title: "Teste", city: "Teste", rules_version: 1, rules_accepted_at: new Date().toISOString() })).error).toBeNull();
    expect((await a.from("user_blocks").insert({ blocker_id: aId, blocked_id: cId })).error).toBeNull();
    expect(await mentions(newcomer)).toBe(0);
    expect((await a.from("user_blocks").delete().eq("blocker_id", aId).eq("blocked_id", cId)).error).toBeNull();
    expect((await b.from("job_comments").select("id").eq("id", commentId)).data).toEqual([]);
    expect((await a.from("user_blocks").delete().eq("blocker_id", aId).eq("blocked_id", bId)).error).toBeNull();
    expect(await sees(b, aId)).toBe(1);
  });
  it("cleans up what it created", async () => {
    expect((await a.from("jobs").delete().eq("id", jobId)).error).toBeNull();
    expect((await a.storage.from("avatars").remove([oldPath, currentPath])).error).toBeNull();
  });
});

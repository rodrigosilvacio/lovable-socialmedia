import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";

// Opt-in live tests use only fixtures created by the browser check, never real user rows.
const env = process.env;
const ready = Boolean(env["MATCH_TEST_JOB"] && env["MATCH_TEST_OWNER_TOKEN"] && env["MATCH_TEST_CANDIDATE_TOKEN"] && env["MATCH_TEST_OUTSIDER_TOKEN"]);
function client(token: string) {
  return createClient<Database>(env["VITE_SUPABASE_URL"] ?? "http://localhost", env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? "test", {
    global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false, storageKey: `match-access-${crypto.randomUUID()}` },
  });
}
describe.skipIf(!ready)("private Match access (live test fixtures)", () => {
  const owner = () => client(env["MATCH_TEST_OWNER_TOKEN"] ?? "");
  const candidate = () => client(env["MATCH_TEST_CANDIDATE_TOKEN"] ?? "");
  const outsider = () => client(env["MATCH_TEST_OUTSIDER_TOKEN"] ?? "");
  const jobId = env["MATCH_TEST_JOB"] ?? "";
  const candidateId = env["MATCH_TEST_CANDIDATE"] ?? "";
  const conversationId = env["MATCH_TEST_CONVERSATION"] ?? "";

  it("only the job author may start a conversation with someone who matched", async () => {
    const started = await owner().rpc("start_match_conversation", { _job_id: jobId, _candidate_id: candidateId });
    expect(started.error).toBeNull();
    expect(started.data).toBe(conversationId);
    const denied = await candidate().rpc("start_match_conversation", { _job_id: jobId, _candidate_id: candidateId });
    expect(denied.error).not.toBeNull();
    const noMatch = await owner().rpc("start_match_conversation", { _job_id: jobId, _candidate_id: env["MATCH_TEST_OUTSIDER"] ?? "" });
    expect(noMatch.error).not.toBeNull();
  });
  it("only both participants can read the thread", async () => {
    for (const participant of [owner(), candidate()]) {
      const result = await participant.from("direct_messages").select("id").eq("conversation_id", conversationId);
      expect(result.error).toBeNull();
      expect(result.data?.length).toBeGreaterThanOrEqual(2);
    }
    const hidden = await outsider().from("direct_messages").select("id").eq("conversation_id", conversationId);
    expect(hidden.error).toBeNull();
    expect(hidden.data).toEqual([]);
  });
  it("the recipient can reply but outsiders cannot send", async () => {
    const reply = await candidate().from("direct_messages").insert({ conversation_id: conversationId, body: "Resposta do teste de acesso" }).select("sender_id, recipient_id").single();
    expect(reply.error).toBeNull();
    expect(reply.data?.sender_id).toBe(candidateId);
    expect(reply.data?.recipient_id).toBe(env["MATCH_TEST_OWNER"]);
    const denied = await outsider().from("direct_messages").insert({ conversation_id: conversationId, body: "Mensagem indevida" });
    expect(denied.error).not.toBeNull();
  });
  it("rejects empty messages in the database too", async () => {
    const result = await candidate().from("direct_messages").insert({ conversation_id: conversationId, body: "   " });
    expect(result.error).not.toBeNull();
  });
  it("private resume is downloadable only by candidate and job author", async () => {
    const materials = await candidate().from("job_matches").select("resume_path").eq("job_id", jobId).eq("user_id", candidateId).single();
    expect(materials.error).toBeNull();
    const path = materials.data?.resume_path;
    expect(path).toBeTruthy();
    if (!path) throw new Error("Missing resume fixture");
    for (const participant of [owner(), candidate()]) {
      const result = await participant.storage.from("resumes").createSignedUrl(path, 60);
      expect(result.error).toBeNull();
      expect(result.data?.signedUrl).toBeTruthy();
    }
    expect((await outsider().storage.from("resumes").createSignedUrl(path, 60)).error).not.toBeNull();
  });
  it("only the candidate can change their submitted materials", async () => {
    const result = await owner().from("job_matches").update({ linkedin_url: null }).eq("job_id", jobId).eq("user_id", candidateId).select("user_id");
    expect(result.data ?? []).toEqual([]);
    expect((await candidate().from("job_matches").select("linkedin_url").eq("job_id", jobId).eq("user_id", candidateId).single()).data?.linkedin_url).toBe("https://www.linkedin.com/in/pessoa-teste-loungejobs");
  });
  it("only the author can read the score and no browser can fabricate it", async () => {
    const result = await owner().from("candidate_analyses").select("id").eq("job_id", jobId).eq("candidate_id", candidateId);
    expect(result.error).toBeNull();
    expect(result.data?.length).toBeGreaterThan(0);
    expect((await candidate().from("candidate_analyses").select("id").eq("job_id", jobId)).data).toEqual([]);
    expect((await outsider().from("candidate_analyses").select("id").eq("job_id", jobId)).data).toEqual([]);
    const forged = await owner().from("candidate_analyses").insert({ job_id: jobId, candidate_id: candidateId, input_hash: "forged", result: { score: 10 } });
    expect(forged.error).not.toBeNull();
  });
});
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Removes files queued for erasure (resumes of deleted or expired applications). */
export async function drainStorageQueue(limit = 500) {
  const { data: queued, error } = await supabaseAdmin.from("storage_cleanup_queue").select("id, bucket, path").order("id").limit(limit);
  if (error) throw new Error("Could not read the cleanup queue");
  const byBucket = new Map<string, { ids: number[]; paths: string[] }>();
  for (const row of queued) {
    const group = byBucket.get(row.bucket) ?? { ids: [], paths: [] };
    group.ids.push(row.id);
    group.paths.push(row.path);
    byBucket.set(row.bucket, group);
  }
  let removed = 0;
  for (const [bucket, group] of byBucket) {
    const { error: removeError } = await supabaseAdmin.storage.from(bucket).remove(group.paths);
    if (removeError) continue; // stays queued for the next run
    await supabaseAdmin.from("storage_cleanup_queue").delete().in("id", group.ids);
    removed += group.paths.length;
  }
  return removed;
}

/**
 * Erases one account and everything tied to it. `userId` must come from the verified session,
 * never from client input.
 */
export async function eraseAccount(userId: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const failed = { ok: false as const, message: "Não foi possível excluir a conta agora. Nada foi apagado; tente de novo." };
  // Files first: once the rows are gone, nothing points at them any more.
  const { data: avatars, error: listError } = await supabaseAdmin.storage.from("avatars").list(userId, { limit: 1000 });
  if (listError) return failed;
  const { data: ownResumes, error: resumeError } = await supabaseAdmin.from("job_matches").select("resume_path").eq("user_id", userId).not("resume_path", "is", null);
  if (resumeError) return failed;

  // The moderation history keeps the decision, not the person's name.
  await supabaseAdmin.from("moderation_actions").update({ target_summary: "conta excluída" }).eq("target_type", "account").eq("target_author_id", userId);
  const { error: reportsError } = await supabaseAdmin.from("reports").delete().eq("reporter_id", userId);
  if (reportsError) return failed;
  // Deleting the sign-in record cascades to the profile, jobs, comments, Matches, messages and the rest.
  const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (deleteError) return failed;

  const avatarPaths = avatars.map((file) => `${userId}/${file.name}`);
  if (avatarPaths.length) await supabaseAdmin.storage.from("avatars").remove(avatarPaths);
  const resumePaths = ownResumes.flatMap((row) => (row.resume_path ? [row.resume_path] : []));
  if (resumePaths.length) await supabaseAdmin.storage.from("resumes").remove(resumePaths);
  // Resumes other people attached to this person's jobs were queued by the database as the jobs went.
  await drainStorageQueue().catch(() => undefined);
  return { ok: true };
}

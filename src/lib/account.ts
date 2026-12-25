import { supabase } from "@/integrations/supabase/client";

function ok<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw new Error("Não foi possível reunir todos os dados. Tente de novo.");
  return result.data;
}

/** Everything the app stores about the signed-in person, read with their own access. */
export async function collectMyData(userId: string, email: string) {
  const max = 5000;
  const profile = ok(await supabase.from("profiles").select("*").eq("id", userId).maybeSingle());
  const resume = ok(await supabase.from("profile_resumes").select("summary, experiences, skills, updated_at").eq("user_id", userId).maybeSingle());
  const standing = ok(await supabase.from("user_moderation").select("removals_count, warned_at, suspended_at, suspended_reason").eq("user_id", userId).maybeSingle());
  const [jobs, comments, applications, saved, following, followers, blocks, conversations, messages, notifications, reports] = await Promise.all([
    supabase.from("jobs").select("*").eq("author_id", userId).limit(max).then(ok),
    supabase.from("job_comments").select("id, job_id, body, moderation_status, created_at").eq("author_id", userId).limit(max).then(ok),
    supabase.from("job_matches").select("job_id, created_at, status, linkedin_url, resume_name, analysis_consent, share_profile_resume").eq("user_id", userId).limit(max).then(ok),
    supabase.from("saved_jobs").select("job_id, created_at").eq("user_id", userId).limit(max).then(ok),
    supabase.from("follows").select("followed_id, created_at").eq("follower_id", userId).limit(max).then(ok),
    supabase.from("follows").select("follower_id, created_at").eq("followed_id", userId).limit(max).then(ok),
    supabase.from("user_blocks").select("blocked_id, created_at").eq("blocker_id", userId).limit(max).then(ok),
    supabase.from("conversations").select("id, job_id, job_title, author_id, candidate_id, created_at").or(`author_id.eq.${userId},candidate_id.eq.${userId}`).limit(max).then(ok),
    supabase.from("direct_messages").select("conversation_id, sender_id, recipient_id, body, created_at, read_at").or(`sender_id.eq.${userId},recipient_id.eq.${userId}`).order("created_at").limit(max).then(ok),
    supabase.from("notifications").select("type, message, job_id, actor_id, created_at, read_at").eq("user_id", userId).limit(max).then(ok),
    supabase.from("reports").select("job_id, comment_id, reason, details, created_at").eq("reporter_id", userId).limit(max).then(ok),
  ]);
  return {
    gerado_em: new Date().toISOString(),
    conta: { id: userId, email },
    perfil: profile,
    curriculo_do_perfil: resume,
    vagas_publicadas: jobs,
    comentarios: comments,
    candidaturas: applications,
    vagas_salvas: saved,
    seguindo: following,
    seguidores: followers,
    pessoas_bloqueadas: blocks,
    conversas: conversations,
    mensagens: messages,
    avisos: notifications,
    denuncias_feitas: reports,
    situacao_da_conta: standing,
  };
}

export function downloadJson(data: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

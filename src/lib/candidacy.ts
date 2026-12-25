import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export const linkedinSchema = z.string().trim().max(500, "O link pode ter no máximo 500 caracteres").refine((value) => {
  if (!value) return true;
  try { const url = new URL(value); return url.protocol === "https:" && ["linkedin.com", "www.linkedin.com"].includes(url.hostname) && /^\/in\/[^/]+\/?$/.test(url.pathname) && !url.username && !url.password && !url.port; } catch { return false; }
}, "Informe o endereço https://www.linkedin.com/in/seu-perfil");
export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export function resumeFileError(file: Pick<File, "name" | "size" | "type">) {
  if (file.size === 0) return "O arquivo está vazio";
  if (file.size > MAX_RESUME_BYTES) return "O currículo deve ter no máximo 5 MB";
  if (!file.name.toLowerCase().endsWith(".pdf") || (file.type && file.type !== "application/pdf")) return "Envie o currículo em PDF. Arquivos Word (.doc, .docx) e imagens não são aceitos.";
  return null;
}
export const myMaterialsQuery = (jobId: string, userId: string) => queryOptions({
  queryKey: ["materials", jobId, userId],
  queryFn: async () => {
    const { data, error } = await supabase.from("job_matches").select("linkedin_url, resume_path, resume_name, analysis_consent, share_profile_resume, status").eq("job_id", jobId).eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data;
  },
});
export async function saveMaterials(jobId: string, userId: string, linkedin: string, file: File | null, previousPath: string | null, previousName: string | null, removeResume: boolean, consent: boolean, shareProfileResume = false) {
  const linkedinUrl = linkedinSchema.parse(linkedin);
  let path = removeResume ? null : previousPath;
  let name = removeResume ? null : previousName;
  let uploadedPath: string | null = null;
  // Consent is only about the AI analysis, which reads nothing but an attached PDF.
  if ((file || path) && !consent) throw new Error("Autorize a análise com IA para anexar o currículo");
  if (file) {
    const error = resumeFileError(file);
    if (error) throw new Error(error);
    if (new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()) !== "%PDF-") throw new Error("O arquivo não é um PDF válido");
    path = `${userId}/${jobId}/${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await supabase.storage.from("resumes").upload(path, file, { contentType: "application/pdf", upsert: false });
    if (uploadError) throw uploadError;
    uploadedPath = path;
    name = file.name.slice(0, 180);
  }
  const { data, error } = await supabase.from("job_matches").update({ linkedin_url: linkedinUrl || null, resume_path: path, resume_name: name, analysis_consent: consent && Boolean(path), share_profile_resume: shareProfileResume }).eq("job_id", jobId).eq("user_id", userId).select("job_id").single();
  if (error || !data) {
    if (uploadedPath) await supabase.storage.from("resumes").remove([uploadedPath]);
    throw error ?? new Error("Seu Match não está mais disponível");
  }
  if (previousPath && previousPath !== path) await supabase.storage.from("resumes").remove([previousPath]);
}

export const MATCH_STATUSES = [
  { value: "under_review", label: "Em análise" },
  { value: "selected", label: "Selecionado" },
  { value: "not_selected", label: "Não selecionado" },
] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number]["value"];
export const matchStatusLabel = (status: string) => MATCH_STATUSES.find((item) => item.value === status)?.label ?? "Em análise";

export type MatchOrder = "recent" | "score";
export type MatchFilter = "all" | "scored" | "score7" | "unscored" | MatchStatus;
type Sortable = { user_id: string; created_at: string; status: string };

/** Orders and filters the list of interested people. People without a score go last when ordering by score. */
export function arrangeMatches<T extends Sortable>(matches: T[], scores: Record<string, number | null>, order: MatchOrder, filter: MatchFilter): T[] {
  const scoreOf = (match: T) => scores[match.user_id] ?? null;
  const kept = matches.filter((match) => {
    const score = scoreOf(match);
    if (filter === "all") return true;
    if (filter === "scored") return score !== null;
    if (filter === "score7") return score !== null && score >= 7;
    if (filter === "unscored") return score === null;
    return match.status === filter;
  });
  return kept.sort((a, b) => {
    if (order === "score") {
      const difference = (scoreOf(b) ?? -1) - (scoreOf(a) ?? -1);
      if (difference !== 0) return difference;
    }
    return b.created_at.localeCompare(a.created_at);
  });
}

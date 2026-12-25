import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import { cleanSearchTerm } from "@/lib/text";

const phonePattern = /^\+?[\d\s().-]+$/;
export function isJobContact(value: string) {
  return z.email().safeParse(value).success || (phonePattern.test(value) && value.replace(/\D/g, "").length >= 8 && value.replace(/\D/g, "").length <= 15);
}

export function jobContactHref(value: string) {
  const contact = value.trim();
  if (!isJobContact(contact)) return null;
  return contact.includes("@") ? `mailto:${contact}` : `tel:${contact.replace(/[^\d+]/g, "")}`;
}

export const WORK_MODELS = [
  { value: "presencial", label: "Presencial" },
  { value: "hibrido", label: "Híbrido" },
  { value: "remoto", label: "Remoto" },
] as const;
export const CONTRACT_TYPES = [
  { value: "clt", label: "CLT" },
  { value: "pj", label: "PJ" },
  { value: "estagio", label: "Estágio" },
  { value: "temporario", label: "Temporário" },
  { value: "freelancer", label: "Freelancer" },
  { value: "outro", label: "Outro" },
] as const;
export const SENIORITIES = [
  { value: "estagio", label: "Estágio" },
  { value: "junior", label: "Júnior" },
  { value: "pleno", label: "Pleno" },
  { value: "senior", label: "Sênior" },
  { value: "especialista", label: "Especialista" },
  { value: "gestao", label: "Gestão" },
] as const;
export const optionLabel = (options: readonly { value: string; label: string }[], value: string | null) =>
  options.find((item) => item.value === value)?.label ?? null;

/** Reads "3.500" or "3500" as whole reais; empty means not informed. */
export function parseSalary(value: string): number | null {
  const digits = value.replace(/[.\s]/g, "");
  if (!digits) return null;
  return /^\d{1,7}$/.test(digits) ? Number(digits) : Number.NaN;
}
const salaryField = z.string().trim().refine((value) => {
  const amount = parseSalary(value);
  return amount === null || (amount >= 1 && amount <= 1_000_000);
}, "Informe um valor em reais, só com números (até 1.000.000)");

const reais = (value: number) => `R$ ${value.toLocaleString("pt-BR")}`;
/** The monthly salary range as shown on a job; null when the author left it out. */
export function formatSalary(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) return min === max ? `${reais(min)} por mês` : `${reais(min)} a ${reais(max)} por mês`;
  if (min !== null) return `A partir de ${reais(min)} por mês`;
  if (max !== null) return `Até ${reais(max)} por mês`;
  return null;
}

export const jobSchema = z.object({
  title: z.string().trim().min(3, "O título precisa ter pelo menos 3 letras").max(120, "O título pode ter no máximo 120 letras"),
  company: z.string().trim().min(2, "A empresa precisa ter pelo menos 2 letras").max(120, "A empresa pode ter no máximo 120 letras"),
  location: z.string().trim().min(2, "Informe a cidade ou região").max(120, "O local pode ter no máximo 120 letras"),
  workModel: z.enum(["presencial", "hibrido", "remoto"]),
  contractType: z.enum(["", "clt", "pj", "estagio", "temporario", "freelancer", "outro"]),
  seniority: z.enum(["", "estagio", "junior", "pleno", "senior", "especialista", "gestao"]),
  salaryMin: salaryField,
  salaryMax: salaryField,
  description: z.string().trim().min(10, "Descreva a vaga com pelo menos 10 letras").max(4000, "A descrição pode ter no máximo 4000 letras"),
  contact: z.string().trim().max(254, "O contato pode ter no máximo 254 caracteres").refine((value) => !value || isJobContact(value), "Informe um telefone com DDD ou um e-mail válido"),
}).refine((values) => {
  const min = parseSalary(values.salaryMin);
  const max = parseSalary(values.salaryMax);
  return min === null || max === null || min <= max;
}, { path: ["salaryMax"], message: "O valor máximo não pode ser menor que o mínimo" });
export type JobValues = z.infer<typeof jobSchema>;

export const commentSchema = z.string().trim().min(1, "Escreva um comentário").max(1000, "O comentário pode ter no máximo 1000 letras");

const JOB_SELECT =
  "id, author_id, title, company, location, is_remote, work_model, contract_type, seniority, salary_min, salary_max, description, contact, status, moderation_status, created_at, expires_at, author:profiles!jobs_author_id_fkey(id, full_name, job_title, avatar_path), matches:job_matches(count), comments:job_comments(count), saved:saved_jobs(count)";

export const FEED_PAGE_SIZE = 15;
export type FeedPeriod = "24h" | "7d" | "30d";
export type FeedFilters = {
  tab: "todas" | "seguindo" | "salvas";
  q: string;
  city: string;
  remote: boolean;
  period: FeedPeriod | null;
};

const PERIOD_HOURS: Record<FeedPeriod, number> = { "24h": 24, "7d": 24 * 7, "30d": 24 * 30 };

export async function fetchFeedPage(userId: string, filters: FeedFilters, offset: number) {
  let query = supabase
    .from("jobs")
    .select(JOB_SELECT)
    .eq("moderation_status", "visible")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + FEED_PAGE_SIZE - 1);

  if (filters.tab === "seguindo") {
    const { data: followed, error } = await supabase
      .from("follows")
      .select("followed_id")
      .eq("follower_id", userId)
      .limit(1000);
    if (error) throw error;
    if (followed.length === 0) return [];
    query = query.in("author_id", followed.map((row) => row.followed_id));
  }
  if (filters.tab === "salvas") {
    const { data: saved, error } = await supabase
      .from("saved_jobs")
      .select("job_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw error;
    if (saved.length === 0) return [];
    query = query.in("id", saved.map((row) => row.job_id));
  }
  // Title, company, description and the author's job title are searched together.
  const term = cleanSearchTerm(filters.q);
  if (term) query = query.ilike("job_search_text", `%${term}%`);
  const city = cleanSearchTerm(filters.city);
  if (city) query = query.ilike("location", `%${city}%`);
  if (filters.remote) query = query.eq("is_remote", true);
  if (filters.period) {
    const since = new Date(Date.now() - PERIOD_HOURS[filters.period] * 3600 * 1000);
    query = query.gte("created_at", since.toISOString());
  }
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export type Job = Awaited<ReturnType<typeof fetchFeedPage>>[number];

/** Reads a count that came embedded with a row. */
export function countOf(rows: { count: number }[] | null | undefined): number {
  return rows?.[0]?.count ?? 0;
}

export const jobQuery = (jobId: string) =>
  queryOptions({
    queryKey: ["jobs", "detail", jobId],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select(JOB_SELECT).eq("id", jobId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const jobsByAuthorQuery = (authorId: string) =>
  queryOptions({
    queryKey: ["jobs", "by-author", authorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select(JOB_SELECT)
        .eq("author_id", authorId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

/** Who showed interest. The database only returns this list to the job's author. */
export const jobMatchesQuery = (jobId: string) =>
  queryOptions({
    queryKey: ["jobs", "matches", jobId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_matches")
        .select("user_id, created_at, linkedin_url, resume_path, resume_name, analysis_consent, share_profile_resume, status, person:profiles(id, full_name, job_title, city, avatar_path)")
        .eq("job_id", jobId)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

export const commentsQuery = (jobId: string) =>
  queryOptions({
    queryKey: ["comments", jobId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_comments")
        .select(
          "id, body, created_at, author_id, author:profiles!job_comments_author_id_fkey(id, full_name, avatar_path), mentions:comment_mentions(person:profiles(id, full_name))",
        )
        .eq("job_id", jobId)
        .eq("moderation_status", "visible")
        .order("created_at", { ascending: true })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
export type JobComment = Awaited<ReturnType<NonNullable<ReturnType<typeof commentsQuery>["queryFn"]>>>[number];

export async function searchPeople(term: string) {
  const clean = cleanSearchTerm(term);
  let query = supabase.from("profiles").select("id, full_name, job_title, avatar_path").order("full_name").limit(5);
  if (clean) query = query.ilike("full_name", `%${clean}%`);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function saveJob(values: JobValues, jobId?: string) {
  values = jobSchema.parse(values);
  const row = {
    title: values.title,
    company: values.company,
    location: values.location,
    work_model: values.workModel,
    contract_type: values.contractType || null,
    seniority: values.seniority || null,
    salary_min: parseSalary(values.salaryMin),
    salary_max: parseSalary(values.salaryMax),
    description: values.description,
    contact: values.contact || null,
  };
  const request = jobId
    ? supabase.from("jobs").update(row).eq("id", jobId).select("id").single()
    : supabase.from("jobs").insert(row).select("id").single();
  const { data, error } = await request;
  if (error) throw error;
  return data.id;
}

export async function setMatch(jobId: string, userId: string, matched: boolean) {
  const { error } = matched
    ? await supabase.from("job_matches").insert({ job_id: jobId })
    : await supabase.from("job_matches").delete().eq("job_id", jobId).eq("user_id", userId);
  if (error) throw error;
}

export async function setSaved(jobId: string, userId: string, saved: boolean) {
  const { error } = saved
    ? await supabase.from("saved_jobs").insert({ job_id: jobId })
    : await supabase.from("saved_jobs").delete().eq("job_id", jobId).eq("user_id", userId);
  if (error && error.code !== "23505") throw error;
}

/** Latest finished AI score per person, for the job author's list. */
export const matchScoresQuery = (jobId: string) =>
  queryOptions({
    queryKey: ["candidate-analysis", jobId, "scores"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("candidate_analyses")
        .select("candidate_id, result, created_at")
        .eq("job_id", jobId)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      const scores: Record<string, number | null> = {};
      for (const row of data) {
        if (row.candidate_id in scores) continue;
        const score = row.result && typeof row.result === "object" && !Array.isArray(row.result) ? row.result["score"] : null;
        scores[row.candidate_id] = typeof score === "number" ? score : null;
      }
      return scores;
    },
  });

export async function setMatchStatus(jobId: string, candidateId: string, status: string) {
  const { error } = await supabase.rpc("set_match_status", { _job_id: jobId, _candidate_id: candidateId, _status: status });
  if (error) throw error;
}

/** The jobs this person showed interest in, with the status the author gave. */
export const myApplicationsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["jobs", "my-applications", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_matches")
        .select("job_id, status, created_at, job:jobs(id, title, company, status)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

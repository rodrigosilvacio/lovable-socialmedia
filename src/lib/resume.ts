import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";

export const experienceSchema = z.object({
  role: z.string().trim().min(2, "Informe o cargo").max(80, "O cargo pode ter no máximo 80 letras"),
  company: z.string().trim().min(2, "Informe a empresa").max(80, "A empresa pode ter no máximo 80 letras"),
  period: z.string().trim().max(40, "O período pode ter no máximo 40 letras"),
  description: z.string().trim().max(600, "A descrição pode ter no máximo 600 letras"),
});
export type Experience = z.infer<typeof experienceSchema>;

export const resumeSchema = z.object({
  summary: z.string().trim().max(1500, "O resumo pode ter no máximo 1500 letras"),
  experiences: z.array(experienceSchema).max(10, "Informe até 10 experiências"),
  skills: z.array(z.string().trim().min(1).max(40, "Cada habilidade pode ter no máximo 40 letras")).max(30, "Informe até 30 habilidades"),
});
export type ResumeValues = z.infer<typeof resumeSchema>;

/** "Excel, Vendas; Excel" becomes ["Excel", "Vendas"]. */
export function parseSkills(text: string): string[] {
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const part of text.split(/[,;\n]/)) {
    const skill = part.trim().replace(/\s+/g, " ");
    const key = skill.toLowerCase();
    if (!skill || seen.has(key)) continue;
    seen.add(key);
    skills.push(skill);
  }
  return skills;
}

export const hasResumeContent = (resume: Pick<ResumeValues, "summary" | "experiences" | "skills"> | null | undefined) =>
  Boolean(resume && (resume.summary.trim() || resume.experiences.length || resume.skills.length));

function toValues(row: { summary: string; experiences: unknown; skills: string[] } | null): ResumeValues | null {
  if (!row) return null;
  const experiences = z.array(experienceSchema).safeParse(row.experiences);
  return { summary: row.summary, experiences: experiences.success ? experiences.data : [], skills: row.skills };
}

/** A person's profile resume. The database returns it only to the person and to job authors it was shared with. */
export const profileResumeQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile-resume", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("profile_resumes").select("summary, experiences, skills").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return toValues(data);
    },
  });

export async function saveResume(values: ResumeValues) {
  const clean = resumeSchema.parse(values);
  const { error } = await supabase.from("profile_resumes").upsert({ summary: clean.summary, experiences: clean.experiences, skills: clean.skills }, { onConflict: "user_id" });
  if (error) throw error;
}

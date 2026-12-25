import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const analysisResultSchema = z.object({
  score: z.number().min(0).max(10).nullable(),
  summary: z.string().max(1200),
  strengths: z.array(z.string().max(500)).max(6),
  gaps: z.array(z.string().max(500)).max(6),
  limitations: z.array(z.string().max(500)).max(6),
});
export type AnalysisResult = z.infer<typeof analysisResultSchema>;
export const analysisQuery = (jobId: string, candidateId: string) => queryOptions({
  queryKey: ["candidate-analysis", jobId, candidateId],
  queryFn: async () => {
    const { data, error } = await supabase.from("candidate_analyses").select("status, result, error, created_at").eq("job_id", jobId).eq("candidate_id", candidateId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  },
});
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const analyzeCandidate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ jobId: z.uuid(), candidateId: z.uuid(), retry: z.boolean().optional() }))
  .handler(async ({ data, context }) => {
    const { runCandidateAnalysis } = await import("@/lib/candidate-analysis.server");
    return runCandidateAnalysis(context.supabase, context.userId, { jobId: data.jobId, candidateId: data.candidateId, ...(data.retry !== undefined ? { retry: data.retry } : {}) });
  });
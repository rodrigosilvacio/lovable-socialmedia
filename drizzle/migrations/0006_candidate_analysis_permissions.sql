ALTER TABLE public.job_matches ADD COLUMN analysis_consent boolean NOT NULL DEFAULT false;
GRANT UPDATE(analysis_consent) ON public.job_matches TO authenticated;
CREATE TABLE public.candidate_analyses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
 candidate_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 input_hash text NOT NULL,
 status text NOT NULL DEFAULT 'processing' CHECK(status IN ('processing', 'completed', 'failed')),
 result jsonb,
 error text,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(job_id, candidate_id, input_hash)
);
CREATE INDEX candidate_analyses_job_idx ON public.candidate_analyses(job_id, candidate_id, created_at DESC);
CREATE INDEX candidate_analyses_candidate_idx ON public.candidate_analyses(candidate_id);
GRANT SELECT ON public.candidate_analyses TO authenticated;
GRANT ALL ON public.candidate_analyses TO service_role;
ALTER TABLE public.candidate_analyses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Job authors read their candidate analyses" ON public.candidate_analyses FOR SELECT TO authenticated USING(job_id IN (SELECT id FROM public.jobs WHERE author_id=(select auth.uid())));
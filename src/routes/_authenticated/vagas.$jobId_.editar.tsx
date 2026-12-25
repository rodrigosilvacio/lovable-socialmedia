import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { JobForm } from "@/components/JobForm";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { privateHead } from "@/lib/head";
import { jobQuery, saveJob, type JobValues } from "@/lib/jobs";
import { requireProfile } from "@/lib/profile";

export const Route = createFileRoute("/_authenticated/vagas/$jobId_/editar")({
  head: () => privateHead("Editar vaga", "Atualize os dados da sua vaga."),
  loader: async ({ context, params }) => {
    await requireProfile(context.queryClient, context.user.id);
    const job = await context.queryClient.ensureQueryData(jobQuery(params.jobId));
    if (!job || job.author_id !== context.user.id || job.moderation_status === "removed") throw notFound();
  },
  component: EditJobPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function EditJobPage() {
  const { jobId } = Route.useParams();
  const { data: job } = useSuspenseQuery(jobQuery(jobId));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  if (!job) return null;

  async function save(values: JobValues) {
    try {
      await saveJob(values, jobId);
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Vaga atualizada.");
      void navigate({ to: "/vagas/$jobId", params: { jobId } });
    } catch {
      toast.error("Não foi possível salvar a vaga. Tente de novo.");
    }
  }

  return (
    <AppShell back>
      <h1 className="mb-6 text-3xl font-bold text-foreground">Editar vaga</h1>
      <JobForm
        initial={{ title: job.title, company: job.company, location: job.location, workModel: job.work_model as JobValues["workModel"], contractType: (job.contract_type ?? "") as JobValues["contractType"], seniority: (job.seniority ?? "") as JobValues["seniority"], salaryMin: job.salary_min?.toString() ?? "", salaryMax: job.salary_max?.toString() ?? "", description: job.description, contact: job.contact ?? "" }}
        submitLabel="Salvar vaga"
        onSubmit={save}
      />
    </AppShell>
  );
}

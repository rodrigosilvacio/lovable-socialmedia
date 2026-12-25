import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { JobForm } from "@/components/JobForm";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { privateHead } from "@/lib/head";
import { saveJob, type JobValues } from "@/lib/jobs";
import { requireProfile } from "@/lib/profile";
import { friendlyError } from "@/lib/text";

export const Route = createFileRoute("/_authenticated/vagas/nova")({
  head: () => privateHead("Publicar vaga", "Divulgue uma oportunidade no LoungeJobs."),
  loader: async ({ context }) => {
    await requireProfile(context.queryClient, context.user.id);
  },
  component: NewJobPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function NewJobPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function publish(values: JobValues) {
    try {
      const jobId = await saveJob(values);
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Vaga publicada.");
      void navigate({ to: "/vagas/$jobId", params: { jobId } });
    } catch (error) {
      toast.error(friendlyError(error, "Não foi possível publicar a vaga. Tente de novo."));
    }
  }

  return (
    <AppShell>
      <h1 className="text-3xl font-bold text-foreground">Publicar vaga</h1>
      <p className="mt-2 mb-6 text-base text-muted-foreground">
        É grátis e sem limite. A vaga aparece no feed assim que você publicar e fica aberta por 30 dias; depois é encerrada automaticamente e você pode reabrir.
      </p>
      <JobForm submitLabel="Publicar vaga" onSubmit={publish} />
    </AppShell>
  );
}

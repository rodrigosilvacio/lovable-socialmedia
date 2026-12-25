import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { Briefcase, MapPin } from "lucide-react";

import { AppShell, EmptyState, ListSkeleton } from "@/components/AppShell";
import { BlockButton } from "@/components/BlockButton";
import { FollowButton } from "@/components/FollowButton";
import { JobCard } from "@/components/JobCard";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { privateHead } from "@/lib/head";
import { jobsByAuthorQuery } from "@/lib/jobs";
import { requireProfile } from "@/lib/profile";
import { isBlockedQuery, publicProfileQuery } from "@/lib/social";

export const Route = createFileRoute("/_authenticated/pessoas/$userId")({
  head: () => privateHead("Perfil", "Perfil de uma pessoa no LoungeJobs."),
  loader: async ({ context, params }) => {
    await requireProfile(context.queryClient, context.user.id);
    if (params.userId === context.user.id) throw redirect({ to: "/perfil" });
    if (!/^[0-9a-f-]{36}$/i.test(params.userId)) throw notFound();
    const person = await context.queryClient.ensureQueryData(publicProfileQuery(params.userId));
    if (!person) throw notFound();
  },
  component: PersonPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function PersonPage() {
  const { user } = Route.useRouteContext();
  const { userId } = Route.useParams();
  const { data: person } = useSuspenseQuery(publicProfileQuery(userId));
  const { data: jobs, isPending } = useQuery(jobsByAuthorQuery(userId));
  const { data: blocked = false } = useQuery(isBlockedQuery(user.id, userId));
  if (!person) return null;

  return (
    <AppShell back>
      <section className="flex flex-col items-center text-center">
        <ProfileAvatar name={person.full_name} avatarPath={person.avatar_path} className="size-28" />
        <h1 className="mt-4 text-3xl font-bold break-words text-foreground">{person.full_name}</h1>
        <p className="mt-2 flex items-center gap-2 text-base text-foreground">
          <Briefcase className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="break-words">{person.job_title}</span>
        </p>
        <p className="mt-1 flex items-center gap-2 text-base text-muted-foreground">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          <span className="break-words">{person.city}</span>
        </p>
        <div className="mt-6 w-full space-y-2">
          {blocked ? (
            <p role="status" className="rounded-2xl bg-surface p-4 text-sm text-foreground">
              Você bloqueou esta pessoa. Vocês não veem as vagas e os comentários um do outro e não podem trocar mensagens.
            </p>
          ) : (
            <FollowButton me={user.id} other={person.id} name={person.full_name} />
          )}
          <BlockButton me={user.id} other={person.id} name={person.full_name} blocked={blocked} />
        </div>
      </section>

      {blocked ? null : <section aria-labelledby="vagas-da-pessoa" className="mt-8 space-y-4">
        <h2 id="vagas-da-pessoa" className="text-xl font-bold text-foreground">Vagas publicadas</h2>
        {isPending ? (
          <ListSkeleton />
        ) : jobs && jobs.length > 0 ? (
          jobs.map((job) => <JobCard key={job.id} job={job} userId={user.id} />)
        ) : (
          <EmptyState title="Nenhuma vaga publicada" />
        )}
      </section>}
    </AppShell>
  );
}

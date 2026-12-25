import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Briefcase, FileText, LogOut, MapPin, Pencil, Settings, ShieldCheck } from "lucide-react";

import { AppShell, EmptyState, ListSkeleton } from "@/components/AppShell";
import { JobCard } from "@/components/JobCard";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { matchStatusLabel } from "@/lib/candidacy";
import { jobsByAuthorQuery, myApplicationsQuery } from "@/lib/jobs";
import { isAdminQuery, myProfileQuery } from "@/lib/profile";
import { followCountsQuery, standingQuery } from "@/lib/social";

export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => ({
    meta: [
      { title: "Meu perfil — LoungeJobs" },
      { name: "description", content: "Seu perfil no LoungeJobs." },
      { property: "og:title", content: "Meu perfil — LoungeJobs" },
      { property: "og:description", content: "Seu perfil no LoungeJobs." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    const profile = await context.queryClient.ensureQueryData(myProfileQuery(context.user.id));
    if (!profile) throw redirect({ to: "/boas-vindas" });
    await context.queryClient.ensureQueryData(isAdminQuery(context.user.id));
  },
  component: ProfilePage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(myProfileQuery(user.id));
  const { data: isAdmin } = useSuspenseQuery(isAdminQuery(user.id));
  const { data: counts } = useQuery(followCountsQuery(user.id));
  const { data: standing } = useQuery(standingQuery(user.id));
  const { data: jobs, isPending } = useQuery(jobsByAuthorQuery(user.id));
  const { data: applications } = useQuery(myApplicationsQuery(user.id));

  if (!profile) return null;

  return (
    <AppShell>
      <section className="flex flex-col items-center text-center">
        <ProfileAvatar name={profile.full_name} avatarPath={profile.avatar_path} className="size-28" />
        <h1 className="mt-4 text-3xl font-bold break-words text-foreground">{profile.full_name}</h1>
        {isAdmin ? (
          <Badge variant="secondary" className="mt-2 gap-1">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Administrador
          </Badge>
        ) : null}
        <p className="mt-3 flex items-center gap-2 text-base text-foreground">
          <Briefcase className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="break-words">{profile.job_title}</span>
        </p>
        <p className="mt-1 flex items-center gap-2 text-base text-muted-foreground">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          <span className="break-words">{profile.city}</span>
        </p>
        <p className="mt-2 text-sm break-all text-muted-foreground">{user.email}</p>

        <dl className="mt-5 grid w-full grid-cols-2 gap-3">
          <div className="rounded-2xl bg-surface p-3">
            <dd className="font-display text-2xl font-bold text-foreground">{counts?.followers ?? 0}</dd>
            <dt className="text-sm text-muted-foreground">Seguidores</dt>
          </div>
          <div className="rounded-2xl bg-surface p-3">
            <dd className="font-display text-2xl font-bold text-foreground">{counts?.following ?? 0}</dd>
            <dt className="text-sm text-muted-foreground">Seguindo</dt>
          </div>
        </dl>

        {standing?.warned_at ? (
          <p className="mt-4 w-full rounded-2xl bg-match p-4 text-left text-sm font-medium text-match-foreground">
            Aviso da moderação: você tem {standing.removals_count}{" "}
            {standing.removals_count === 1 ? "remoção" : "remoções"}. Com 3 remoções, a conta é suspensa.
          </p>
        ) : null}

        <div className="mt-6 grid w-full grid-cols-2 gap-3">
          <Button asChild variant="outline" className="h-12 text-base">
            <Link to="/editar-perfil">
              <Pencil aria-hidden="true" />
              Editar perfil
            </Link>
          </Button>
          <Button variant="outline" className="h-12 text-base" onClick={() => void supabase.auth.signOut()}>
            <LogOut aria-hidden="true" />
            Sair
          </Button>
          <Button asChild variant="outline" className="h-12 text-base">
            <Link to="/curriculo">
              <FileText aria-hidden="true" />
              Meu currículo
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-12 text-base">
            <Link to="/conta">
              <Settings aria-hidden="true" />
              Conta
            </Link>
          </Button>
        </div>
      </section>

      {applications && applications.length > 0 ? (
        <section aria-labelledby="minhas-candidaturas" className="mt-8">
          <h2 id="minhas-candidaturas" className="text-xl font-bold text-foreground">Minhas candidaturas</h2>
          <ul className="mt-3 space-y-2">
            {applications.map((item) =>
              item.job ? (
                <li key={item.job_id}>
                  <Link to="/vagas/$jobId" params={{ jobId: item.job_id }} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-3 shadow-card outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="min-w-0">
                      <span className="block truncate text-base font-semibold text-foreground">{item.job.title}</span>
                      <span className="block truncate text-sm text-muted-foreground">{item.job.company}{item.job.status === "closed" ? " · vaga encerrada" : ""}</span>
                    </span>
                    <Badge variant={item.status === "selected" ? "match" : "secondary"}>{matchStatusLabel(item.status)}</Badge>
                  </Link>
                </li>
              ) : null,
            )}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="minhas-vagas" className="mt-8 space-y-4">
        <h2 id="minhas-vagas" className="text-xl font-bold text-foreground">Minhas vagas</h2>
        {isPending ? (
          <ListSkeleton />
        ) : jobs && jobs.length > 0 ? (
          jobs.map((job) => <JobCard key={job.id} job={job} userId={user.id} />)
        ) : (
          <EmptyState title="Você ainda não publicou vagas">
            <Button asChild className="mt-3 min-h-11">
              <Link to="/vagas/nova">Publicar vaga</Link>
            </Button>
          </EmptyState>
        )}
      </section>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        <Link to="/regras" className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Regras da comunidade
        </Link>
        {" · "}
        <Link to="/privacidade" className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Privacidade
        </Link>
      </p>
    </AppShell>
  );
}

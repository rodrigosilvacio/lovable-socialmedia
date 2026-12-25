import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { Building2, Mail, MapPin, Phone } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Comments } from "@/components/Comments";
import { JobMenu, JobSalary, JobStatusBadges, SaveJobButton } from "@/components/JobCard";
import { MatchList } from "@/components/MatchList";
import { MatchButton } from "@/components/MatchButton";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { MatchMaterials } from "@/components/MatchMaterials";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { privateHead } from "@/lib/head";
import { countOf, jobContactHref, jobQuery } from "@/lib/jobs";
import { requireProfile } from "@/lib/profile";
import { timeAgo } from "@/lib/text";

const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export const Route = createFileRoute("/_authenticated/vagas/$jobId")({
  head: () => privateHead("Vaga", "Detalhes da vaga no LoungeJobs."),
  loader: async ({ context, params }) => {
    await requireProfile(context.queryClient, context.user.id);
    if (!isUuid(params.jobId)) throw notFound();
    const job = await context.queryClient.ensureQueryData(jobQuery(params.jobId));
    if (!job) throw notFound();
  },
  component: JobPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const personLink = "rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

function JobPage() {
  const [justMatched, setJustMatched] = useState(false);
  const { user } = Route.useRouteContext();
  const { jobId } = Route.useParams();
  const navigate = useNavigate();
  const { data: job } = useSuspenseQuery(jobQuery(jobId));
  const mine = job?.author_id === user.id;
  if (!job) return null;
  const visible = job.moderation_status === "visible";
  const contactHref = job.contact ? jobContactHref(job.contact) : null;

  return (
    <AppShell back>
      {job.moderation_status === "under_review" ? (
        <p role="status" className="mb-4 rounded-2xl bg-match p-4 text-sm font-medium text-match-foreground">
          Esta vaga está em análise pela moderação e não aparece no feed por enquanto.
        </p>
      ) : null}
      {job.moderation_status === "removed" ? (
        <p role="status" className="mb-4 rounded-2xl bg-destructive p-4 text-sm font-medium text-destructive-foreground">
          Esta vaga foi removida pela moderação.
        </p>
      ) : null}

      <article>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <h1 className="text-3xl leading-tight font-bold break-words text-foreground">{job.title}</h1>
          <div className="flex items-center">
            {!mine && visible ? <SaveJobButton job={job} userId={user.id} /> : null}
            <JobMenu job={job} userId={user.id} afterDelete={() => void navigate({ to: "/feed" })} />
          </div>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="size-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{job.company}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{job.location}</span>
          </span>
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5 empty:hidden">
          <JobStatusBadges job={job} />
        </div>
        <JobSalary job={job} />
        {mine && job.status === "open" && visible ? (
          <p className="mt-3 rounded-2xl bg-surface p-3 text-sm text-muted-foreground">
            Esta vaga será encerrada automaticamente em {new Date(job.expires_at).toLocaleDateString("pt-BR")}. Você recebe um aviso e pode reabrir por mais 30 dias.
          </p>
        ) : null}

        {job.author ? (
          <div className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl bg-surface p-3">
            <ProfileAvatar name={job.author.full_name} avatarPath={job.author.avatar_path} className="size-11" fallbackClassName="text-sm" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Publicada {timeAgo(job.created_at)} por</p>
              <Link to="/pessoas/$userId" params={{ userId: job.author.id }} className={`block truncate text-base font-semibold text-foreground ${personLink}`}>
                {job.author.full_name}
              </Link>
            </div>
          </div>
        ) : null}

        <p className="mt-5 text-base leading-relaxed break-words whitespace-pre-line text-foreground">{job.description}</p>

        {job.contact ? (
          <section aria-labelledby="contato-titulo" className="mt-6 rounded-2xl bg-surface p-4">
            <h2 id="contato-titulo" className="text-lg font-bold text-foreground">Contato para a vaga</h2>
            {contactHref ? (
              <a href={contactHref} className="mt-1 flex min-h-11 items-center gap-2 rounded-md text-base font-medium text-primary underline underline-offset-4 outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                {job.contact.includes("@") ? <Mail className="size-5 shrink-0" aria-hidden="true" /> : <Phone className="size-5 shrink-0" aria-hidden="true" />}
                <span className="min-w-0 break-all">{job.contact}</span>
              </a>
            ) : <p className="mt-2 break-words text-foreground">{job.contact}</p>}
          </section>
        ) : null}

        {!mine && visible ? (
          <div className="mt-6 rounded-3xl bg-card p-4 shadow-card">
            <MatchButton jobId={job.id} userId={user.id} matched={countOf(job.matches) > 0} closed={job.status === "closed"} onMatchChange={setJustMatched} />
            {countOf(job.matches) > 0 || justMatched ? <MatchMaterials jobId={job.id} userId={user.id} defaultOpen={justMatched} /> : null}
            <p className="mt-2 text-sm text-muted-foreground">
              Match é só uma demonstração de interesse. Apenas quem publicou a vaga vê quem deu Match.
            </p>
          </div>
        ) : null}
      </article>

      {mine ? <MatchList jobId={job.id} canTalk={visible} /> : null}

      <div className="mt-8">
        <Comments jobId={job.id} userId={user.id} canComment={visible} />
      </div>
    </AppShell>
  );
}

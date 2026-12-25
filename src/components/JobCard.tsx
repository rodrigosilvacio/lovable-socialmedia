import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Banknote, Bookmark, BookmarkCheck, Building2, Flag, Handshake, Lock, LockOpen, MapPin, MessageCircle, MoreVertical, Pencil, Trash2, Wifi } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { MatchButton } from "@/components/MatchButton";
import { MatchMaterials } from "@/components/MatchMaterials";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { ReportDialog } from "@/components/ReportDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { CONTRACT_TYPES, countOf, formatSalary, optionLabel, SENIORITIES, setSaved, WORK_MODELS, type Job } from "@/lib/jobs";
import { timeAgo } from "@/lib/text";

const linkFocus = "rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

export function SaveJobButton({ job, userId }: { job: Pick<Job, "id" | "title" | "saved">; userId: string }) {
  const queryClient = useQueryClient();
  const saved = countOf(job.saved) > 0;
  const toggle = useMutation({
    mutationFn: () => setSaved(job.id, userId, !saved),
    onSuccess: () => {
      toast.success(saved ? "Vaga removida das salvas." : "Vaga salva para ver depois.");
      return queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: () => toast.error("Não foi possível salvar a vaga. Tente de novo."),
  });
  return (
    <Button variant="ghost" size="icon" className="size-11 shrink-0 text-primary" aria-pressed={saved} aria-label={`${saved ? "Remover das salvas" : "Salvar para ver depois"}: ${job.title}`} disabled={toggle.isPending} onClick={() => toggle.mutate()}>
      {saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
    </Button>
  );
}

export function JobSalary({ job }: { job: Pick<Job, "salary_min" | "salary_max"> }) {
  const salary = formatSalary(job.salary_min, job.salary_max);
  if (!salary) return null;
  return (
    <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
      <Banknote className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">Faixa salarial: </span>
      {salary}
    </p>
  );
}

export function JobStatusBadges({ job }: { job: Pick<Job, "work_model" | "contract_type" | "seniority" | "status" | "moderation_status"> }) {
  const contract = optionLabel(CONTRACT_TYPES, job.contract_type);
  const seniority = optionLabel(SENIORITIES, job.seniority);
  return (
    <>
      <Badge variant="secondary" className="gap-1">
        {job.work_model === "remoto" ? <Wifi className="size-3" aria-hidden="true" /> : null}
        {optionLabel(WORK_MODELS, job.work_model) ?? "Presencial"}
      </Badge>
      {contract ? <Badge variant="outline">{contract}</Badge> : null}
      {seniority ? <Badge variant="outline">{seniority}</Badge> : null}
      {job.status === "closed" ? <Badge variant="outline">Encerrada</Badge> : null}
      {job.moderation_status === "under_review" ? <Badge variant="match">Em análise</Badge> : null}
      {job.moderation_status === "removed" ? <Badge variant="destructive">Removida</Badge> : null}
    </>
  );
}

export function JobMenu({ job, userId, afterDelete }: { job: Job; userId: string; afterDelete?: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const mine = job.author_id === userId;
  const editable = job.moderation_status !== "removed";

  const setStatus = useMutation({
    mutationFn: async () => {
      const next = job.status === "open" ? "closed" : "open";
      const { error } = await supabase.from("jobs").update({ status: next }).eq("id", job.id);
      if (error) throw error;
      return next;
    },
    onSuccess: (next) => {
      toast.success(next === "closed" ? "Vaga encerrada." : "Vaga reaberta.");
      return queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: () => toast.error("Não foi possível atualizar a vaga."),
  });
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("jobs").delete().eq("id", job.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Vaga apagada.");
      afterDelete?.();
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: () => toast.error("Não foi possível apagar a vaga."),
  });

  if (mine && !editable) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`Mais opções da vaga ${job.title}`}>
            <MoreVertical aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48 rounded-2xl">
          {mine ? (
            <>
              <DropdownMenuItem className="min-h-11" onSelect={() => void navigate({ to: "/vagas/$jobId/editar", params: { jobId: job.id } })}>
                <Pencil aria-hidden="true" />
                Editar vaga
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" onSelect={() => setStatus.mutate()}>
                {job.status === "open" ? <Lock aria-hidden="true" /> : <LockOpen aria-hidden="true" />}
                {job.status === "open" ? "Encerrar vaga" : "Reabrir vaga"}
              </DropdownMenuItem>
              {job.moderation_status === "visible" ? (
                <DropdownMenuItem className="min-h-11 text-destructive focus:text-destructive" onSelect={() => setDeleting(true)}>
                  <Trash2 aria-hidden="true" />
                  Apagar vaga
                </DropdownMenuItem>
              ) : null}
            </>
          ) : (
            <DropdownMenuItem className="min-h-11" onSelect={() => setReporting(true)}>
              <Flag aria-hidden="true" />
              Denunciar vaga
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ReportDialog target={{ kind: "job", id: job.id }} open={reporting} onOpenChange={setReporting} />
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-3xl sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar esta vaga?</AlertDialogTitle>
            <AlertDialogDescription>
              A vaga, os comentários e os Matches serão apagados. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Cancelar</AlertDialogCancel>
            <AlertDialogAction className="min-h-11" onClick={() => remove.mutate()}>
              Apagar vaga
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function JobCard({ job, userId }: { job: Job; userId: string }) {
  const [justMatched, setJustMatched] = useState(false);
  const mine = job.author_id === userId;
  const matches = countOf(job.matches);
  const comments = countOf(job.comments);

  return (
    <article className="rounded-3xl bg-card p-4 shadow-card">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <ProfileAvatar name={job.author?.full_name ?? ""} avatarPath={job.author?.avatar_path ?? null} className="size-10" fallbackClassName="text-sm" />
        <div className="min-w-0">
          {job.author ? (
            <Link to="/pessoas/$userId" params={{ userId: job.author.id }} className={`block truncate text-sm font-semibold text-foreground ${linkFocus}`}>
              {job.author.full_name}
            </Link>
          ) : null}
          <p className="truncate text-xs text-muted-foreground">
            {job.author?.job_title} · {timeAgo(job.created_at)}
          </p>
        </div>
        <JobMenu job={job} userId={userId} />
      </div>

      <h2 className="mt-3 text-xl leading-snug font-bold break-words text-foreground">
        <Link to="/vagas/$jobId" params={{ jobId: job.id }} className={linkFocus}>
          {job.title}
        </Link>
      </h2>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1">
          <Building2 className="size-4 shrink-0" aria-hidden="true" />
          <span className="break-words">{job.company}</span>
        </span>
        <span className="inline-flex min-w-0 items-center gap-1">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          <span className="break-words">{job.location}</span>
        </span>
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden">
        <JobStatusBadges job={job} />
      </div>
      <JobSalary job={job} />
      <p className="mt-3 line-clamp-3 text-base leading-relaxed break-words whitespace-pre-line text-foreground">
        {job.description}
      </p>

      <div className="mt-4 flex items-center justify-between gap-3">
        {mine ? (
          <Link to="/vagas/$jobId" params={{ jobId: job.id }} className={`inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary ${linkFocus}`}>
            <Handshake className="size-4" aria-hidden="true" />
            {matches === 1 ? "1 Match" : `${matches} Matches`}
          </Link>
        ) : (
          <MatchButton jobId={job.id} userId={userId} matched={matches > 0} closed={job.status === "closed"} onMatchChange={setJustMatched} />
        )}
        <div className="flex items-center gap-1">
          <Link to="/vagas/$jobId" params={{ jobId: job.id }} hash="comentarios" className={`inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-muted-foreground ${linkFocus}`}>
            <MessageCircle className="size-4" aria-hidden="true" />
            {comments}
            <span className="sr-only">{comments === 1 ? " comentário" : " comentários"}</span>
          </Link>
          {!mine ? <SaveJobButton job={job} userId={userId} /> : null}
        </div>
      </div>
      {!mine && (matches > 0 || justMatched) ? <MatchMaterials jobId={job.id} userId={userId} defaultOpen={justMatched} /> : null}
    </article>
  );
}

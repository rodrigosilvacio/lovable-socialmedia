import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { CandidateAnalysis } from "@/components/CandidateAnalysis";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { StartConversationButton } from "@/components/StartConversationButton";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { arrangeMatches, MATCH_STATUSES, type MatchFilter, type MatchOrder } from "@/lib/candidacy";
import { jobMatchesQuery, matchScoresQuery, setMatchStatus } from "@/lib/jobs";

const FILTERS: { value: MatchFilter; label: string }[] = [
  { value: "all", label: "Todas as pessoas" },
  { value: "scored", label: "Com nota da IA" },
  { value: "score7", label: "Nota 7 ou mais" },
  { value: "unscored", label: "Sem nota" },
  { value: "under_review", label: "Status: em análise" },
  { value: "selected", label: "Status: selecionado" },
  { value: "not_selected", label: "Status: não selecionado" },
];

/** The job author's private list of people who gave Match. */
export function MatchList({ jobId, canTalk }: { jobId: string; canTalk: boolean }) {
  const queryClient = useQueryClient();
  const { data: matches } = useQuery(jobMatchesQuery(jobId));
  const { data: scores = {} } = useQuery(matchScoresQuery(jobId));
  const [order, setOrder] = useState<MatchOrder>("score");
  const [filter, setFilter] = useState<MatchFilter>("all");
  const status = useMutation({
    mutationFn: (input: { candidateId: string; status: string }) => setMatchStatus(jobId, input.candidateId, input.status),
    onSuccess: async (_result, input) => {
      toast.success(input.status === "under_review" ? "Status atualizado." : "Status atualizado. A pessoa foi avisada.");
      await queryClient.invalidateQueries({ queryKey: ["jobs", "matches", jobId] });
    },
    onError: () => toast.error("Não foi possível atualizar o status. Tente de novo."),
  });
  const shown = arrangeMatches(matches ?? [], scores, order, filter);

  return (
    <section aria-labelledby="matches-titulo" className="mt-8">
      <h2 id="matches-titulo" className="text-xl font-bold text-foreground">
        Quem deu Match{matches ? ` (${matches.length})` : ""}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Só você vê esta lista.</p>
      {matches && matches.length > 0 ? (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="min-w-0 space-y-1">
              <Label htmlFor="matches-order">Ordenar por</Label>
              <Select value={order} onValueChange={(value) => setOrder(value as MatchOrder)}>
                <SelectTrigger id="matches-order" className="h-12 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="score" className="min-h-11">Maior nota da IA</SelectItem>
                  <SelectItem value="recent" className="min-h-11">Mais recentes</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1">
              <Label htmlFor="matches-filter">Mostrar</Label>
              <Select value={filter} onValueChange={(value) => setFilter(value as MatchFilter)}>
                <SelectTrigger id="matches-filter" className="h-12 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FILTERS.map((item) => <SelectItem key={item.value} value={item.value} className="min-h-11">{item.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p role="status" className="sr-only">{shown.length} de {matches.length} pessoas na lista</p>
          {shown.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-surface p-4 text-sm text-muted-foreground">Ninguém corresponde a este filtro.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {shown.map((match) => {
                if (!match.person) return null;
                const score = scores[match.user_id] ?? null;
                const selectId = `match-status-${match.user_id}`;
                return (
                  <li key={match.user_id} className="rounded-2xl bg-card p-3 shadow-card">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                      <Link to="/pessoas/$userId" params={{ userId: match.person.id }} className="grid min-h-14 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                        <ProfileAvatar name={match.person.full_name} avatarPath={match.person.avatar_path} className="size-11" fallbackClassName="text-sm" />
                        <span className="min-w-0">
                          <span className="block truncate text-base font-semibold text-foreground">{match.person.full_name}</span>
                          <span className="block truncate text-sm text-muted-foreground">{match.person.job_title} · {match.person.city}</span>
                        </span>
                      </Link>
                      <Badge variant={score === null ? "outline" : "match"} className="shrink-0">
                        {score === null ? "Sem nota" : <><span className="sr-only">Nota da IA: </span>{score.toLocaleString("pt-BR")} / 10</>}
                      </Badge>
                    </div>
                    <div className="mt-3 space-y-1">
                      <Label htmlFor={selectId}>Status da candidatura</Label>
                      <Select value={match.status} disabled={status.isPending} onValueChange={(value) => status.mutate({ candidateId: match.user_id, status: value })}>
                        <SelectTrigger id={selectId} className="h-12 w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {MATCH_STATUSES.map((item) => <SelectItem key={item.value} value={item.value} className="min-h-11">{item.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    {canTalk ? <StartConversationButton jobId={jobId} candidateId={match.person.id} name={match.person.full_name} /> : null}
                    <CandidateAnalysis jobId={jobId} candidateId={match.person.id} name={match.person.full_name} linkedinUrl={match.linkedin_url} resumePath={match.resume_path} resumeName={match.resume_name} consent={match.analysis_consent} sharesProfileResume={match.share_profile_resume} />
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <p className="mt-3 rounded-2xl bg-surface p-4 text-sm text-muted-foreground">
          Ninguém deu Match ainda. Você recebe um aviso quando alguém demonstrar interesse.
        </p>
      )}
    </section>
  );
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell, EmptyState, ListSkeleton } from "@/components/AppShell";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { privateHead } from "@/lib/head";
import { isAdminQuery, requireProfile } from "@/lib/profile";
import {
  accountsStandingQuery,
  groupReports,
  moderate,
  moderationHistoryQuery,
  reasonLabel,
  reportQueueQuery,
  reviewAccount,
  type ModerationAction,
  type QueueItem,
} from "@/lib/social";
import { timeAgo } from "@/lib/text";

export const Route = createFileRoute("/_authenticated/moderacao")({
  head: () => privateHead("Moderação", "Fila de denúncias do LoungeJobs."),
  loader: async ({ context }) => {
    await requireProfile(context.queryClient, context.user.id);
    // The screen is hidden from everyone else; the data itself is only returned to the administrator.
    const isAdmin = await context.queryClient.ensureQueryData(isAdminQuery(context.user.id));
    if (!isAdmin) throw redirect({ to: "/feed" });
  },
  component: ModerationPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

type ItemAction = "keep" | "remove" | "suspend";
type AccountAction = "reinstate" | "clear_warning";

const ACTIONS: Record<ItemAction, { button: string; title: string; done: string; help: string }> = {
  keep: {
    button: "Manter",
    title: "Manter no ar",
    done: "Item mantido. As denúncias foram encerradas.",
    help: "As denúncias são encerradas e, se a vaga estava em análise, ela volta ao feed.",
  },
  remove: {
    button: "Remover",
    title: "Remover",
    done: "Item removido. O autor foi avisado.",
    help: "O autor recebe um aviso com o motivo. A 1ª remoção gera aviso; com 3 remoções a conta é suspensa.",
  },
  suspend: {
    button: "Suspender autor",
    title: "Suspender o autor",
    done: "Autor suspenso e item removido.",
    help: "O item é removido e a conta do autor é suspensa agora, com o motivo informado.",
  },
};

const ACTION_LABEL: Record<ModerationAction, string> = {
  keep: "Manteve",
  remove: "Removeu",
  suspend: "Suspendeu o autor",
  reinstate: "Reverteu a suspensão",
  clear_warning: "Retirou o aviso",
};
const TARGET_LABEL: Record<string, string> = { job: "vaga", comment: "comentário", account: "conta de" };

const ACCOUNT_ACTIONS: Record<AccountAction, { button: string; help: string; done: string }> = {
  reinstate: {
    button: "Reverter suspensão",
    help: "A pessoa volta a usar o LoungeJobs e é avisada, com o motivo. As remoções anteriores continuam contando: uma nova remoção suspende a conta de novo.",
    done: "Suspensão revertida. A pessoa foi avisada.",
  },
  clear_warning: {
    button: "Retirar aviso",
    help: "O aviso é retirado e a contagem de remoções volta a zero. A pessoa é avisada, com o motivo.",
    done: "Aviso retirado. A pessoa foi avisada.",
  },
};

function AccountsStanding() {
  const queryClient = useQueryClient();
  const accounts = useQuery(accountsStandingQuery());
  const [pending, setPending] = useState<{ userId: string; name: string; action: AccountAction } | null>(null);
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const review = useMutation({
    mutationFn: (input: { userId: string; action: AccountAction; reason: string }) => reviewAccount(input.userId, input.action, input.reason),
    onSuccess: async (_result, input) => {
      toast.success(ACCOUNT_ACTIONS[input.action].done);
      setPending(null);
      setReason("");
      await queryClient.invalidateQueries({ queryKey: ["moderation"] });
    },
    onError: () => toast.error("Não foi possível registrar a decisão. Tente de novo."),
  });
  function confirm(event: FormEvent) {
    event.preventDefault();
    if (!pending) return;
    if (!reason.trim()) {
      setMissing(true);
      return;
    }
    review.mutate({ userId: pending.userId, action: pending.action, reason: reason.trim() });
  }

  return (
    <section aria-labelledby="contas-titulo" className="mt-10">
      <h2 id="contas-titulo" className="text-xl font-bold text-foreground">Contas com aviso ou suspensão</h2>
      {accounts.isPending ? (
        <div className="mt-3"><ListSkeleton /></div>
      ) : accounts.isError ? (
        <p className="mt-3 text-sm text-destructive">Não foi possível carregar as contas.</p>
      ) : accounts.data.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nenhuma conta com aviso ou suspensão.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {accounts.data.map((account) => {
            const name = account.person?.full_name ?? "Conta";
            return (
              <li key={account.user_id} className="rounded-3xl bg-card p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-1.5">
                  {account.suspended_at ? <Badge variant="destructive">Suspensa</Badge> : <Badge variant="match">Com aviso</Badge>}
                  <Badge variant="outline">{account.removals_count === 1 ? "1 remoção" : `${account.removals_count} remoções`}</Badge>
                </div>
                <h3 className="mt-3 text-lg font-bold break-words text-foreground">
                  <Link to="/pessoas/$userId" params={{ userId: account.user_id }} className="rounded-sm underline underline-offset-2 outline-hidden focus-visible:ring-2 focus-visible:ring-ring">{name}</Link>
                </h3>
                {account.suspended_reason ? <p className="mt-1 text-sm break-words text-foreground"><span className="font-semibold">Motivo da suspensão: </span>{account.suspended_reason}</p> : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  {account.suspended_at ? (
                    <Button className="min-h-11" onClick={() => setPending({ userId: account.user_id, name, action: "reinstate" })}>Reverter suspensão<span className="sr-only"> de {name}</span></Button>
                  ) : (
                    <Button variant="outline" className="min-h-11" onClick={() => setPending({ userId: account.user_id, name, action: "clear_warning" })}>Retirar aviso<span className="sr-only"> de {name}</span></Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={pending !== null} onOpenChange={(open) => { if (!open) { setPending(null); setReason(""); setMissing(false); } }}>
        <DialogContent className="max-w-[calc(100vw-2rem)] rounded-3xl sm:max-w-md">
          {pending ? (
            <form onSubmit={confirm} noValidate>
              <DialogHeader>
                <DialogTitle>{ACCOUNT_ACTIONS[pending.action].button}: {pending.name}</DialogTitle>
                <DialogDescription>{ACCOUNT_ACTIONS[pending.action].help}</DialogDescription>
              </DialogHeader>
              <div className="mt-4 space-y-2">
                <Label htmlFor="account-reason">Motivo, enviado à pessoa</Label>
                <Textarea id="account-reason" rows={3} maxLength={500} value={reason} onChange={(event) => { setReason(event.target.value); setMissing(false); }} aria-invalid={missing ? true : undefined} aria-describedby={missing ? "account-reason-error" : undefined} />
                {missing ? <p id="account-reason-error" role="alert" className="text-sm text-destructive">Escreva o motivo para continuar.</p> : null}
              </div>
              <DialogFooter className="mt-6 gap-2">
                <Button type="button" variant="outline" className="min-h-11" onClick={() => setPending(null)}>Cancelar</Button>
                <Button type="submit" className="min-h-11" disabled={review.isPending}>{review.isPending ? "Registrando..." : `Confirmar: ${ACCOUNT_ACTIONS[pending.action].button.toLowerCase()}`}</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ModerationPage() {
  const queryClient = useQueryClient();
  const queue = useQuery(reportQueueQuery());
  const history = useQuery(moderationHistoryQuery());
  const [pending, setPending] = useState<{ item: QueueItem; action: ItemAction } | null>(null);
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const items = queue.data ? groupReports(queue.data) : [];

  const decide = useMutation({
    mutationFn: (input: { item: QueueItem; action: ItemAction; reason: string }) =>
      moderate(input.item.kind, input.item.id, input.action, input.reason),
    onSuccess: async (_result, input) => {
      toast.success(ACTIONS[input.action].done);
      setPending(null);
      setReason("");
      await queryClient.invalidateQueries({ queryKey: ["moderation"] });
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: () => toast.error("Não foi possível registrar a decisão. Tente de novo."),
  });

  function confirm(event: FormEvent) {
    event.preventDefault();
    if (!pending) return;
    if (pending.action !== "keep" && !reason.trim()) {
      setMissing(true);
      return;
    }
    decide.mutate({ ...pending, reason: reason.trim() });
  }

  return (
    <AppShell>
      <h1 className="text-3xl font-bold text-foreground">Moderação</h1>

      <section aria-labelledby="fila-titulo" className="mt-6">
        <h2 id="fila-titulo" className="text-xl font-bold text-foreground">
          Fila de denúncias{queue.data ? ` (${items.length})` : ""}
        </h2>
        <div className="mt-3 space-y-4">
          {queue.isPending ? (
            <ListSkeleton />
          ) : queue.isError ? (
            <EmptyState title="Não foi possível carregar a fila" />
          ) : items.length === 0 ? (
            <EmptyState title="Fila vazia">Nenhuma denúncia aguardando decisão.</EmptyState>
          ) : (
            items.map((item) => (
              <article key={`${item.kind}:${item.id}`} className="rounded-3xl bg-card p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary">{item.kind === "job" ? "Vaga" : "Comentário"}</Badge>
                  <Badge variant="outline">{item.total === 1 ? "1 denúncia" : `${item.total} denúncias`}</Badge>
                  {item.underReview ? <Badge variant="match">Em análise</Badge> : null}
                </div>
                <h3 className="mt-3 text-lg font-bold break-words text-foreground">{item.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Autor:{" "}
                  {item.authorId ? (
                    <Link to="/pessoas/$userId" params={{ userId: item.authorId }} className="rounded-sm font-semibold text-primary underline underline-offset-2 outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                      {item.authorName}
                    </Link>
                  ) : (
                    item.authorName
                  )}
                </p>
                <p className="mt-2 line-clamp-4 text-base break-words whitespace-pre-line text-foreground">{item.text}</p>
                <Link to="/vagas/$jobId" params={{ jobId: item.jobId }} className="mt-1 inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-primary underline underline-offset-2 outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                  Abrir a vaga
                </Link>

                <h4 className="mt-2 text-sm font-semibold text-foreground">Motivos</h4>
                <ul className="mt-1 space-y-0.5 text-sm text-foreground">
                  {item.reasons.map((entry) => (
                    <li key={entry.reason}>
                      {reasonLabel(entry.reason)} — {entry.count}
                    </li>
                  ))}
                </ul>
                {item.details.length > 0 ? (
                  <>
                    <h4 className="mt-3 text-sm font-semibold text-foreground">Detalhes informados</h4>
                    <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                      {item.details.map((detail, index) => (
                        <li key={index} className="break-words">“{detail}”</li>
                      ))}
                    </ul>
                  </>
                ) : null}

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="outline" className="min-h-11" onClick={() => setPending({ item, action: "keep" })}>Manter</Button>
                  <Button className="min-h-11" onClick={() => setPending({ item, action: "remove" })}>Remover</Button>
                  <Button variant="destructive" className="min-h-11" onClick={() => setPending({ item, action: "suspend" })}>Suspender autor</Button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      <AccountsStanding />

      <section aria-labelledby="historico-titulo" className="mt-10">
        <h2 id="historico-titulo" className="text-xl font-bold text-foreground">Histórico de decisões</h2>
        {history.isPending ? (
          <div className="mt-3"><ListSkeleton /></div>
        ) : !history.data || history.data.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Nenhuma decisão registrada ainda.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {history.data.map((entry) => (
              <li key={entry.id} className="rounded-2xl bg-surface p-3 text-sm">
                <p className="font-semibold break-words text-foreground">
                  {ACTION_LABEL[entry.action]}: {TARGET_LABEL[entry.target_type] ?? "item"} “{entry.target_summary}”
                </p>
                <p className="mt-1 text-muted-foreground">
                  Por {entry.moderator?.full_name ?? "moderador"} · {timeAgo(entry.created_at)} {entry.target_type === "account" ? "" : ` · autor: ${entry.author?.full_name ?? "conta apagada"}`}
                </p>
                <p className="mt-1 break-words text-foreground">
                  <span className="font-semibold">Por quê: </span>
                  {entry.reason ?? "sem motivo informado"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPending(null);
            setReason("");
            setMissing(false);
          }
        }}
      >
        <DialogContent className="max-w-[calc(100vw-2rem)] rounded-3xl sm:max-w-md">
          {pending ? (
            <form onSubmit={confirm} noValidate>
              <DialogHeader>
                <DialogTitle>{ACTIONS[pending.action].title}</DialogTitle>
                <DialogDescription>{ACTIONS[pending.action].help}</DialogDescription>
              </DialogHeader>
              <div className="mt-4 space-y-2">
                <Label htmlFor="decision-reason">
                  {pending.action === "keep" ? "Por quê (opcional)" : "Motivo, enviado ao autor"}
                </Label>
                <Textarea
                  id="decision-reason"
                  rows={3}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setMissing(false);
                  }}
                  aria-invalid={missing ? true : undefined}
                  aria-describedby={missing ? "decision-reason-error" : undefined}
                />
                {missing ? (
                  <p id="decision-reason-error" role="alert" className="text-sm text-destructive">
                    Escreva o motivo para continuar.
                  </p>
                ) : null}
              </div>
              <DialogFooter className="mt-6 gap-2">
                <Button type="button" variant="outline" className="min-h-11" onClick={() => setPending(null)}>Cancelar</Button>
                <Button type="submit" className="min-h-11" variant={pending.action === "suspend" ? "destructive" : "default"} disabled={decide.isPending}>
                  {decide.isPending ? "Registrando..." : `Confirmar: ${ACTIONS[pending.action].button.toLowerCase()}`}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

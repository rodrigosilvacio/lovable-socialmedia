import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Ban, AtSign, CheckCircle2, Handshake, Lock, MessageCircle, SearchCheck, Trash2, UserPlus, type LucideIcon } from "lucide-react";
import { useEffect } from "react";

import { AppShell, EmptyState, ListSkeleton } from "@/components/AppShell";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { privateHead } from "@/lib/head";
import { requireProfile } from "@/lib/profile";
import { markAllRead, notificationsQuery, type AppNotification } from "@/lib/social";
import { timeAgo } from "@/lib/text";

export const Route = createFileRoute("/_authenticated/notificacoes")({
  head: () => privateHead("Avisos", "Seus avisos no LoungeJobs."),
  loader: async ({ context }) => {
    await requireProfile(context.queryClient, context.user.id);
  },
  component: NotificationsPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function describe(item: AppNotification): { icon: LucideIcon; text: string; detail?: string } {
  const who = item.actor?.full_name ?? "Alguém";
  if (item.conversation_id) return { icon: MessageCircle, text: `${who} enviou uma mensagem para você.` };
  const job = item.job?.title ? `"${item.job.title}"` : "sua vaga";
  const reason = item.message ? { detail: `Motivo: ${item.message}` } : {};
  switch (item.type) {
    case "comment":
      return { icon: MessageCircle, text: `${who} comentou na vaga ${job}.` };
    case "mention":
      return { icon: AtSign, text: `${who} marcou você em um comentário na vaga ${job}.` };
    case "match":
      return { icon: Handshake, text: `${who} deu Match na vaga ${job}.` };
    case "follow":
      return { icon: UserPlus, text: `${who} começou a seguir você.` };
    case "job_under_review":
      return {
        icon: SearchCheck,
        text: `A vaga ${job} recebeu denúncias e está em análise. Ela saiu do feed até a moderação decidir.`,
        ...(item.message ? { detail: `Motivos informados: ${item.message}` } : {}),
      };
    case "job_restored":
      return { icon: CheckCircle2, text: `A vaga ${job} foi analisada e voltou ao feed.` };
    case "job_removed":
      return { icon: Trash2, text: `A vaga ${job} foi removida pela moderação.`, ...reason };
    case "comment_removed":
      return { icon: Trash2, text: `Um comentário seu na vaga ${job} foi removido pela moderação.`, ...reason };
    case "warning":
      return {
        icon: AlertTriangle,
        text: "Aviso da moderação: esta foi a sua primeira remoção. Com 3 remoções, a conta é suspensa.",
        ...reason,
      };
    case "reinstated":
      return { icon: CheckCircle2, text: "A suspensão da sua conta foi revertida pela moderação. Você pode voltar a usar o LoungeJobs.", ...reason };
    case "warning_cleared":
      return { icon: CheckCircle2, text: "A moderação retirou o aviso da sua conta.", ...reason };
    case "match_status":
      return {
        icon: Handshake,
        text: item.message === "selected"
          ? `Boa notícia: você foi selecionado na vaga ${job}.`
          : `Sua candidatura na vaga ${job} foi marcada como não selecionada.`,
      };
    case "job_auto_closed":
      return { icon: Lock, text: `A vaga ${job} completou 30 dias e foi encerrada automaticamente. Se ainda estiver aberta, você pode reabrir.` };
    case "suspended":
      return { icon: Ban, text: "Sua conta foi suspensa pela moderação.", ...reason };
    default:
      return { icon: MessageCircle, text: "Você tem um novo aviso." };
  }
}

function NotificationsPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data, isPending, isError, refetch } = useQuery(notificationsQuery(user.id));
  const hasUnread = data?.some((item) => item.read_at === null) ?? false;

  // Opening the screen counts as reading; the list keeps its "Novo" marks until the next visit.
  useEffect(() => {
    if (!hasUnread) return;
    void markAllRead(user.id).then(() => queryClient.invalidateQueries({ queryKey: ["notifications", "unread"] }));
  }, [hasUnread, user.id, queryClient]);

  return (
    <AppShell>
      <h1 className="text-3xl font-bold text-foreground">Avisos</h1>
      <div className="mt-5">
        {isPending ? (
          <ListSkeleton />
        ) : isError ? (
          <EmptyState title="Não foi possível carregar os avisos">
            <button type="button" className="mt-2 min-h-11 font-semibold text-primary underline" onClick={() => void refetch()}>
              Tentar de novo
            </button>
          </EmptyState>
        ) : data.length === 0 ? (
          <EmptyState title="Nenhum aviso por enquanto">
            Você recebe um aviso quando alguém comenta, marca você, dá Match na sua vaga ou começa a seguir você.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {data.map((item) => {
              const { icon: Icon, text, detail } = describe(item);
              const unread = item.read_at === null;
              const body = (
                <>
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${unread ? "bg-match text-match-foreground" : "bg-secondary text-secondary-foreground"}`}>
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base break-words text-foreground">
                      {unread ? <span className="font-bold">Novo: </span> : null}
                      {text}
                    </span>
                    {detail ? <span className="mt-1 block text-sm break-words text-foreground">{detail}</span> : null}
                    <span className="mt-1 block text-xs text-muted-foreground">{timeAgo(item.created_at)}</span>
                  </span>
                </>
              );
              const className =
                "grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl bg-card p-3 shadow-card outline-hidden focus-visible:ring-2 focus-visible:ring-ring";
              return (
                <li key={item.id}>
                  {item.conversation_id ? (
                    <Link to="/mensagens/$conversationId" params={{ conversationId: item.conversation_id }} className={className}>{body}</Link>
                  ) : item.type === "follow" && item.actor ? (
                    <Link to="/pessoas/$userId" params={{ userId: item.actor.id }} className={className}>{body}</Link>
                  ) : item.job_id && item.job ? (
                    <Link to="/vagas/$jobId" params={{ jobId: item.job_id }} className={className}>{body}</Link>
                  ) : (
                    <div className={className}>{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}

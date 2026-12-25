import { useInfiniteQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, EmptyState, ListSkeleton } from "@/components/AppShell";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { Button } from "@/components/ui/button";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { privateHead } from "@/lib/head";
import { conversationsQuery } from "@/lib/messages";
import { requireProfile } from "@/lib/profile";
import { timeAgo } from "@/lib/text";

export const Route = createFileRoute("/_authenticated/mensagens/")({
  head: () => privateHead("Mensagens", "Suas conversas privadas sobre oportunidades no LoungeJobs."),
  loader: async ({ context }) => { await requireProfile(context.queryClient, context.user.id); },
  component: InboxPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function InboxPage() {
  const { user } = Route.useRouteContext();
  const query = useInfiniteQuery(conversationsQuery(user.id));
  const conversations = query.data?.pages.flat() ?? [];
  return <AppShell>
    <h1 className="text-3xl font-bold text-foreground">Mensagens</h1>
    <p className="mt-2 text-base text-muted-foreground">Conversas privadas iniciadas a partir de um Match.</p>
    <div className="mt-5">
      {query.isPending ? <ListSkeleton /> : query.isError ? <EmptyState title="Não foi possível carregar as conversas"><Button variant="outline" className="mt-3 min-h-11" onClick={() => void query.refetch()}>Tentar de novo</Button></EmptyState> : !conversations.length ? <EmptyState title="Nenhuma conversa por enquanto">Quem publicou a vaga pode iniciar uma conversa pela lista de Matches. Quando alguém escrever para você, responda por aqui.</EmptyState> : <>
        <ul className="space-y-3">{conversations.map((conversation) => {
          const other = conversation.author_id === user.id ? conversation.candidate : conversation.author;
          return <li key={conversation.id}><Link to="/mensagens/$conversationId" params={{ conversationId: conversation.id }} className="grid min-h-20 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl bg-card p-4 shadow-card outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            <ProfileAvatar name={other?.full_name ?? "Pessoa"} avatarPath={other?.avatar_path ?? null} className="size-11" fallbackClassName="text-sm" />
            <span className="min-w-0"><span className="block truncate text-base font-bold text-foreground">{other?.full_name ?? "Pessoa"}</span><span className="block truncate text-sm text-muted-foreground">{conversation.job_title}</span><span className="mt-1 block truncate text-sm text-foreground">{conversation.last_message ?? "Comece a conversa"}</span><span className="mt-1 block text-xs text-muted-foreground">{timeAgo(conversation.last_message_at)}</span></span>
          </Link></li>;
        })}</ul>
        {query.hasNextPage ? <Button variant="outline" className="mt-4 min-h-11 w-full" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? "Carregando..." : "Mais conversas"}</Button> : null}
      </>}
    </div>
  </AppShell>;
}
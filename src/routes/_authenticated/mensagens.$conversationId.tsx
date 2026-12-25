import { useInfiniteQuery, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AppShell, EmptyState, ListSkeleton } from "@/components/AppShell";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { privateHead } from "@/lib/head";
import { conversationQuery, markConversationRead, messageSchema, messagesQuery, sendMessage } from "@/lib/messages";
import { requireProfile } from "@/lib/profile";
import { friendlyError } from "@/lib/text";

export const Route = createFileRoute("/_authenticated/mensagens/$conversationId")({
  head: () => privateHead("Conversa", "Conversa privada no LoungeJobs."),
  loader: async ({ context, params }) => {
    await requireProfile(context.queryClient, context.user.id);
    if (!/^[0-9a-f-]{36}$/i.test(params.conversationId)) throw notFound();
    const conversation = await context.queryClient.ensureQueryData(conversationQuery(params.conversationId));
    if (!conversation) throw notFound();
  },
  component: ConversationPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function ConversationPage() {
  const { user } = Route.useRouteContext();
  const { conversationId } = Route.useParams();
  const { data: conversation } = useSuspenseQuery(conversationQuery(conversationId));
  const queryClient = useQueryClient();
  const query = useInfiniteQuery(messagesQuery(conversationId));
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const messages = query.data?.pages.flat().reverse() ?? [];
  const hasUnread = messages.some((message) => message.recipient_id === user.id && !message.read_at);
  useEffect(() => {
    if (!hasUnread) return;
    const mark = () => {
      if (document.visibilityState !== "visible") return;
      void markConversationRead(conversationId, user.id).then(() => {
        void queryClient.invalidateQueries({ queryKey: ["messages-unread"] });
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      }).catch(() => setError("Não foi possível marcar as mensagens como lidas."));
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [conversationId, user.id, hasUnread, query.dataUpdatedAt, queryClient]);
  const send = useMutation({
    mutationFn: (text: string) => sendMessage(conversationId, text),
    onSuccess: async () => {
      setBody("");
      setError("");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["messages", conversationId] }), queryClient.invalidateQueries({ queryKey: ["conversations"] })]);
      input.current?.focus();
    },
    onError: (failure) => setError(friendlyError(failure, "Não foi possível enviar. Sua mensagem continua aqui; tente de novo.")),
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    const result = messageSchema.safeParse(body);
    if (!result.success) { setError(result.error.issues[0]?.message ?? "Confira a mensagem"); input.current?.focus(); return; }
    setError("");
    send.mutate(result.data);
  }
  if (!conversation) return null;
  const other = conversation.author_id === user.id ? conversation.candidate : conversation.author;
  return <AppShell back>
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
      <ProfileAvatar name={other?.full_name ?? "Pessoa"} avatarPath={other?.avatar_path ?? null} className="size-11" fallbackClassName="text-sm" />
      <div className="min-w-0"><h1 className="break-words text-2xl font-bold text-foreground">{other?.full_name ?? "Conversa"}</h1><p className="mt-1 text-sm text-muted-foreground">Conversa privada · {conversation.job_title}</p></div>
    </div>
    {conversation.job_id ? <Link to="/vagas/$jobId" params={{ jobId: conversation.job_id }} className="mt-2 inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-primary underline outline-hidden focus-visible:ring-2 focus-visible:ring-ring">Ver vaga</Link> : null}
    {query.isPending ? <ListSkeleton /> : query.isError ? <EmptyState title="Não foi possível carregar as mensagens"><Button variant="outline" className="mt-3 min-h-11" onClick={() => void query.refetch()}>Tentar de novo</Button></EmptyState> : <>
      {query.hasNextPage ? <Button variant="outline" className="mt-4 min-h-11 w-full" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? "Carregando..." : "Mensagens anteriores"}</Button> : null}
      {messages.length ? <ol aria-label="Mensagens da conversa" aria-live="polite" aria-relevant="additions" className="my-5 space-y-3">{messages.map((message) => {
        const mine = message.sender_id === user.id;
        return <li key={message.id} className={`w-fit max-w-[90%] rounded-2xl p-3 ${mine ? "ml-auto bg-primary text-primary-foreground" : "bg-surface text-foreground"}`}><span className="sr-only">{mine ? "Você" : other?.full_name ?? "Pessoa"}: </span><p className="text-base break-words whitespace-pre-wrap">{message.body}</p><time dateTime={message.created_at} className="mt-1 block text-xs opacity-80">{new Date(message.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</time></li>;
      })}</ol> : <p className="my-6 rounded-2xl bg-surface p-4 text-sm text-muted-foreground">Comece a conversa sobre a vaga. Só vocês dois podem ler as mensagens.</p>}
    </>}
    <form onSubmit={submit} className="mt-5 space-y-2" aria-busy={send.isPending}>
      <Label htmlFor="message-body">Sua mensagem</Label>
      <Textarea ref={input} id="message-body" rows={3} maxLength={2000} placeholder="Escreva para conversar sobre a vaga..." value={body} disabled={send.isPending} onChange={(event) => setBody(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? "message-error" : undefined} />
      {error ? <p id="message-error" role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" className="min-h-11 w-full" disabled={send.isPending || query.isError || query.isPending}><Send aria-hidden="true" />{send.isPending ? "Enviando..." : "Enviar mensagem"}</Button>
    </form>
  </AppShell>;
}
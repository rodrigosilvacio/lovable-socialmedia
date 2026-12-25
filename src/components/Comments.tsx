import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Flag, MoreVertical, Send, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ProfileAvatar } from "@/components/ProfileAvatar";
import { ReportDialog } from "@/components/ReportDialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { commentSchema, commentsQuery, searchPeople, type JobComment } from "@/lib/jobs";
import { activeMention, friendlyError, mentionsInText, splitMentions, timeAgo, type MentionRef } from "@/lib/text";

function CommentItem({ comment, userId, jobId }: { comment: JobComment; userId: string; jobId: string }) {
  const queryClient = useQueryClient();
  const [reporting, setReporting] = useState(false);
  const mine = comment.author_id === userId;
  const mentions = comment.mentions.flatMap((row) => (row.person ? [row.person] : []));
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("job_comments").delete().eq("id", comment.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Comentário apagado.");
      await queryClient.invalidateQueries({ queryKey: ["comments", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: () => toast.error("Não foi possível apagar o comentário."),
  });
  const name = comment.author?.full_name ?? "Pessoa";

  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3">
      <ProfileAvatar name={name} avatarPath={comment.author?.avatar_path ?? null} className="size-9" fallbackClassName="text-xs" />
      <div className="min-w-0 rounded-2xl bg-surface px-3 py-2">
        <p className="text-sm">
          {comment.author ? (
            <Link to="/pessoas/$userId" params={{ userId: comment.author.id }} className="rounded-sm font-semibold text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
              {name}
            </Link>
          ) : (
            <span className="font-semibold">{name}</span>
          )}
          <span className="text-muted-foreground"> · {timeAgo(comment.created_at)}</span>
        </p>
        <p className="mt-0.5 text-base break-words whitespace-pre-line text-foreground">
          {splitMentions(comment.body, mentions).map((segment, index) =>
            segment.mention ? (
              <Link key={index} to="/pessoas/$userId" params={{ userId: segment.mention.id }} className="rounded-sm font-semibold text-primary underline underline-offset-2 outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                {segment.text}
              </Link>
            ) : (
              <span key={index}>{segment.text}</span>
            ),
          )}
        </p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-11" aria-label={`Mais opções do comentário de ${name}`}>
            <MoreVertical aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48 rounded-2xl">
          {mine ? (
            <DropdownMenuItem className="min-h-11 text-destructive focus:text-destructive" onSelect={() => remove.mutate()}>
              <Trash2 aria-hidden="true" />
              Apagar comentário
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem className="min-h-11" onSelect={() => setReporting(true)}>
              <Flag aria-hidden="true" />
              Denunciar comentário
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ReportDialog target={{ kind: "comment", id: comment.id }} open={reporting} onOpenChange={setReporting} />
    </li>
  );
}

export function Comments({ jobId, userId, canComment }: { jobId: string; userId: string; canComment: boolean }) {
  const queryClient = useQueryClient();
  const { data: comments, isPending } = useQuery(commentsQuery(jobId));
  const [body, setBody] = useState("");
  const [picked, setPicked] = useState<MentionRef[]>([]);
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const { data: people = [] } = useQuery({
    queryKey: ["people-search", mention?.query ?? ""],
    queryFn: () => searchPeople(mention?.query ?? ""),
    enabled: mention !== null,
    staleTime: 30_000,
  });
  const suggestions = mention ? people.filter((person) => person.id !== userId) : [];

  const send = useMutation({
    mutationFn: async (text: string) => {
      const { error: failure } = await supabase.rpc("add_comment", {
        _job_id: jobId,
        _body: text,
        _mentions: mentionsInText(text, picked).map((person) => person.id),
      });
      if (failure) throw failure;
    },
    onSuccess: async () => {
      setBody("");
      setPicked([]);
      setMention(null);
      toast.success("Comentário publicado.");
      await queryClient.invalidateQueries({ queryKey: ["comments", jobId] });
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (failure) => toast.error(friendlyError(failure, "Não foi possível publicar o comentário. Tente de novo.")),
  });

  function onChange(text: string, caret: number) {
    setBody(text);
    setError(null);
    setMention(activeMention(text, caret));
  }

  function pick(person: MentionRef) {
    if (!mention) return;
    const caret = field.current?.selectionStart ?? body.length;
    const next = `${body.slice(0, mention.start)}@${person.full_name} ${body.slice(caret)}`;
    setBody(next);
    setPicked((current) => [...current, { id: person.id, full_name: person.full_name }]);
    setMention(null);
    field.current?.focus();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = commentSchema.safeParse(body);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Escreva um comentário");
      field.current?.focus();
      return;
    }
    send.mutate(result.data);
  }

  return (
    <section id="comentarios" aria-labelledby="comentarios-titulo" className="scroll-mt-20">
      <h2 id="comentarios-titulo" className="text-xl font-bold text-foreground">
        Comentários{comments ? ` (${comments.length})` : ""}
      </h2>

      {isPending ? (
        <p role="status" className="mt-3 text-sm text-muted-foreground">Carregando comentários...</p>
      ) : comments && comments.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} userId={userId} jobId={jobId} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Ninguém comentou ainda. Comece a conversa.</p>
      )}

      {canComment ? (
        <form onSubmit={submit} noValidate className="mt-5 space-y-2">
          <Label htmlFor="comment-body">Seu comentário</Label>
          <Textarea
            id="comment-body"
            ref={field}
            rows={3}
            maxLength={1000}
            value={body}
            placeholder="Escreva aqui. Use @ para marcar alguém."
            onChange={(event) => onChange(event.target.value, event.target.selectionStart)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "comment-error comment-help" : "comment-help"}
          />
          <p id="comment-help" className="text-xs text-muted-foreground">
            Digite @ e o nome para marcar uma pessoa; ela recebe um aviso.
          </p>
          {error ? <p id="comment-error" className="text-sm text-destructive">{error}</p> : null}
          {mention ? (
            <div role="group" aria-label="Pessoas para marcar" className="rounded-2xl border border-border bg-card p-1">
              {suggestions.length > 0 ? (
                suggestions.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => pick(person)}
                    className="grid min-h-12 w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl px-2 text-left outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ProfileAvatar name={person.full_name} avatarPath={person.avatar_path} className="size-8" fallbackClassName="text-xs" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">Marcar {person.full_name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{person.job_title}</span>
                    </span>
                  </button>
                ))
              ) : (
                <p className="px-3 py-2 text-sm text-muted-foreground">Nenhuma pessoa encontrada com esse nome.</p>
              )}
            </div>
          ) : null}
          <Button type="submit" className="min-h-11" disabled={send.isPending}>
            <Send aria-hidden="true" />
            {send.isPending ? "Publicando..." : "Comentar"}
          </Button>
        </form>
      ) : (
        <p className="mt-4 rounded-2xl bg-surface p-4 text-sm text-muted-foreground">
          Esta vaga não aceita novos comentários no momento.
        </p>
      )}
    </section>
  );
}

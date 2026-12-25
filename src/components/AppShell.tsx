import { useQuery } from "@tanstack/react-query";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Bell, Briefcase, LogOut, MessageCircle, PlusCircle, ShieldCheck, User } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { isAdminQuery } from "@/lib/profile";
import { standingQuery, unreadCountQuery } from "@/lib/social";
import { unreadMessagesQuery } from "@/lib/messages";
import { useMessagesRealtime } from "@/hooks/use-messages-realtime";

const authed = getRouteApi("/_authenticated");

const navClass =
  "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium text-muted-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring data-[status=active]:font-bold data-[status=active]:text-primary";

type Props = {
  /** Shows a "Voltar" button instead of the logo. */
  back?: boolean;
  /** Account and privacy stays reachable while suspended, so the person can still download or erase their data. */
  allowSuspended?: boolean;
  children: ReactNode;
};

/** The frame of every signed-in screen: top bar, content column and bottom navigation. */
export function AppShell({ back = false, allowSuspended = false, children }: Props) {
  const { user } = authed.useRouteContext();
  const router = useRouter();
  const { data: unread = 0 } = useQuery(unreadCountQuery(user.id));
  const { data: isAdmin = false } = useQuery(isAdminQuery(user.id));
  const { data: standing } = useQuery(standingQuery(user.id));
  const { data: unreadMessages = 0 } = useQuery(unreadMessagesQuery(user.id));
  useMessagesRealtime(user.id);

  if (standing?.suspended_at && !allowSuspended) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-10">
        <Logo />
        <h1 className="mt-8 text-3xl font-bold text-foreground">Sua conta está suspensa</h1>
        <p className="mt-3 text-base text-muted-foreground">
          Sua conta teve publicações removidas pela moderação e não pode mais usar o LoungeJobs.
        </p>
        {standing.suspended_reason ? (
          <p className="mt-4 rounded-2xl bg-surface p-4 text-sm text-foreground">
            <span className="font-semibold">Motivo: </span>
            {standing.suspended_reason}
          </p>
        ) : null}
        <Button variant="outline" className="mt-8 h-12 text-base" onClick={() => void supabase.auth.signOut()}>
          <LogOut aria-hidden="true" />
          Sair
        </Button>
        <Link to="/conta" className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md text-sm font-semibold text-primary underline underline-offset-4 outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          Baixar meus dados ou excluir a conta
        </Link>
      </main>
    );
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md">
      <a
        href="#conteudo"
        className="sr-only rounded-full bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
      >
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-sm">
        {back ? (
          <Button variant="ghost" className="-ml-2 min-h-11" onClick={() => router.history.back()}>
            <ArrowLeft aria-hidden="true" />
            Voltar
          </Button>
        ) : (
          <Link to="/feed" aria-label="LoungeJobs, vagas" className="inline-flex min-h-11 items-center rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            <Logo />
          </Link>
        )}
        <Link to="/mensagens" aria-label={`Mensagens${unreadMessages ? `, ${unreadMessages} não lidas` : ""}`} className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-primary outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          <MessageCircle className="size-5" aria-hidden="true" />
          {unreadMessages ? <span aria-hidden="true" className="absolute top-0 right-0 rounded-full bg-match px-1.5 text-xs font-bold text-match-foreground">{unreadMessages > 9 ? "9+" : unreadMessages}</span> : null}
        </Link>
      </header>

      <main id="conteudo" className="px-4 pt-5 pb-28">
        {children}
      </main>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-md gap-1 border-t border-border bg-card px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]"
      >
        <Link to="/feed" className={navClass}>
          <Briefcase className="size-5" aria-hidden="true" />
          Vagas
        </Link>
        <Link to="/vagas/nova" className={navClass}>
          <PlusCircle className="size-5" aria-hidden="true" />
          Publicar
        </Link>
        <Link to="/notificacoes" className={navClass}>
          <span className="relative">
            <Bell className="size-5" aria-hidden="true" />
            {unread > 0 ? (
              <span aria-hidden="true" className="absolute -top-1.5 -right-2.5 flex min-w-4.5 items-center justify-center rounded-full bg-match px-1 text-[0.6875rem] leading-4.5 font-bold text-match-foreground">
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
          </span>
          Avisos
          {unread > 0 ? <span className="sr-only">, {unread} não lidos</span> : null}
        </Link>
        <Link to="/perfil" className={navClass}>
          <User className="size-5" aria-hidden="true" />
          Perfil
        </Link>
        {isAdmin ? (
          <Link to="/moderacao" className={navClass}>
            <ShieldCheck className="size-5" aria-hidden="true" />
            Moderação
          </Link>
        ) : null}
      </nav>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-input bg-surface px-6 py-10 text-center">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {children ? <div className="mt-2 text-sm text-muted-foreground">{children}</div> : null}
    </div>
  );
}

export function ListSkeleton() {
  return (
    <div role="status" aria-label="Carregando" className="space-y-3">
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-36 animate-pulse rounded-3xl bg-surface motion-reduce:animate-none" />
      ))}
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { collectMyData, downloadJson } from "@/lib/account";
import { deleteMyAccount } from "@/lib/account.functions";
import { privateHead } from "@/lib/head";
import { requireProfile } from "@/lib/profile";
import { blockedPeopleQuery, setBlock } from "@/lib/social";

export const Route = createFileRoute("/_authenticated/conta")({
  head: () => privateHead("Conta e privacidade", "Baixe seus dados, veja quem você bloqueou ou exclua sua conta."),
  loader: async ({ context }) => {
    await requireProfile(context.queryClient, context.user.id);
  },
  component: AccountPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const CONFIRMATION = "EXCLUIR";

function AccountPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const blocked = useQuery(blockedPeopleQuery(user.id));
  const erase = useServerFn(deleteMyAccount);
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const download = useMutation({
    mutationFn: async () => downloadJson(await collectMyData(user.id, user.email), "meus-dados-loungejobs.json"),
    onSuccess: () => toast.success("Arquivo com seus dados gerado."),
    onError: () => toast.error("Não foi possível reunir seus dados. Tente de novo."),
  });
  const unblock = useMutation({
    mutationFn: (other: string) => setBlock(user.id, other, false),
    onSuccess: async () => {
      toast.success("Pessoa desbloqueada.");
      await Promise.all(["blocks", "jobs", "comments"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    },
    onError: () => toast.error("Não foi possível desbloquear. Tente de novo."),
  });
  const remove = useMutation({
    mutationFn: async () => {
      const result = await erase({ data: { confirmation: CONFIRMATION } });
      if (!result.ok) throw new Error(result.message);
    },
    onSuccess: async () => {
      await supabase.auth.signOut({ scope: "local" });
      window.location.assign("/");
    },
    onError: (error) => setDeleteError(error instanceof Error ? error.message : "Não foi possível excluir a conta. Tente de novo."),
  });

  function confirmDelete(event: FormEvent) {
    event.preventDefault();
    if (typed.trim().toUpperCase() !== CONFIRMATION) {
      setDeleteError(`Digite ${CONFIRMATION} para confirmar.`);
      return;
    }
    setDeleteError("");
    remove.mutate();
  }

  return (
    <AppShell back allowSuspended>
      <h1 className="text-3xl font-bold text-foreground">Conta e privacidade</h1>
      <p className="mt-2 text-sm break-all text-muted-foreground">{user.email}</p>

      <section aria-labelledby="dados-titulo" className="mt-8">
        <h2 id="dados-titulo" className="text-xl font-bold text-foreground">Baixar meus dados</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Gera um arquivo com seu perfil, currículo, vagas, comentários, candidaturas, mensagens, avisos e denúncias que você fez. Currículos em PDF podem ser baixados na própria candidatura.
        </p>
        <Button variant="outline" className="mt-3 h-12 w-full text-base" disabled={download.isPending} onClick={() => download.mutate()}>
          <Download aria-hidden="true" />
          {download.isPending ? "Reunindo seus dados..." : "Baixar meus dados"}
        </Button>
      </section>

      <section aria-labelledby="bloqueios-titulo" className="mt-8">
        <h2 id="bloqueios-titulo" className="text-xl font-bold text-foreground">Pessoas bloqueadas</h2>
        {blocked.isPending ? (
          <p role="status" className="mt-2 text-sm text-muted-foreground">Carregando...</p>
        ) : blocked.isError ? (
          <p className="mt-2 text-sm text-destructive">Não foi possível carregar a lista.</p>
        ) : blocked.data.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Você não bloqueou ninguém. Para bloquear, abra o perfil da pessoa.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {blocked.data.map((row) => (
              <li key={row.blocked_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-3 shadow-card">
                <ProfileAvatar name={row.person?.full_name ?? ""} avatarPath={row.person?.avatar_path ?? null} className="size-10" fallbackClassName="text-sm" />
                <span className="min-w-0">
                  <span className="block truncate text-base font-semibold text-foreground">{row.person?.full_name ?? "Pessoa"}</span>
                  <span className="block truncate text-sm text-muted-foreground">{row.person?.job_title}</span>
                </span>
                <Button variant="outline" className="min-h-11" disabled={unblock.isPending} onClick={() => unblock.mutate(row.blocked_id)}>
                  Desbloquear<span className="sr-only"> {row.person?.full_name}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="excluir-titulo" className="mt-8">
        <h2 id="excluir-titulo" className="text-xl font-bold text-foreground">Excluir minha conta</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Apaga para sempre seu perfil, foto, currículo, vagas, comentários, Matches, mensagens e avisos. Não dá para desfazer.
        </p>
        <Button variant="destructive" className="mt-3 h-12 w-full text-base" onClick={() => { setTyped(""); setDeleteError(""); setDeleting(true); }}>
          <Trash2 aria-hidden="true" />
          Excluir minha conta
        </Button>
      </section>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        <Link to="/privacidade" className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 outline-hidden focus-visible:ring-2 focus-visible:ring-ring">Política de privacidade</Link>
      </p>

      <Dialog open={deleting} onOpenChange={(open) => { if (!remove.isPending) setDeleting(open); }}>
        <DialogContent className="max-w-[calc(100vw-2rem)] rounded-3xl sm:max-w-md">
          <form onSubmit={confirmDelete} noValidate>
            <DialogHeader>
              <DialogTitle>Excluir a conta para sempre?</DialogTitle>
              <DialogDescription>
                Tudo o que é seu no LoungeJobs será apagado, inclusive as vagas que você publicou e as conversas com outras pessoas. Se quiser guardar uma cópia, baixe seus dados antes.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 space-y-2">
              <Label htmlFor="delete-confirmation">Digite {CONFIRMATION} para confirmar</Label>
              <Input id="delete-confirmation" className="h-12" autoComplete="off" autoCapitalize="characters" value={typed} onChange={(event) => { setTyped(event.target.value); setDeleteError(""); }} aria-invalid={deleteError ? true : undefined} aria-describedby={deleteError ? "delete-error" : undefined} />
              {deleteError ? <p id="delete-error" role="alert" className="text-sm text-destructive">{deleteError}</p> : null}
            </div>
            <DialogFooter className="mt-6 gap-2">
              <Button type="button" variant="outline" className="min-h-11" disabled={remove.isPending} onClick={() => setDeleting(false)}>Cancelar</Button>
              <Button type="submit" variant="destructive" className="min-h-11" disabled={remove.isPending}>{remove.isPending ? "Excluindo..." : "Excluir minha conta"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

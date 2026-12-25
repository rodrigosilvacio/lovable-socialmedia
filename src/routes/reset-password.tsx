import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Criar nova senha — LoungeJobs" },
      { name: "description", content: "Crie uma nova senha para sua conta do LoungeJobs." },
      { property: "og:title", content: "Criar nova senha — LoungeJobs" },
      { property: "og:description", content: "Crie uma nova senha para sua conta do LoungeJobs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const fromRecoveryLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setStatus("ready");
      else if (event === "INITIAL_SESSION" && !fromRecoveryLink) setStatus("invalid");
    });
    const timer = window.setTimeout(() => setStatus((s) => (s === "checking" ? "invalid" : s)), 5000);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    if (password.length < 8) {
      setFormError("A senha precisa ter pelo menos 8 caracteres.");
      toast.error("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setFormError("Não foi possível salvar a nova senha. Tente outra senha ou peça um novo link.");
      toast.error("Não foi possível salvar a nova senha. Tente outra senha ou peça um novo link.");
      return;
    }
    toast.success("Senha atualizada.");
    void navigate({ to: "/feed" });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-6 pt-8 pb-10">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold tracking-tight text-foreground">Criar nova senha</h1>
      {status === "invalid" ? (
        <>
          <p role="status" className="mt-3 text-base text-muted-foreground">
            Este link não é válido ou já expirou. Peça um novo para continuar.
          </p>
          <Button asChild className="mt-8 h-12 w-full text-base">
            <Link to="/auth" search={{ modo: "recuperar" }}>
              Pedir novo link
            </Link>
          </Button>
        </>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate aria-busy={busy}>
          <p id="reset-error" role="alert" className="text-sm text-destructive">{formError}</p>
          <div className="space-y-2">
            <Label htmlFor="new-password">Nova senha</Label>
            <Input
              id="new-password"
              aria-describedby={formError ? "reset-error" : undefined}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Pelo menos 8 caracteres"
              className="h-11"
            />
          </div>
          <Button type="submit" className="h-12 w-full text-base" disabled={busy || status !== "ready"}>
            {busy ? "Salvando..." : "Salvar nova senha"}
          </Button>
        </form>
      )}
    </main>
  );
}

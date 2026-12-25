import { createFileRoute, Link } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRedirectIfSignedIn } from "@/hooks/use-redirect-if-signed-in";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

type Mode = "entrar" | "criar" | "recuperar";

const title = "Entrar ou criar conta — LoungeJobs";
const description = "Entre no LoungeJobs ou crie sua conta gratuita em poucos passos.";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { modo?: Mode } => {
    const modo = search["modo"];
    return modo === "criar" || modo === "recuperar" ? { modo } : {};
  },
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (m.includes("already registered")) return "Este e-mail já tem conta. Tente entrar.";
  if (m.includes("password")) return "Escolha uma senha mais forte, com pelo menos 8 caracteres.";
  if (m.includes("rate limit")) return "Muitas tentativas. Aguarde um pouco e tente de novo.";
  return "Não deu certo agora. Tente de novo em instantes.";
}

function AuthPage() {
  const { modo = "entrar" } = Route.useSearch();
  useRedirectIfSignedIn();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [sentTo, setSentTo] = useState<{ email: string; kind: "confirm" | "reset" } | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const address = email.trim();
    setFormError("");
    if (!address) {
      setFormError("Informe seu e-mail.");
      toast.error("Informe seu e-mail.");
      return;
    }
    if (modo !== "recuperar" && password.length < 8) {
      setFormError("A senha precisa ter pelo menos 8 caracteres.");
      toast.error("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    setBusy(true);
    try {
      if (modo === "recuperar") {
        const { error } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSentTo({ email: address, kind: "reset" });
      } else if (modo === "criar") {
        const { data, error } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        // Until the person confirms the e-mail there is no session.
        if (!data.session) setSentTo({ email: address, kind: "confirm" });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: address, password });
        if (error) throw error;
      }
    } catch (error) {
      const message = friendlyError(error instanceof Error ? error.message : "");
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function handleProvider(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error) toast.error("Não foi possível entrar agora. Tente de novo.");
  }

  if (sentTo) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-6 pt-8 pb-10">
        <Logo />
        <div role="status" className="flex flex-1 flex-col items-center justify-center text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <MailCheck className="size-8" aria-hidden="true" />
          </span>
          <h1 className="mt-6 text-2xl font-bold tracking-tight text-foreground">Confira seu e-mail</h1>
          <p className="mt-3 text-base text-muted-foreground">
            {sentTo.kind === "confirm"
              ? "Enviamos um link de confirmação para "
              : "Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha para "}
            <span className="font-medium break-all text-foreground">{sentTo.email}</span>.
            {sentTo.kind === "confirm" ? " Toque nele para continuar seu cadastro." : ""}
          </p>
          <Button asChild variant="outline" className="mt-8 h-12 w-full text-base">
            <Link to="/auth" onClick={() => setSentTo(null)}>
              Voltar para entrar
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  const heading =
    modo === "criar" ? "Crie sua conta grátis" : modo === "recuperar" ? "Recuperar senha" : "Entrar";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-6 pt-8 pb-10">
      <Link to="/" aria-label="LoungeJobs, início" className="inline-flex min-h-11 items-center self-start rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <Logo />
      </Link>

      <h1 className="mt-10 text-3xl font-bold tracking-tight text-foreground">{heading}</h1>
      <p className="mt-2 text-base text-muted-foreground">
        {modo === "criar"
          ? "Depois é só montar seu perfil e aceitar as Regras da comunidade."
          : modo === "recuperar"
            ? "Informe seu e-mail e enviaremos um link para criar uma nova senha."
            : "Que bom ver você de novo."}
      </p>

      {modo !== "recuperar" ? (
        <>
          <div className="mt-8 space-y-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleProvider("google")}
              className="h-12 w-full gap-2.5 border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]"
            >
              <GoogleLogo />
              Continuar com Google
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleProvider("lovable")}
              className="h-12 w-full gap-2.5 px-3 text-sm font-medium"
            >
              <LovableMark className="size-[18px]" />
              Continuar com Lovable
            </Button>
          </div>
          <div className="my-6 flex items-center gap-3 text-sm text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            ou com e-mail
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : (
        <div className="mt-8" />
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate aria-busy={busy} aria-describedby={formError ? "auth-error" : undefined}>
        <p id="auth-error" role="alert" className="text-sm text-destructive">{formError}</p>
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
            className="h-11"
          />
        </div>
        {modo !== "recuperar" ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Senha</Label>
              {modo === "entrar" ? (
                <Link
                  to="/auth"
                  search={{ modo: "recuperar" }}
                  className="inline-flex min-h-11 items-center rounded-sm text-sm text-muted-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Esqueci a senha
                </Link>
              ) : null}
            </div>
            <Input
              id="password"
              type="password"
              autoComplete={modo === "criar" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={modo === "criar" ? "Pelo menos 8 caracteres" : ""}
              className="h-11"
            />
          </div>
        ) : null}
        <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
          {busy
            ? "Aguarde..."
            : modo === "criar"
              ? "Criar conta"
              : modo === "recuperar"
                ? "Enviar link"
                : "Entrar"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {modo === "criar" ? (
          <>
            Já tem conta?{" "}
            <Link to="/auth" className="inline-flex min-h-11 items-center rounded-sm font-medium text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              Entrar
            </Link>
          </>
        ) : modo === "recuperar" ? (
          <Link to="/auth" className="inline-flex min-h-11 items-center rounded-sm font-medium text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Voltar para entrar
          </Link>
        ) : (
          <>
            Ainda não tem conta?{" "}
            <Link
              to="/auth"
              search={{ modo: "criar" }}
              className="inline-flex min-h-11 items-center rounded-sm font-medium text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Criar conta grátis
            </Link>
          </>
        )}
      </p>
    </main>
  );
}

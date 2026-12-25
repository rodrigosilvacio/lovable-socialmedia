import { createFileRoute, Link } from "@tanstack/react-router";
import { Handshake, Megaphone, Users } from "lucide-react";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useRedirectIfSignedIn } from "@/hooks/use-redirect-if-signed-in";

const title = "LoungeJobs — rede social de trabalho, gratuita";
const description =
  "Divulgue e encontre oportunidades de trabalho direto no celular. Crie seu perfil no LoungeJobs, é grátis.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const highlights = [
  { icon: Megaphone, text: "Divulgue vagas para quem está por perto" },
  { icon: Handshake, text: "Mostre interesse em uma vaga com um toque" },
  { icon: Users, text: "Um perfil simples: foto, nome, cargo e cidade" },
];

function Index() {
  useRedirectIfSignedIn();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-6 pt-8 pb-10">
      <Logo />

      <div className="flex flex-1 flex-col justify-center py-10">
        <p className="text-sm font-medium text-muted-foreground">Rede social de trabalho · Gratuita</p>
        <h1 className="mt-3 text-4xl leading-tight font-bold tracking-tight text-foreground">
          Oportunidades de trabalho, de pessoa para pessoa.
        </h1>
        <ul className="mt-8 space-y-4">
          {highlights.map(({ icon: Icon, text }) => (
            <li key={text} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="text-base text-foreground">{text}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-3">
        <Button asChild className="h-12 w-full text-base">
          <Link to="/auth" search={{ modo: "criar" }}>
            Criar conta grátis
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-12 w-full text-base">
          <Link to="/auth">Já tenho conta</Link>
        </Button>
        <p className="pt-2 text-center text-sm text-muted-foreground">
          <Link to="/regras" className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Regras da comunidade
          </Link>
          {" · "}
          <Link to="/privacidade" className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Privacidade
          </Link>
        </p>
      </div>
    </main>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";

import { Logo } from "@/components/Logo";

const title = "Regras da comunidade — LoungeJobs";
const description = "As regras curtas que todo mundo aceita ao entrar no LoungeJobs.";

export const Route = createFileRoute("/regras")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RulesPage,
});

const rules = [
  {
    title: "Respeito sempre",
    text: "Trate as pessoas com educação. Ofensas, discriminação e assédio não têm espaço aqui.",
  },
  {
    title: "Só oportunidades reais",
    text: "Publique apenas vagas verdadeiras, com informações claras. Nada de golpes, cobranças para participar ou promessas enganosas.",
  },
  {
    title: "Perfil verdadeiro",
    text: "Use seu nome, seu cargo e sua cidade de verdade. Não se passe por outra pessoa ou empresa.",
  },
  {
    title: "Sem spam",
    text: "Não repita a mesma publicação nem use comentários e menções para propaganda.",
  },
  {
    title: "Match é interesse",
    text: "Dar Match em uma vaga só mostra que você tem interesse. Não é candidatura garantida nem contratação.",
  },
  {
    title: "Denúncias e moderação",
    text: "Vagas e comentários podem ser denunciados. Com 3 denúncias de pessoas diferentes, a vaga fica oculta até ser analisada. A primeira remoção gera um aviso; com 3 remoções, a conta é suspensa.",
  },
];

function RulesPage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-md bg-background px-6 pt-8 pb-12">
      <Link to="/" aria-label="LoungeJobs, início" className="inline-flex min-h-11 items-center self-start rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <Logo />
      </Link>
      <h1 className="mt-8 text-3xl font-bold tracking-tight text-foreground">Regras da comunidade</h1>
      <p className="mt-3 text-base text-muted-foreground">
        O LoungeJobs é gratuito e feito por quem participa. Ao criar sua conta, você concorda com estas
        regras.
      </p>
      <ol className="mt-8 space-y-6">
        {rules.map((rule, index) => (
          <li key={rule.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
              {index + 1}
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">{rule.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{rule.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-8 text-sm text-muted-foreground">
        Veja também a{" "}
        <Link to="/privacidade" className="rounded-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Política de privacidade
        </Link>
        .
      </p>
    </main>
  );
}

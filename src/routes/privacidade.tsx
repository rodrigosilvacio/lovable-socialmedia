import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Logo } from "@/components/Logo";

const title = "Política de privacidade — LoungeJobs";
const description = "Quais dados o LoungeJobs guarda, quem pode vê-los, como a IA é usada nas candidaturas e por quanto tempo tudo fica guardado.";

const CONTACT_EMAIL = "rodrigosilvapmp@hotmail.com";

export const Route = createFileRoute("/privacidade")({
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
  component: PrivacyPage,
});

const link = "rounded-sm font-medium text-primary underline underline-offset-4 outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

function Section({ id, heading, children }: { id: string; heading: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="text-xl font-bold text-foreground">{heading}</h2>
      <div className="mt-2 space-y-3 text-base leading-relaxed text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

function PrivacyPage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-md bg-background px-6 pt-8 pb-12">
      <Link to="/" aria-label="LoungeJobs, início" className="inline-flex min-h-11 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <Logo />
      </Link>
      <h1 className="mt-8 text-3xl font-bold tracking-tight text-foreground">Política de privacidade</h1>
      <p className="mt-3 text-base text-muted-foreground">
        O LoungeJobs é uma rede social de trabalho gratuita. Esta página explica, em linguagem direta, o que guardamos sobre você, quem pode ver e por quanto tempo. Atualizada em 25 de dezembro de 2026.
      </p>

      <Section id="dados" heading="O que guardamos">
        <ul>
          <li><strong>Conta:</strong> seu e-mail e a forma de entrar (senha, Google ou Lovable). Se você entra com Google ou Lovable, recebemos deles o seu e-mail.</li>
          <li><strong>Perfil:</strong> foto, nome, cargo e cidade.</li>
          <li><strong>Currículo do perfil:</strong> resumo, experiências e habilidades, se você preencher.</li>
          <li><strong>O que você publica:</strong> vagas (com o contato que você informar), comentários, pessoas que você segue, vagas salvas e bloqueios.</li>
          <li><strong>Candidaturas:</strong> seus Matches, o link do LinkedIn e o currículo em PDF que você anexar, e o status que quem publicou a vaga definir.</li>
          <li><strong>Mensagens</strong> trocadas com quem publicou a vaga, avisos do aplicativo e denúncias que você fizer.</li>
          <li><strong>Moderação:</strong> remoções, avisos e suspensões ligados à sua conta.</li>
        </ul>
      </Section>

      <Section id="quem-ve" heading="Quem pode ver">
        <ul>
          <li>Perfil, vagas e comentários: qualquer pessoa conectada ao LoungeJobs.</li>
          <li>Seus Matches, LinkedIn e currículo em PDF: só você e quem publicou aquela vaga.</li>
          <li>Currículo do perfil: só você, e quem publicou uma vaga em que você escolheu compartilhá-lo.</li>
          <li>Mensagens: só as duas pessoas da conversa. A administração não lê conversas.</li>
          <li>Denúncias: a pessoa denunciada não sabe quem denunciou. A moderação vê o item, os motivos e a quantidade.</li>
          <li>Pessoas bloqueadas: só você vê a sua lista, e a pessoa bloqueada não é avisada.</li>
        </ul>
        <p>Não vendemos seus dados nem exibimos anúncios.</p>
      </Section>

      <Section id="ia" heading="Uso de inteligência artificial">
        <p>Quem publica uma vaga pode pedir uma análise de compatibilidade da sua candidatura. Isso só acontece quando as duas condições abaixo são verdadeiras:</p>
        <ul>
          <li>você anexou um currículo em PDF àquela candidatura; e</li>
          <li>você marcou a autorização para a análise com IA.</li>
        </ul>
        <p>Se você enviou apenas o link do LinkedIn, não há análise: o link é só mostrado a quem publicou a vaga.</p>
        <p>
          Na análise, o currículo em PDF e o título e a descrição da vaga são enviados ao serviço de IA usado pelo LoungeJobs (Lovable AI, com um modelo da OpenAI), que devolve uma nota de 0 a 10, um resumo, pontos compatíveis, pontos a verificar e limitações. A IA é instruída a comparar apenas qualificações profissionais com o que a vaga pede e a não considerar nome, idade, gênero, raça, religião, deficiência, foto ou endereço.
        </p>
        <p>
          A nota é um apoio para quem publicou a vaga ler as candidaturas, pode conter erros e não é uma decisão de contratação: nenhuma candidatura é aprovada ou recusada automaticamente. O resultado fica visível só para quem publicou a vaga. Você pode retirar a autorização ou remover o currículo a qualquer momento, editando sua candidatura.
        </p>
      </Section>

      <Section id="prazos" heading="Por quanto tempo guardamos">
        <ul>
          <li><strong>Currículo em PDF, link do LinkedIn e análises de IA de uma candidatura:</strong> apagados 90 dias depois de a vaga ser encerrada ou removida. Se você desfizer o Match ou remover o currículo antes, o arquivo é apagado em até 1 dia.</li>
          <li><strong>Vagas:</strong> uma vaga aberta é encerrada automaticamente após 30 dias (quem publicou é avisado e pode reabrir). Ela continua visível como encerrada até ser apagada por quem publicou.</li>
          <li><strong>Perfil, currículo do perfil, comentários e mensagens:</strong> enquanto a conta existir, ou até você apagar.</li>
          <li><strong>Exclusão da conta:</strong> apaga na hora perfil, foto, currículos, vagas, comentários, Matches, mensagens, avisos e denúncias feitas. O histórico de decisões da moderação é mantido sem o seu nome.</li>
        </ul>
      </Section>

      <Section id="direitos" heading="Seus direitos">
        <p>Pela Lei Geral de Proteção de Dados (LGPD), você pode acessar, corrigir e apagar seus dados. No aplicativo, em Perfil › Conta, você pode:</p>
        <ul>
          <li>baixar um arquivo com todos os seus dados;</li>
          <li>excluir sua conta, sem precisar pedir a ninguém;</li>
          <li>ver e desfazer bloqueios.</li>
        </ul>
        <p>Perfil, currículo e candidaturas podem ser corrigidos por você a qualquer momento.</p>
        {CONTACT_EMAIL ? (
          <p>Para outros pedidos sobre seus dados, escreva para <a href={`mailto:${CONTACT_EMAIL}`} className={link}>{CONTACT_EMAIL}</a>.</p>
        ) : null}
      </Section>

      <Section id="navegador" heading="Cookies, navegador e estatísticas">
        <p>Para manter você conectado, guardamos no seu navegador a informação da sua sessão de login. Ela é apagada quando você sai.</p>
        <p>As fontes do aplicativo são carregadas do Google Fonts: ao abrir o LoungeJobs, seu navegador faz um pedido aos servidores do Google para buscá-las.</p>
        <p>
          Usamos as estatísticas de visitas da Lovable, a plataforma onde o LoungeJobs é hospedado. Elas não usam cookies, não guardam nada no seu aparelho, não guardam endereços IP e não identificam você. Lovable coleta estes dados para nós.{" "}
          <a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer" className={link}>
            A política de privacidade da Lovable<span className="sr-only"> (abre em nova aba)</span>
          </a>{" "}
          explica como ela os trata.
        </p>
        <p>O que é registrado: as páginas visitadas, de onde você veio, país, navegador, sistema operacional e tipo de aparelho, quanto tempo você fica, a velocidade das páginas, erros e cliques em botões e links. Os dados detalhados ficam guardados por 90 dias e os resumos diários por um ano.</p>
        <p>Registramos cliques e outras ações de todos os visitantes, a menos que seu navegador envie o sinal Global Privacy Control. Contamos estatísticas básicas de visita de todos os visitantes: páginas visitadas, tempo na página, velocidade e erros. Isso não usa cookies e não identifica você.</p>
        <p>Nosso serviço de hospedagem define um único cookie estritamente necessário. Ele garante que todas as páginas que você abre venham da mesma versão do site. Não contém informações sobre você e expira em até 7 dias.</p>
      </Section>

      <Section id="mudancas" heading="Mudanças nesta política">
        <p>Se esta política mudar de forma importante, avisaremos no aplicativo antes de a mudança valer.</p>
        <p>
          Veja também as <Link to="/regras" className={link}>Regras da comunidade</Link>.
        </p>
      </Section>
    </main>
  );
}

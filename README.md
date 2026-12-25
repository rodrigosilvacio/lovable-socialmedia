# LoungeJobs

Rede social gratuita de oportunidades de trabalho, em português do Brasil, pensada para celular.

**Aplicativo:** https://lounge-jobs-social-club.lovable.app  
**Índice do código:** [INDEX.md](INDEX.md)

## Recursos

- Cadastro, perfil com foto e aceite das Regras da comunidade.
- Feed de vagas, busca e filtros, seguir pessoas e salvar vagas.
- Comentários com menções, Match e notificações no aplicativo.
- Conversas privadas entre quem publica e quem deu Match.
- Currículo no perfil e currículo anexado **somente em PDF** (até 5 MB).
- Análise de candidatura com IA, apenas quando há PDF anexado; LinkedIn sozinho não é analisado.
- Status das candidaturas, moderação, bloqueios e reversão de avisos/suspensões.
- Exclusão de conta, exportação dos próprios dados e Política de privacidade.
- Instalação na tela inicial por manifesto, sem service worker.

## Tecnologias

TanStack Start, React, TypeScript, Tailwind CSS, TanStack Query e Lovable Cloud (contas, banco, armazenamento e lógica do servidor). A IA usa o Lovable AI Gateway.

## Desenvolvimento local

Requer [Bun](https://bun.sh/).

```sh
git clone https://github.com/rodrigosilvacio/lovable-socialmedia.git
cd lovable-socialmedia
bun install
bun run dev
```

O código depende de um ambiente Lovable Cloud configurado. Forneça as variáveis de ambiente adequadas ao seu ambiente antes de usar cadastro, arquivos ou IA. O arquivo `.env` não está incluído nesta cópia pública.

Variáveis públicas usadas pelo cliente: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` e `VITE_SUPABASE_PROJECT_ID`. O servidor usa as configurações de Cloud e os segredos fornecidos pelo ambiente; **nenhum segredo pode ter prefixo `VITE_`**. Não versione valores de segredos, sessões, dados de usuários ou exportações do banco.

```sh
bun run test --maxWorkers=2
bun run build
```

Os testes de integração ao vivo são opcionais e exigem contas e dados de teste temporários. A execução padrão não usa contas reais.

## Segurança e privacidade

O banco aplica regras de acesso por usuário. Currículos e conversas são privados. O armazenamento de fotos permite acesso direto apenas ao dono; fotos sociais recebem links temporários depois de uma verificação de perfil no servidor. A nota da IA é apoio à revisão, não uma decisão automática de contratação.

Vagas abertas expiram após 30 dias. Currículos anexados, links e análises de candidatura são eliminados 90 dias após o encerramento ou remoção da vaga, por manutenção diária. Consulte a [Política de privacidade](https://lounge-jobs-social-club.lovable.app/privacidade).

## Sobre esta cópia

Este repositório contém uma exportação do código atual, sem `.env`, histórico Git, arquivos internos da Lovable ou dados do banco. Ele não estabelece sincronização automática com o projeto na Lovable. Alterações no banco e agendamentos não são aplicados simplesmente ao enviar código ao GitHub; precisam ser configurados no ambiente de destino.

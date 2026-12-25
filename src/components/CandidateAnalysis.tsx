import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { ResumeDownload } from "@/components/ResumeDownload";
import { ResumeView } from "@/components/ResumeView";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { analysisQuery, analysisResultSchema } from "@/lib/candidate-analysis";
import { analyzeCandidate } from "@/lib/candidate-analysis.functions";
import { hasResumeContent, profileResumeQuery } from "@/lib/resume";

type Props = { jobId: string; candidateId: string; name: string; linkedinUrl: string | null; resumePath: string | null; resumeName: string | null; consent: boolean; sharesProfileResume: boolean };

export function CandidateAnalysis({ jobId, candidateId, name, linkedinUrl, resumePath, resumeName, consent, sharesProfileResume }: Props) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const queryClient = useQueryClient();
  const analysis = useQuery({ ...analysisQuery(jobId, candidateId), enabled: open });
  const sharedResume = useQuery({ ...profileResumeQuery(candidateId), enabled: open && sharesProfileResume });
  const analyze = useServerFn(analyzeCandidate);
  const mutation = useMutation({
    mutationFn: () => analyze({ data: { jobId, candidateId, retry: analysis.data?.status === "failed" } }),
    onSuccess: async (outcome) => {
      setMessage(outcome.status === "completed" ? "" : outcome.message);
      await queryClient.invalidateQueries({ queryKey: ["candidate-analysis", jobId] });
    },
    onError: () => setMessage("Não foi possível analisar. Tente de novo; nenhuma nota foi atribuída."),
  });
  const parsed = analysisResultSchema.safeParse(analysis.data?.result);
  const result = mutation.data?.status === "completed" ? mutation.data.result : parsed.success ? parsed.data : null;
  // The AI reads an attached PDF only: a LinkedIn link alone is never analysed.
  const available = consent && Boolean(resumePath);

  return (
    <>
      <Button variant="secondary" className="mt-2 min-h-11 w-full" onClick={() => setOpen(true)}>
        Analisar a candidatura<span className="sr-only"> de {name}</span>
      </Button>
      <Dialog open={open} onOpenChange={(value) => { if (!mutation.isPending) setOpen(value); }}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Analisar a candidatura</DialogTitle>
            <DialogDescription>{name} · Compatibilidade com os requisitos da vaga.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            {linkedinUrl ? (
              <Button asChild variant="outline" className="min-h-11">
                <a href={linkedinUrl} target="_blank" rel="noopener noreferrer">Ver LinkedIn<span className="sr-only"> (abre em nova aba)</span></a>
              </Button>
            ) : null}
            {resumePath ? <ResumeDownload path={resumePath} name={resumeName ?? "curriculo.pdf"} /> : null}
          </div>
          {sharesProfileResume && sharedResume.data && hasResumeContent(sharedResume.data) ? (
            <section aria-label="Currículo do perfil" className="rounded-2xl border border-border p-4">
              <h3 className="mb-2 text-base font-bold text-foreground">Currículo do perfil</h3>
              <ResumeView resume={sharedResume.data} />
            </section>
          ) : null}
          {!resumePath ? (
            <p role="note" className="rounded-2xl bg-surface p-4 text-sm text-foreground">
              A análise com IA só é feita quando a pessoa anexa o currículo em PDF. {linkedinUrl ? "Ela enviou apenas o link do LinkedIn, que você pode abrir acima." : "Ela ainda não anexou um currículo."}
            </p>
          ) : !consent ? (
            <p role="note" className="rounded-2xl bg-surface p-4 text-sm text-foreground">A pessoa ainda não autorizou a análise do currículo com IA.</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              A IA compara o currículo em PDF com a descrição da vaga. O score é orientativo e pode conter erros; revise as evidências antes de decidir. Não haverá nota se o arquivo não puder ser lido.
            </p>
          )}
          {result && available ? (
            <section aria-label="Resultado da análise" className="space-y-3 rounded-2xl bg-surface p-4">
              <p className="text-3xl font-bold text-primary">{result.score === null ? "Sem nota" : `${result.score.toLocaleString("pt-BR")} / 10`}</p>
              <p className="text-sm text-foreground">{result.summary}</p>
              {[{ title: "Compatibilidades", items: result.strengths }, { title: "Pontos a verificar", items: result.gaps }, { title: "Limitações", items: result.limitations }].map(({ title, items }) =>
                items.length ? (
                  <div key={title}>
                    <h3 className="font-semibold text-foreground">{title}</h3>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-foreground">{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
                  </div>
                ) : null,
              )}
              <p className="text-xs text-muted-foreground">Resultado da análise salva. Se a descrição ou o currículo mudaram, consulte ou atualize o score abaixo.</p>
            </section>
          ) : null}
          {available && (message || analysis.data?.error) ? <p role="status" className="text-sm text-destructive">{message || analysis.data?.error}</p> : null}
          {available ? (
            <Button className="min-h-11 w-full" disabled={mutation.isPending} onClick={() => { setMessage(""); mutation.mutate(); }}>
              {mutation.isPending ? "Analisando a candidatura..." : result ? "Consultar ou atualizar score" : analysis.data?.status === "failed" ? "Tentar analisar novamente" : "Gerar score com IA"}
            </Button>
          ) : null}
          {mutation.isPending ? <p role="status" className="text-sm text-muted-foreground">Lendo o currículo e comparando os requisitos. Aguarde a conclusão antes de iniciar outra análise.</p> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

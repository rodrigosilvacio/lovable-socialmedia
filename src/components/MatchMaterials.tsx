import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { linkedinSchema, matchStatusLabel, myMaterialsQuery, resumeFileError, saveMaterials } from "@/lib/candidacy";
import { hasResumeContent, profileResumeQuery } from "@/lib/resume";

const checkRow = "flex min-h-11 items-start gap-3 text-sm text-foreground";
const checkBox = "mt-1 size-5 shrink-0 accent-primary";
const textLink = "font-semibold text-primary underline underline-offset-2 rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

/** What the person who gave Match shares with the job's author, and the status the author gave back. */
export function MatchMaterials({ jobId, userId, defaultOpen = false }: { jobId: string; userId: string; defaultOpen?: boolean }) {
  const queryClient = useQueryClient();
  const { data, isPending, isError } = useQuery(myMaterialsQuery(jobId, userId));
  const { data: profileResume } = useQuery(profileResumeQuery(userId));
  const [open, setOpen] = useState(defaultOpen);
  const [linkedin, setLinkedin] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [removeResume, setRemoveResume] = useState(false);
  const [consent, setConsent] = useState(false);
  const [share, setShare] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const canShare = hasResumeContent(profileResume);
  const hasFile = Boolean(file) || Boolean(data?.resume_path && !removeResume);
  const hasAny = Boolean(data?.linkedin_url || data?.resume_path || data?.share_profile_resume);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const url = linkedinSchema.safeParse(linkedin);
    if (!url.success) { setError(url.error.issues[0]?.message ?? "Confira o LinkedIn"); return; }
    const fileError = file ? resumeFileError(file) : null;
    if (fileError) { setError(fileError); return; }
    setSaving(true);
    setError("");
    try {
      await saveMaterials(jobId, userId, url.data, file, data?.resume_path ?? null, data?.resume_name ?? null, removeResume, consent, share && canShare);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["materials", jobId] }), queryClient.invalidateQueries({ queryKey: ["jobs"] })]);
      setOpen(false);
      toast.success("Apresentação salva para quem publicou a vaga.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível salvar. Tente de novo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {data ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-foreground">
          Status da sua candidatura:
          <Badge variant={data.status === "selected" ? "match" : "secondary"}>{matchStatusLabel(data.status)}</Badge>
        </div>
      ) : null}
      <Button
        variant="outline"
        className="mt-3 min-h-11 w-full"
        disabled={isPending || isError}
        onClick={() => {
          setLinkedin(data?.linkedin_url ?? "");
          setFile(null);
          setRemoveResume(false);
          setConsent(data?.analysis_consent ?? false);
          setShare(data?.share_profile_resume ?? false);
          setError("");
          setOpen(true);
        }}
      >
        {hasAny ? "Editar LinkedIn ou currículo" : "Adicionar LinkedIn ou currículo"}
      </Button>
      {isError ? <p role="alert" className="mt-2 text-sm text-destructive">Não foi possível carregar sua apresentação.</p> : null}
      <Dialog open={open} onOpenChange={(value) => { if (!saving) setOpen(value); }}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-3xl sm:max-w-md">
          <form onSubmit={submit} noValidate className="space-y-4">
            <DialogHeader>
              <DialogTitle>Apresente seu perfil</DialogTitle>
              <DialogDescription>Tudo aqui é opcional. Só você e quem publicou esta vaga podem ver estes materiais.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="candidate-linkedin">LinkedIn (URL)</Label>
              <Input id="candidate-linkedin" type="url" placeholder="https://www.linkedin.com/in/seu-perfil" maxLength={500} value={linkedin} onChange={(event) => setLinkedin(event.target.value)} aria-describedby="candidate-linkedin-hint" />
              <p id="candidate-linkedin-hint" className="text-sm text-muted-foreground">O link fica visível para quem publicou a vaga, mas não é analisado pela IA.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="candidate-resume">Currículo — somente PDF, até 5 MB</Label>
              <Input id="candidate-resume" type="file" accept="application/pdf,.pdf" className="min-h-12" aria-describedby="candidate-resume-hint" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setRemoveResume(false); setError(""); }} />
              <p id="candidate-resume-hint" className="text-sm text-muted-foreground">
                Arquivos Word (.doc, .docx) e imagens não são aceitos: salve o currículo como PDF antes de enviar. A análise com IA só é feita quando há um PDF anexado.
              </p>
              {data?.resume_name && !removeResume && !file ? (
                <div>
                  <p className="text-sm break-words text-muted-foreground">Arquivo atual: {data.resume_name}</p>
                  <Button type="button" variant="ghost" className="min-h-11" onClick={() => setRemoveResume(true)}>Remover currículo</Button>
                </div>
              ) : null}
            </div>
            {hasFile ? (
              <label className={checkRow}>
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className={checkBox} />
                <span>Autorizo quem publicou a vaga a usar este currículo na análise de compatibilidade com IA do LoungeJobs. A nota é orientativa, não uma decisão de contratação.</span>
              </label>
            ) : null}
            <label className={checkRow}>
              <input type="checkbox" checked={share && canShare} disabled={!canShare} onChange={(event) => setShare(event.target.checked)} className={checkBox} />
              <span>
                Compartilhar o currículo do meu perfil com quem publicou esta vaga.{" "}
                {canShare ? null : <Link to="/curriculo" className={textLink}>Preencha seu currículo no perfil</Link>}
              </span>
            </label>
            <p className="text-sm text-muted-foreground">
              Currículo, link e análises desta candidatura são apagados 90 dias depois de a vaga ser encerrada, ou antes, se você desfizer o Match.{" "}
              <Link to="/privacidade" target="_blank" rel="noopener noreferrer" className={textLink}>Política de privacidade<span className="sr-only"> (abre em nova aba)</span></Link>
            </p>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" className="min-h-11" disabled={saving} onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" className="min-h-11" disabled={saving}>{saving ? "Salvando..." : "Salvar apresentação"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

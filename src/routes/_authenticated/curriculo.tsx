import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { privateHead } from "@/lib/head";
import { requireProfile } from "@/lib/profile";
import { parseSkills, profileResumeQuery, resumeSchema, saveResume, type Experience } from "@/lib/resume";

export const Route = createFileRoute("/_authenticated/curriculo")({
  head: () => privateHead("Meu currículo", "Resumo, experiências e habilidades do seu perfil no LoungeJobs."),
  loader: async ({ context }) => {
    await requireProfile(context.queryClient, context.user.id);
    await context.queryClient.ensureQueryData(profileResumeQuery(context.user.id));
  },
  component: ResumePage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const emptyExperience: Experience = { role: "", company: "", period: "", description: "" };

function ResumePage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: saved } = useSuspenseQuery(profileResumeQuery(user.id));
  const [summary, setSummary] = useState(saved?.summary ?? "");
  const [experiences, setExperiences] = useState<Experience[]>(saved?.experiences ?? []);
  const [skills, setSkills] = useState(saved?.skills.join(", ") ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (index: number, key: keyof Experience, value: string) =>
    setExperiences((current) => current.map((item, position) => (position === index ? { ...item, [key]: value } : item)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = resumeSchema.safeParse({ summary, experiences, skills: parseSkills(skills) });
    if (!result.success) {
      const issue = result.error.issues[0];
      const place = issue?.path[0] === "experiences" && typeof issue.path[1] === "number" ? `Experiência ${issue.path[1] + 1}: ` : "";
      setError(`${place}${issue?.message ?? "Confira os campos"}`);
      return;
    }
    setError("");
    setSaving(true);
    try {
      await saveResume(result.data);
      await queryClient.invalidateQueries({ queryKey: ["profile-resume", user.id] });
      toast.success("Currículo salvo.");
    } catch {
      setError("Não foi possível salvar o currículo. Tente de novo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell back>
      <h1 className="text-3xl font-bold text-foreground">Meu currículo</h1>
      <p className="mt-2 text-base text-muted-foreground">
        Preencha uma vez e reaproveite nos seus Matches. Só você vê este currículo; quem publicou uma vaga só o vê se você escolher compartilhar naquela candidatura.
      </p>
      <form onSubmit={submit} noValidate aria-busy={saving} className="mt-6 space-y-6">
        <div className="space-y-2">
          <Label htmlFor="resume-summary">Resumo profissional</Label>
          <Textarea id="resume-summary" rows={5} maxLength={1500} placeholder="Quem você é profissionalmente, em poucas linhas." value={summary} onChange={(event) => setSummary(event.target.value)} />
        </div>

        <section aria-labelledby="experiencias-titulo" className="space-y-3">
          <h2 id="experiencias-titulo" className="text-xl font-bold text-foreground">Experiências</h2>
          {experiences.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma experiência adicionada.</p> : null}
          {experiences.map((item, index) => (
            <fieldset key={index} className="space-y-3 rounded-3xl bg-surface p-4">
              <legend className="sr-only">Experiência {index + 1}</legend>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <p aria-hidden="true" className="text-base font-semibold text-foreground">Experiência {index + 1}</p>
                <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`Remover experiência ${index + 1}`} onClick={() => setExperiences((current) => current.filter((_, position) => position !== index))}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`exp-role-${index}`}>Cargo</Label>
                <Input id={`exp-role-${index}`} className="h-12" maxLength={80} value={item.role} onChange={(event) => update(index, "role", event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`exp-company-${index}`}>Empresa</Label>
                <Input id={`exp-company-${index}`} className="h-12" maxLength={80} value={item.company} onChange={(event) => update(index, "company", event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`exp-period-${index}`}>Período (opcional)</Label>
                <Input id={`exp-period-${index}`} className="h-12" maxLength={40} placeholder="Ex.: 2021 a 2024" value={item.period} onChange={(event) => update(index, "period", event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`exp-description-${index}`}>O que você fazia (opcional)</Label>
                <Textarea id={`exp-description-${index}`} rows={3} maxLength={600} value={item.description} onChange={(event) => update(index, "description", event.target.value)} />
              </div>
            </fieldset>
          ))}
          {experiences.length < 10 ? (
            <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setExperiences((current) => [...current, emptyExperience])}>
              <Plus aria-hidden="true" />
              Adicionar experiência
            </Button>
          ) : null}
        </section>

        <div className="space-y-2">
          <Label htmlFor="resume-skills">Habilidades</Label>
          <Textarea id="resume-skills" rows={3} placeholder="Ex.: Excel, Atendimento ao cliente, Inglês" value={skills} onChange={(event) => setSkills(event.target.value)} aria-describedby="resume-skills-hint" />
          <p id="resume-skills-hint" className="text-sm text-muted-foreground">Separe por vírgula. Até 30 habilidades.</p>
        </div>

        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" className="h-12 w-full text-base" disabled={saving}>{saving ? "Salvando..." : "Salvar currículo"}</Button>
      </form>
    </AppShell>
  );
}

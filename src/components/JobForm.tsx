import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CONTRACT_TYPES, jobSchema, SENIORITIES, WORK_MODELS, type JobValues } from "@/lib/jobs";

const NONE = "none";
type Errors = Partial<Record<keyof JobValues, string>>;
type Props = { initial?: JobValues; submitLabel: string; onSubmit: (values: JobValues) => Promise<void> };

export function JobForm({ initial, submitLabel, onSubmit }: Props) {
  const [values, setValues] = useState<JobValues>(
    initial ?? { title: "", company: "", location: "", workModel: "presencial", contractType: "", seniority: "", salaryMin: "", salaryMax: "", description: "", contact: "" },
  );
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const set = <K extends keyof JobValues>(key: K, value: JobValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = jobSchema.safeParse(values);
    if (!result.success) {
      const next: Errors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof Errors | undefined;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      const first = Object.keys(next)[0];
      if (first) formRef.current?.querySelector<HTMLElement>(`[id="job-${first}"]`)?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await onSubmit(result.data);
    } finally {
      setSaving(false);
    }
  }

  const describe = (key: keyof Errors) =>
    errors[key] ? ({ "aria-invalid": true, "aria-describedby": `job-${key}-error` } as const) : {};
  const error = (key: keyof Errors) =>
    errors[key] ? (
      <p id={`job-${key}-error`} className="text-sm text-destructive">
        {errors[key]}
      </p>
    ) : null;

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate aria-busy={saving} className="space-y-5">
      <p className="sr-only" role="status">
        {Object.keys(errors).length ? "Confira os campos indicados antes de continuar." : saving ? "Salvando vaga." : ""}
      </p>
      <div className="space-y-2">
        <Label htmlFor="job-title">Título da vaga</Label>
        <Input id="job-title" className="h-12" maxLength={120} placeholder="Ex.: Analista de marketing" value={values.title} onChange={(e) => set("title", e.target.value)} {...describe("title")} />
        {error("title")}
      </div>
      <div className="space-y-2">
        <Label htmlFor="job-company">Empresa</Label>
        <Input id="job-company" className="h-12" maxLength={120} autoComplete="organization" placeholder="Quem está contratando" value={values.company} onChange={(e) => set("company", e.target.value)} {...describe("company")} />
        {error("company")}
      </div>
      <div className="space-y-2">
        <Label htmlFor="job-location">Local</Label>
        <Input id="job-location" className="h-12" maxLength={120} placeholder="Ex.: São Paulo, SP" value={values.location} onChange={(e) => set("location", e.target.value)} {...describe("location")} />
        {error("location")}
      </div>
      <div className="space-y-2">
        <Label htmlFor="job-workModel">Modelo de trabalho</Label>
        <Select value={values.workModel} onValueChange={(value) => set("workModel", value as JobValues["workModel"])}>
          <SelectTrigger id="job-workModel" className="h-12 w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {WORK_MODELS.map((item) => <SelectItem key={item.value} value={item.value} className="min-h-11">{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="job-contractType">Contrato (opcional)</Label>
          <Select value={values.contractType || NONE} onValueChange={(value) => set("contractType", (value === NONE ? "" : value) as JobValues["contractType"])}>
            <SelectTrigger id="job-contractType" className="h-12 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE} className="min-h-11">Não informar</SelectItem>
              {CONTRACT_TYPES.map((item) => <SelectItem key={item.value} value={item.value} className="min-h-11">{item.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="job-seniority">Senioridade (opcional)</Label>
          <Select value={values.seniority || NONE} onValueChange={(value) => set("seniority", (value === NONE ? "" : value) as JobValues["seniority"])}>
            <SelectTrigger id="job-seniority" className="h-12 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE} className="min-h-11">Não informar</SelectItem>
              {SENIORITIES.map((item) => <SelectItem key={item.value} value={item.value} className="min-h-11">{item.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">Faixa salarial por mês, em reais (opcional)</legend>
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0 space-y-1">
            <Label htmlFor="job-salaryMin" className="text-sm font-normal text-muted-foreground">De</Label>
            <Input id="job-salaryMin" className="h-12" inputMode="numeric" maxLength={9} placeholder="Ex.: 3000" value={values.salaryMin} onChange={(e) => set("salaryMin", e.target.value)} {...describe("salaryMin")} />
          </div>
          <div className="min-w-0 space-y-1">
            <Label htmlFor="job-salaryMax" className="text-sm font-normal text-muted-foreground">Até</Label>
            <Input id="job-salaryMax" className="h-12" inputMode="numeric" maxLength={9} placeholder="Ex.: 5000" value={values.salaryMax} onChange={(e) => set("salaryMax", e.target.value)} {...describe("salaryMax")} />
          </div>
        </div>
        {error("salaryMin")}
        {error("salaryMax")}
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="job-description">Descrição</Label>
        <Textarea id="job-description" rows={7} maxLength={4000} placeholder="Atividades, requisitos, como se candidatar..." value={values.description} onChange={(e) => set("description", e.target.value)} {...describe("description")} />
        {error("description")}
      </div>
      <div className="space-y-2">
        <Label htmlFor="job-contact">Telefone ou e-mail de contato (opcional)</Label>
        <Input id="job-contact" className="h-12" maxLength={254} placeholder="Ex.: (11) 99999-9999 ou rh@empresa.com" value={values.contact} onChange={(e) => set("contact", e.target.value)} aria-describedby={errors.contact ? "job-contact-hint job-contact-error" : "job-contact-hint"} aria-invalid={Boolean(errors.contact)} />
        <p id="job-contact-hint" className="text-sm text-muted-foreground">Será exibido na vaga para as pessoas entrarem em contato. Informe um contato que você tem autorização para divulgar.</p>
        {error("contact")}
      </div>
      <Button type="submit" className="h-12 w-full text-base" disabled={saving}>
        {saving ? "Salvando..." : submitLabel}
      </Button>
    </form>
  );
}

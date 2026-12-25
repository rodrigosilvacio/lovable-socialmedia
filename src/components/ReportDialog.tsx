import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { REPORT_REASONS, sendReport, type ReportReason, type ReportTarget } from "@/lib/social";

type Props = {
  target: ReportTarget;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ReportDialog({ target, open, onOpenChange }: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [missing, setMissing] = useState(false);
  const [sending, setSending] = useState(false);
  const what = target.kind === "job" ? "vaga" : "comentário";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!reason) {
      setMissing(true);
      return;
    }
    setSending(true);
    try {
      const result = await sendReport(target, reason, details);
      toast.success(
        result === "duplicate"
          ? "Você já denunciou este item. Ele está na fila da moderação."
          : "Denúncia enviada. Ela é anônima e será analisada.",
      );
      onOpenChange(false);
      setReason(null);
      setDetails("");
    } catch {
      toast.error("Não foi possível enviar a denúncia. Tente de novo.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100vw-2rem)] rounded-3xl sm:max-w-md">
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>Denunciar {what}</DialogTitle>
            <DialogDescription>
              A denúncia é anônima: quem publicou não fica sabendo quem denunciou.
            </DialogDescription>
          </DialogHeader>
          <fieldset className="mt-4">
            <legend className="text-sm font-semibold text-foreground">Qual é o motivo?</legend>
            <RadioGroup
              className="mt-2 gap-0"
              value={reason ?? ""}
              onValueChange={(value) => {
                setReason(value as ReportReason);
                setMissing(false);
              }}
              aria-describedby={missing ? "report-reason-error" : undefined}
            >
              {REPORT_REASONS.map((item) => (
                <div key={item.value} className="flex min-h-11 items-center gap-3">
                  <RadioGroupItem id={`reason-${item.value}`} value={item.value} className="size-5" />
                  <Label htmlFor={`reason-${item.value}`} className="flex min-h-11 flex-1 items-center text-base font-normal">
                    {item.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
            {missing ? (
              <p id="report-reason-error" role="alert" className="mt-1 text-sm text-destructive">
                Escolha um motivo para continuar.
              </p>
            ) : null}
          </fieldset>
          <div className="mt-4 space-y-2">
            <Label htmlFor="report-details">Detalhes (opcional)</Label>
            <Textarea
              id="report-details"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Conte o que aconteceu"
            />
          </div>
          <DialogFooter className="mt-6 gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" className="min-h-11" disabled={sending}>
              {sending ? "Enviando..." : "Enviar denúncia"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

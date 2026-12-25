import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Handshake } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { setMatch } from "@/lib/jobs";

type Props = { jobId: string; userId: string; matched: boolean; closed: boolean; onMatchChange?: (matched: boolean) => void };

/** One tap to show interest. Only the person who posted the job sees who tapped. */
export function MatchButton({ jobId, userId, matched, closed, onMatchChange }: Props) {
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: () => setMatch(jobId, userId, !matched),
    onSuccess: () => {
      toast.success(matched ? "Match desfeito." : "Match enviado! Quem publicou a vaga vai ver seu interesse.");
      onMatchChange?.(!matched);
      void queryClient.invalidateQueries({ queryKey: ["materials", jobId, userId] });
      return queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: () => toast.error("Não foi possível registrar o Match. Tente de novo."),
  });

  if (closed && !matched) {
    return <span className="inline-flex min-h-11 items-center text-sm text-muted-foreground">Vaga encerrada</span>;
  }
  return (
    <Button
      variant={matched ? "outline" : "match"}
      className="min-h-11 px-5 text-base"
      aria-pressed={matched}
      disabled={toggle.isPending}
      onClick={() => toggle.mutate()}
    >
      {matched ? <Check aria-hidden="true" /> : <Handshake aria-hidden="true" />}
      {matched ? "Match enviado" : "Dar Match"}
    </Button>
  );
}

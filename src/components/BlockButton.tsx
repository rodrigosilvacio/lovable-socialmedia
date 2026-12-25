import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ban } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { setBlock } from "@/lib/social";

export function BlockButton({ me, other, name, blocked }: { me: string; other: string; name: string; blocked: boolean }) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const toggle = useMutation({
    mutationFn: () => setBlock(me, other, !blocked),
    onSuccess: async () => {
      toast.success(blocked ? `Você desbloqueou ${name}.` : `Você bloqueou ${name}.`);
      await Promise.all(["blocks", "follows", "jobs", "comments"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    },
    onError: () => toast.error("Não foi possível atualizar o bloqueio. Tente de novo."),
  });

  return (
    <>
      <Button variant="ghost" className="min-h-11 w-full text-muted-foreground" disabled={toggle.isPending} onClick={() => (blocked ? toggle.mutate() : setConfirming(true))}>
        <Ban aria-hidden="true" />
        {blocked ? "Desbloquear" : "Bloquear"}
        <span className="sr-only"> {name}</span>
      </Button>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-3xl sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Bloquear {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Vocês deixam de ver as vagas e os comentários um do outro, deixam de se seguir e não podem dar Match, comentar ou trocar mensagens entre si. A pessoa não é avisada. Você pode desbloquear quando quiser.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Cancelar</AlertDialogCancel>
            <AlertDialogAction className="min-h-11" onClick={() => toggle.mutate()}>Bloquear</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

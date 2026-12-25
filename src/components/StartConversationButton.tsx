import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { startConversation } from "@/lib/messages";

export function StartConversationButton({ jobId, candidateId, name }: { jobId: string; candidateId: string; name: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const start = useMutation({
    mutationFn: () => startConversation(jobId, candidateId),
    onSuccess: async (conversationId) => {
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      void navigate({ to: "/mensagens/$conversationId", params: { conversationId } });
    },
    onError: () => toast.error("Não foi possível abrir a conversa. Confira se a vaga está disponível e tente de novo."),
  });
  return <Button variant="outline" className="mt-3 min-h-11 w-full" aria-label={`Conversar com ${name}`} disabled={start.isPending} onClick={() => start.mutate()}><MessageCircle aria-hidden="true" />{start.isPending ? "Abrindo..." : "Conversar"}</Button>;
}
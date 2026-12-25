import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { isFollowingQuery, setFollow } from "@/lib/social";

export function FollowButton({ me, other, name }: { me: string; other: string; name: string }) {
  const queryClient = useQueryClient();
  const { data: following, isPending } = useQuery(isFollowingQuery(me, other));
  const toggle = useMutation({
    mutationFn: () => setFollow(me, other, !following),
    onSuccess: async () => {
      toast.success(following ? `Você deixou de seguir ${name}.` : `Você está seguindo ${name}.`);
      await queryClient.invalidateQueries({ queryKey: ["follows"] });
      await queryClient.invalidateQueries({ queryKey: ["jobs", "feed"] });
    },
    onError: () => toast.error("Não foi possível atualizar. Tente de novo."),
  });

  return (
    <Button
      variant={following ? "outline" : "default"}
      className="h-12 w-full text-base"
      aria-pressed={following === true}
      disabled={isPending || toggle.isPending}
      onClick={() => toggle.mutate()}
    >
      {following ? <UserCheck aria-hidden="true" /> : <UserPlus aria-hidden="true" />}
      {following ? "Seguindo" : "Seguir"}
    </Button>
  );
}

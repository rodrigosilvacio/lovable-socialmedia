import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { Logo } from "@/components/Logo";
import { ProfileForm } from "@/components/ProfileForm";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { myProfileQuery, RULES_VERSION, uploadAvatar, type ProfileValues } from "@/lib/profile";

export const Route = createFileRoute("/_authenticated/boas-vindas")({
  head: () => ({
    meta: [
      { title: "Monte seu perfil — LoungeJobs" },
      { name: "description", content: "Conclua seu cadastro no LoungeJobs." },
      { property: "og:title", content: "Monte seu perfil — LoungeJobs" },
      { property: "og:description", content: "Conclua seu cadastro no LoungeJobs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    const profile = await context.queryClient.ensureQueryData(myProfileQuery(context.user.id));
    if (profile) throw redirect({ to: "/feed" });
  },
  component: WelcomePage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function WelcomePage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function createProfile(values: ProfileValues, photo: File | null) {
    try {
      const avatarPath = photo ? await uploadAvatar(user.id, photo) : null;
      const { data, error } = await supabase
        .from("profiles")
        .insert({
          id: user.id,
          full_name: values.fullName,
          job_title: values.jobTitle,
          city: values.city,
          avatar_path: avatarPath,
          rules_version: RULES_VERSION,
        })
        .select("id, full_name, job_title, city, avatar_path")
        .single();
      if (error) throw error;
      queryClient.setQueryData(myProfileQuery(user.id).queryKey, data);
      toast.success("Cadastro concluído. Boas-vindas!");
      void navigate({ to: "/feed" });
    } catch {
      toast.error("Não foi possível salvar seu perfil. Tente de novo.");
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md bg-background px-6 pt-8 pb-10">
      <div className="flex items-center justify-between">
        <Logo />
        <Button variant="ghost" size="sm" className="min-h-11 min-w-11" onClick={() => void supabase.auth.signOut()}>
          Sair
        </Button>
      </div>
      <h1 className="mt-8 text-3xl font-bold tracking-tight text-foreground">Monte seu perfil</h1>
      <p className="mt-2 mb-8 text-base text-muted-foreground">
        É assim que as pessoas vão ver você no LoungeJobs.
      </p>
      <ProfileForm requireRules submitLabel="Concluir cadastro" onSubmit={createProfile} />
    </main>
  );
}

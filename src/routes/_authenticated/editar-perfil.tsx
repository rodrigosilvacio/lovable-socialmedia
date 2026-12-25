import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { ProfileForm } from "@/components/ProfileForm";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { myProfileQuery, removeAvatar, uploadAvatar, type ProfileValues } from "@/lib/profile";

export const Route = createFileRoute("/_authenticated/editar-perfil")({
  head: () => ({
    meta: [
      { title: "Editar perfil — LoungeJobs" },
      { name: "description", content: "Atualize sua foto, nome, cargo e cidade no LoungeJobs." },
      { property: "og:title", content: "Editar perfil — LoungeJobs" },
      { property: "og:description", content: "Atualize sua foto, nome, cargo e cidade no LoungeJobs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    const profile = await context.queryClient.ensureQueryData(myProfileQuery(context.user.id));
    if (!profile) throw redirect({ to: "/boas-vindas" });
  },
  component: EditProfilePage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function EditProfilePage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(myProfileQuery(user.id));
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  if (!profile) return null;
  const previousAvatar = profile.avatar_path;

  async function saveProfile(values: ProfileValues, photo: File | null) {
    try {
      const avatarPath = photo ? await uploadAvatar(user.id, photo) : previousAvatar;
      const { data, error } = await supabase
        .from("profiles")
        .update({
          full_name: values.fullName,
          job_title: values.jobTitle,
          city: values.city,
          avatar_path: avatarPath,
        })
        .eq("id", user.id)
        .select("id, full_name, job_title, city, avatar_path")
        .single();
      if (error) throw error;
      if (photo && previousAvatar) void removeAvatar(previousAvatar);
      queryClient.setQueryData(myProfileQuery(user.id).queryKey, data);
      toast.success("Perfil atualizado.");
      void navigate({ to: "/perfil" });
    } catch {
      toast.error("Não foi possível salvar. Tente de novo.");
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md bg-background px-6 pt-6 pb-10">
      <Button asChild variant="ghost" size="sm" className="-ml-3 min-h-11 min-w-11">
        <Link to="/perfil">
          <ArrowLeft aria-hidden="true" />
          Voltar
        </Link>
      </Button>
      <h1 className="mt-4 mb-8 text-3xl font-bold tracking-tight text-foreground">Editar perfil</h1>
      <ProfileForm
        initial={{ fullName: profile.full_name, jobTitle: profile.job_title, city: profile.city }}
        avatarPath={profile.avatar_path}
        submitLabel="Salvar"
        onSubmit={saveProfile}
      />
    </main>
  );
}

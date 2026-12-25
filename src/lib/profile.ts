import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import { getAvatarUrl } from "@/lib/avatar.functions";

/** Bump when the text of the community rules changes. */
export const RULES_VERSION = 1;

const field = (label: string) =>
  z
    .string()
    .trim()
    .min(2, `${label} precisa ter pelo menos 2 letras`)
    .max(80, `${label} pode ter no máximo 80 letras`);

export const profileSchema = z.object({
  fullName: field("Nome"),
  jobTitle: field("Cargo"),
  city: field("Cidade"),
});

/** Finishing the sign-up also requires accepting the community rules. */
export const signupProfileSchema = profileSchema.extend({
  acceptedRules: z.literal(true, { error: "Aceite as Regras da comunidade para continuar" }),
});

export type ProfileValues = z.infer<typeof profileSchema>;

export const myProfileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, job_title, city, avatar_path")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

/** Signed-in screens need a finished profile; without one the person goes to the welcome step. */
export async function requireProfile(queryClient: QueryClient, userId: string) {
  const profile = await queryClient.ensureQueryData(myProfileQuery(userId));
  if (!profile) throw redirect({ to: "/boas-vindas" });
  return profile;
}

export const isAdminQuery = (userId: string) =>
  queryOptions({
    queryKey: ["is-admin", userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
      if (error) throw error;
      return data === true;
    },
  });

export const avatarUrlQuery = (path: string | null) =>
  queryOptions({
    queryKey: ["avatar-url", path],
    enabled: path !== null,
    staleTime: 4 * 60 * 1000,
    queryFn: async () => {
      if (path === null) return null;
      return getAvatarUrl({ data: { path } });
    },
  });

/** Crops the photo to a square and shrinks it, so phone photos upload fast. */
async function toSquareJpeg(file: File, size = 512): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível preparar a foto");
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Não foi possível preparar a foto"))),
      "image/jpeg",
      0.85,
    );
  });
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const blob = await toSquareJpeg(file);
  const path = `${userId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return path;
}

export async function removeAvatar(path: string): Promise<void> {
  await supabase.storage.from("avatars").remove([path]);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

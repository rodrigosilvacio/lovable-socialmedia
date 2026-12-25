import { useQuery } from "@tanstack/react-query";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { avatarUrlQuery, initials } from "@/lib/profile";
import { cn } from "@/lib/utils";

type Props = {
  name: string;
  avatarPath: string | null;
  /** A local preview that replaces the saved photo, such as one just picked. */
  previewUrl?: string | null;
  className?: string;
  fallbackClassName?: string;
};

export function ProfileAvatar({ name, avatarPath, previewUrl, className, fallbackClassName }: Props) {
  const { data: savedUrl } = useQuery(avatarUrlQuery(avatarPath));
  const src = previewUrl ?? savedUrl ?? null;
  return (
    <Avatar className={cn("size-24", className)}>
      {src ? <AvatarImage src={src} alt={name ? `Foto de ${name}` : "Foto de perfil"} className="object-cover" /> : null}
      <AvatarFallback className={cn("bg-secondary font-display text-2xl font-semibold text-secondary-foreground", fallbackClassName)}>{initials(name) || "?"}</AvatarFallback>
    </Avatar>
  );
}

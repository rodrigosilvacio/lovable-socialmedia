import { Link } from "@tanstack/react-router";
import { Camera } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { ProfileAvatar } from "@/components/ProfileAvatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { profileSchema, signupProfileSchema, type ProfileValues } from "@/lib/profile";

type Errors = Partial<Record<keyof ProfileValues | "acceptedRules" | "photo", string>>;

type Props = {
  initial?: ProfileValues;
  avatarPath?: string | null;
  /** True on sign-up: the person must accept the community rules. */
  requireRules?: boolean;
  submitLabel: string;
  onSubmit: (values: ProfileValues, photo: File | null) => Promise<void>;
};

const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

export function ProfileForm({ initial, avatarPath = null, requireRules = false, submitLabel, onSubmit }: Props) {
  const [fullName, setFullName] = useState(initial?.fullName ?? "");
  const [jobTitle, setJobTitle] = useState(initial?.jobTitle ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [acceptedRules, setAcceptedRules] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!photo) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrors((e) => ({ ...e, photo: "Escolha um arquivo de imagem" }));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setErrors((e) => ({ ...e, photo: "A foto pode ter no máximo 15 MB" }));
      return;
    }
    setErrors(({ photo: _photo, ...rest }) => rest);
    setPhoto(file);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const input = { fullName, jobTitle, city, acceptedRules };
    const result = requireRules ? signupProfileSchema.safeParse(input) : profileSchema.safeParse(input);
    if (!result.success) {
      const next: Errors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof Errors | undefined;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      const firstInvalid = Object.keys(next)[0];
      if (firstInvalid) formRef.current?.querySelector<HTMLElement>(`[id="${firstInvalid}"]`)?.focus();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const { fullName: name, jobTitle: job, city: place } = result.data;
      await onSubmit({ fullName: name, jobTitle: job, city: place }, photo);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-6" noValidate aria-busy={saving}>
      <p className="sr-only" role="status">
        {Object.keys(errors).length ? "Confira os campos indicados antes de continuar." : saving ? "Salvando perfil." : ""}
      </p>
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="relative rounded-full outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          aria-label={photo || avatarPath ? "Trocar foto" : "Adicionar foto"}
          aria-describedby="photo-help photo-error"
        >
          <ProfileAvatar name={fullName} avatarPath={avatarPath} previewUrl={previewUrl} className="size-28" />
          <span className="absolute right-0 bottom-0 flex size-9 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground">
            <Camera className="size-4" aria-hidden="true" />
          </span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-label="Foto de perfil"
          onChange={(e) => {
            pickPhoto(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <p id="photo-help" className="text-sm text-muted-foreground">
          {photo || avatarPath ? "Toque para trocar a foto" : "Toque para adicionar sua foto"}
        </p>
        <p id="photo-error" role="status" className="text-sm text-destructive">{errors.photo}</p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="fullName">Nome</Label>
          <Input
            id="fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            autoComplete="name"
            maxLength={80}
            placeholder="Como você quer aparecer"
            className="h-11"
            aria-invalid={errors.fullName ? true : undefined}
            aria-describedby={errors.fullName ? "fullName-error" : undefined}
          />
          {errors.fullName ? <p id="fullName-error" className="text-sm text-destructive">{errors.fullName}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="jobTitle">Cargo</Label>
          <Input
            id="jobTitle"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            autoComplete="organization-title"
            maxLength={80}
            placeholder="Ex.: Analista de marketing"
            className="h-11"
            aria-invalid={errors.jobTitle ? true : undefined}
            aria-describedby={errors.jobTitle ? "jobTitle-error" : undefined}
          />
          {errors.jobTitle ? <p id="jobTitle-error" className="text-sm text-destructive">{errors.jobTitle}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="city">Cidade</Label>
          <Input
            id="city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            autoComplete="address-level2"
            maxLength={80}
            placeholder="Ex.: São Paulo, SP"
            className="h-11"
            aria-invalid={errors.city ? true : undefined}
            aria-describedby={errors.city ? "city-error" : undefined}
          />
          {errors.city ? <p id="city-error" className="text-sm text-destructive">{errors.city}</p> : null}
        </div>
      </div>

      {requireRules ? (
        <div className="space-y-2">
          <div className="flex items-start gap-3 rounded-lg border border-border p-4">
            <Checkbox
              id="acceptedRules"
              checked={acceptedRules}
              onCheckedChange={(v) => setAcceptedRules(v === true)}
              className="mt-0.5 size-11"
              aria-invalid={errors.acceptedRules ? true : undefined}
              aria-describedby={errors.acceptedRules ? "acceptedRules-error" : undefined}
            />
            <Label htmlFor="acceptedRules" className="block min-h-11 text-sm leading-relaxed font-normal">
              Li e aceito as{" "}
              <Link to="/regras" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                Regras da comunidade<span className="sr-only"> (abre em nova aba)</span>
              </Link>{" "}
              e li a{" "}
              <Link to="/privacidade" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                Política de privacidade<span className="sr-only"> (abre em nova aba)</span>
              </Link>
              .
            </Label>
          </div>
          {errors.acceptedRules ? <p id="acceptedRules-error" className="text-sm text-destructive">{errors.acceptedRules}</p> : null}
        </div>
      ) : null}

      <Button type="submit" className="h-12 w-full text-base" disabled={saving}>
        {saving ? "Salvando..." : submitLabel}
      </Button>
    </form>
  );
}

import { cn } from "@/lib/utils";

/** The LoungeJobs mark: an "L" shaped like a lounge seat, with one warm dot for the person in it. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("size-8 shrink-0", className)} aria-hidden="true">
      <rect width="512" height="512" rx="120" className="fill-primary" />
      <path
        d="M176 136v224h176"
        fill="none"
        strokeWidth="64"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary-foreground"
      />
      <circle cx="318" cy="198" r="50" className="fill-match" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-xl font-bold tracking-tight text-foreground">
        Lounge<span className="text-primary">Jobs</span>
      </span>
    </span>
  );
}

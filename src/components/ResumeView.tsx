import { Badge } from "@/components/ui/badge";
import type { ResumeValues } from "@/lib/resume";

/** A profile resume, read-only. */
export function ResumeView({ resume }: { resume: ResumeValues }) {
  return (
    <div className="space-y-4">
      {resume.summary ? <p className="text-base break-words whitespace-pre-line text-foreground">{resume.summary}</p> : null}
      {resume.experiences.length > 0 ? (
        <div>
          <h3 className="text-base font-semibold text-foreground">Experiências</h3>
          <ul className="mt-2 space-y-3">
            {resume.experiences.map((item, index) => (
              <li key={index} className="rounded-2xl bg-surface p-3">
                <p className="font-semibold break-words text-foreground">{item.role} · {item.company}</p>
                {item.period ? <p className="text-sm text-muted-foreground">{item.period}</p> : null}
                {item.description ? <p className="mt-1 text-sm break-words whitespace-pre-line text-foreground">{item.description}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {resume.skills.length > 0 ? (
        <div>
          <h3 className="text-base font-semibold text-foreground">Habilidades</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {resume.skills.map((skill) => <li key={skill}><Badge variant="secondary">{skill}</Badge></li>)}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

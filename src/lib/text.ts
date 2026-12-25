import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

/** Makes typed search text safe to place inside a database text filter. */
export function cleanSearchTerm(raw: string | undefined): string {
  return (raw ?? "")
    .replace(/[,()%_*"\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

export function timeAgo(iso: string): string {
  return formatDistanceToNow(new Date(iso), { addSuffix: true, locale: ptBR });
}

export type MentionRef = { id: string; full_name: string };
export type TextSegment = { text: string; mention?: MentionRef };

/** The "@name" being typed right before the caret, if any. */
export function activeMention(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf("@");
  if (at < 0) return null;
  const previous = at > 0 ? before[at - 1] : undefined;
  if (previous !== undefined && !/\s/.test(previous)) return null;
  const query = before.slice(at + 1);
  if (query.length > 40 || /\n/.test(query) || /\s{2,}/.test(query)) return null;
  if (query.split(" ").length > 3) return null;
  return { start: at, query };
}

/** Only the people whose "@Full Name" is still written in the text. */
export function mentionsInText(text: string, picked: MentionRef[]): MentionRef[] {
  const seen = new Set<string>();
  return picked.filter((person) => {
    if (seen.has(person.id) || !text.includes(`@${person.full_name}`)) return false;
    seen.add(person.id);
    return true;
  });
}

/** Splits a comment into plain text and the tagged people, in order. */
export function splitMentions(text: string, mentions: MentionRef[]): TextSegment[] {
  const sorted = [...mentions].sort((a, b) => b.full_name.length - a.full_name.length);
  const segments: TextSegment[] = [];
  let rest = text;
  while (rest.length > 0) {
    let best: { index: number; person: MentionRef } | null = null;
    for (const person of sorted) {
      const index = rest.indexOf(`@${person.full_name}`);
      if (index >= 0 && (best === null || index < best.index)) best = { index, person };
    }
    if (best === null) {
      segments.push({ text: rest });
      break;
    }
    if (best.index > 0) segments.push({ text: rest.slice(0, best.index) });
    const token = `@${best.person.full_name}`;
    segments.push({ text: token, mention: best.person });
    rest = rest.slice(best.index + token.length);
  }
  return segments;
}

/** Turns the database's own refusals into a message the person can act on. */
export function friendlyError(error: unknown, fallback: string): string {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "LJ429") return "Você está enviando rápido demais. Aguarde um minuto e tente de novo.";
  if (code === "LJ403") return "Não é possível interagir com esta pessoa porque há um bloqueio entre vocês.";
  return fallback;
}

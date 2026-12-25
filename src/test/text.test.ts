import { describe, expect, it } from "vitest";

import { groupReports } from "@/lib/social";
import { activeMention, cleanSearchTerm, mentionsInText, splitMentions } from "@/lib/text";

const ana = { id: "a", full_name: "Ana Souza" };
const anaLonger = { id: "b", full_name: "Ana Souza Lima" };

describe("@mentions in comments", () => {
  it("finds the name being typed after @", () => {
    expect(activeMention("Olha isso @An", 13)).toEqual({ start: 10, query: "An" });
  });
  it("ignores @ inside an e-mail address", () => {
    expect(activeMention("fale com rh@empresa", 19)).toBeNull();
  });
  it("only tags people whose @name is still in the text", () => {
    expect(mentionsInText("Oi @Ana Souza", [ana, { id: "c", full_name: "Beto" }])).toEqual([ana]);
  });
  it("splits a comment into text and tagged people, preferring the longest name", () => {
    expect(splitMentions("Oi @Ana Souza Lima e @Ana Souza!", [ana, anaLonger])).toEqual([
      { text: "Oi " },
      { text: "@Ana Souza Lima", mention: anaLonger },
      { text: " e " },
      { text: "@Ana Souza", mention: ana },
      { text: "!" },
    ]);
  });
});

describe("job search text", () => {
  it("drops characters that would change the database filter", () => {
    expect(cleanSearchTerm('  dev%,(senior)_"x"  ')).toBe("dev senior x");
  });
});

describe("moderation queue", () => {
  it("groups reports by item with a count per reason", () => {
    const job = { id: "j1", title: "Dev", company: "Acme", description: "d", moderation_status: "under_review" as const, author: { id: "u", full_name: "Rui" } };
    const row = (reason: "spam" | "fake_or_scam", details: string | null) => ({ id: reason + String(details), reason, details, created_at: "", job, comment: null });
    const [item] = groupReports([row("spam", null), row("spam", "repetida"), row("fake_or_scam", null)]);
    expect(item).toMatchObject({
      kind: "job",
      total: 3,
      underReview: true,
      reasons: [{ reason: "spam", count: 2 }, { reason: "fake_or_scam", count: 1 }],
      details: ["repetida"],
    });
  });
});

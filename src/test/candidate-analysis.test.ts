import { describe, expect, it } from "vitest";
import { analysisResultSchema } from "@/lib/candidate-analysis";

const result = { summary: "Experiência alinhada à vaga", strengths: ["Conhecimento de Excel exigido na vaga"], gaps: [], limitations: [] };
describe("candidate fit score", () => {
  it("accepts scores from 0 to 10 only", () => {
    expect(analysisResultSchema.safeParse({ ...result, score: 0 }).success).toBe(true);
    expect(analysisResultSchema.safeParse({ ...result, score: 10 }).success).toBe(true);
    expect(analysisResultSchema.safeParse({ ...result, score: -1 }).success).toBe(false);
    expect(analysisResultSchema.safeParse({ ...result, score: 11 }).success).toBe(false);
  });
  it("permits no score when evidence is insufficient", () => {
    expect(analysisResultSchema.safeParse({ ...result, score: null, limitations: ["Currículo ilegível"] }).success).toBe(true);
  });
  it("requires the explanation and evidence lists", () => {
    expect(analysisResultSchema.safeParse({ score: 8 }).success).toBe(false);
  });
});
import { describe, expect, it } from "vitest";

import { arrangeMatches, resumeFileError } from "@/lib/candidacy";
import { formatSalary, jobSchema, parseSalary } from "@/lib/jobs";
import { parseSkills, resumeSchema } from "@/lib/resume";
import { friendlyError } from "@/lib/text";

const job = { title: "Analista", company: "Empresa", location: "Recife", workModel: "hibrido", contractType: "", seniority: "", salaryMin: "", salaryMax: "", description: "Descrição da vaga de teste", contact: "" };

describe("job fields", () => {
  it("keeps contract, seniority and salary optional", () => {
    expect(jobSchema.safeParse(job).success).toBe(true);
    expect(jobSchema.safeParse({ ...job, contractType: "clt", seniority: "pleno", salaryMin: "3.000", salaryMax: "5000" }).success).toBe(true);
  });
  it("accepts only presencial, híbrido or remoto as work model", () => {
    expect(jobSchema.safeParse({ ...job, workModel: "qualquer" }).success).toBe(false);
  });
  it("refuses a salary range whose maximum is below the minimum", () => {
    expect(jobSchema.safeParse({ ...job, salaryMin: "5000", salaryMax: "3000" }).success).toBe(false);
    expect(jobSchema.safeParse({ ...job, salaryMin: "abc" }).success).toBe(false);
  });
  it("reads and shows salaries in reais per month", () => {
    expect(parseSalary("3.500")).toBe(3500);
    expect(parseSalary("")).toBeNull();
    expect(formatSalary(null, null)).toBeNull();
    expect(formatSalary(3000, null)).toContain("A partir de");
    expect(formatSalary(3000, 5000)).toMatch(/3\.000 a R\$ 5\.000 por mês/);
  });
});

describe("list of interested people", () => {
  const matches = [
    { user_id: "a", created_at: "2026-12-01T10:00:00Z", status: "under_review" },
    { user_id: "b", created_at: "2026-12-03T10:00:00Z", status: "selected" },
    { user_id: "c", created_at: "2026-12-02T10:00:00Z", status: "not_selected" },
  ];
  const scores = { a: 9, b: 4, c: null };
  it("orders by the AI score, people without a score last", () => {
    expect(arrangeMatches([...matches], scores, "score", "all").map((m) => m.user_id)).toEqual(["a", "b", "c"]);
  });
  it("orders by most recent", () => {
    expect(arrangeMatches([...matches], scores, "recent", "all").map((m) => m.user_id)).toEqual(["b", "c", "a"]);
  });
  it("filters by score and by status", () => {
    expect(arrangeMatches([...matches], scores, "score", "score7").map((m) => m.user_id)).toEqual(["a"]);
    expect(arrangeMatches([...matches], scores, "score", "unscored").map((m) => m.user_id)).toEqual(["c"]);
    expect(arrangeMatches([...matches], scores, "score", "selected").map((m) => m.user_id)).toEqual(["b"]);
  });
});

describe("resumes", () => {
  it("accepts only PDF files, not Word", () => {
    expect(resumeFileError({ name: "cv.pdf", type: "application/pdf", size: 1000 })).toBeNull();
    expect(resumeFileError({ name: "cv.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size: 1000 })).toMatch(/PDF/);
    expect(resumeFileError({ name: "cv.doc", type: "application/msword", size: 1000 })).toMatch(/PDF/);
  });
  it("cleans the list of skills and limits the profile resume", () => {
    expect(parseSkills("Excel, Vendas; excel\n Inglês ")).toEqual(["Excel", "Vendas", "Inglês"]);
    expect(resumeSchema.safeParse({ summary: "", experiences: [], skills: [] }).success).toBe(true);
    expect(resumeSchema.safeParse({ summary: "", experiences: [{ role: "", company: "X", period: "", description: "" }], skills: [] }).success).toBe(false);
    expect(resumeSchema.safeParse({ summary: "", experiences: [], skills: Array.from({ length: 31 }, (_, i) => `s${i}`) }).success).toBe(false);
  });
});

describe("refusals from the database", () => {
  it("explains the per-minute send limit and blocks", () => {
    expect(friendlyError({ code: "LJ429" }, "x")).toMatch(/rápido demais/);
    expect(friendlyError({ code: "LJ403" }, "x")).toMatch(/bloqueio/);
    expect(friendlyError(new Error("other"), "padrão")).toBe("padrão");
  });
});

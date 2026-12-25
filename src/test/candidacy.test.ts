import { describe, expect, it } from "vitest";
import { linkedinSchema, MAX_RESUME_BYTES, resumeFileError } from "@/lib/candidacy";

describe("candidate materials", () => {
  it("accepts optional LinkedIn or a real LinkedIn profile URL", () => {
    expect(linkedinSchema.safeParse("").success).toBe(true);
    expect(linkedinSchema.safeParse("https://www.linkedin.com/in/pessoa-teste/").success).toBe(true);
  });
  it("rejects unsafe and non-LinkedIn destinations", () => {
    for (const url of ["https://linkedin.com.evil.test/in/pessoa", "http://linkedin.com/in/pessoa", "https://evil.test", "javascript:alert(1)", "https://user:password@linkedin.com/in/pessoa"]) expect(linkedinSchema.safeParse(url).success).toBe(false);
  });
  it("accepts a PDF resume up to 5 MB", () => {
    expect(resumeFileError({ name: "curriculo.pdf", type: "application/pdf", size: MAX_RESUME_BYTES })).toBeNull();
    expect(resumeFileError({ name: "curriculo.pdf", type: "application/pdf", size: MAX_RESUME_BYTES + 1 })).not.toBeNull();
    expect(resumeFileError({ name: "curriculo.exe", type: "application/octet-stream", size: 100 })).not.toBeNull();
    expect(resumeFileError({ name: "curriculo.pdf", type: "application/pdf", size: 0 })).not.toBeNull();
  });
});
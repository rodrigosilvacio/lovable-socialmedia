import { describe, expect, it } from "vitest";
import { jobContactHref, jobSchema } from "@/lib/jobs";

const job = { title: "Analista", company: "Empresa", location: "Recife", workModel: "presencial", contractType: "", seniority: "", salaryMin: "", salaryMax: "", description: "Uma oportunidade de trabalho", contact: "" };

describe("job contact", () => {
  it("accepts an email contact", () => {
    expect(jobSchema.parse({ ...job, contact: " rh@empresa.com " }).contact).toBe("rh@empresa.com");
    expect(jobContactHref("rh@empresa.com")).toBe("mailto:rh@empresa.com");
  });
  it("accepts a phone contact and links to a call", () => {
    expect(jobSchema.safeParse({ ...job, contact: "+55 (11) 99999-9999" }).success).toBe(true);
    expect(jobContactHref("+55 (11) 99999-9999")).toBe("tel:+5511999999999");
  });
  it("preserves jobs without contact", () => {
    expect(jobSchema.safeParse(job).success).toBe(true);
    expect(jobContactHref("")).toBeNull();
  });
  it("rejects invalid contact and unsafe links", () => {
    for (const contact of ["rh@", "123", "javascript:alert(1)", "nome da pessoa", "a".repeat(255)]) {
      expect(jobSchema.safeParse({ ...job, contact }).success).toBe(false);
      expect(jobContactHref(contact)).toBeNull();
    }
  });
});
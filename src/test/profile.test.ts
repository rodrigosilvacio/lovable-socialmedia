import { describe, expect, it } from "vitest";

import { profileSchema, signupProfileSchema } from "@/lib/profile";

const person = { fullName: "Ana Souza", jobTitle: "Designer", city: "Recife" };

describe("cadastro", () => {
  it("só conclui o cadastro quando as Regras da comunidade são aceitas", () => {
    expect(signupProfileSchema.safeParse({ ...person, acceptedRules: false }).success).toBe(false);
    expect(signupProfileSchema.safeParse({ ...person, acceptedRules: true }).success).toBe(true);
  });

  it("exige nome, cargo e cidade no perfil", () => {
    expect(profileSchema.safeParse(person).success).toBe(true);
    expect(profileSchema.safeParse({ ...person, fullName: " " }).success).toBe(false);
    expect(profileSchema.safeParse({ ...person, jobTitle: "" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...person, city: "" }).success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { messageSchema } from "@/lib/messages";

describe("private messages", () => {
  it("sends meaningful text without surrounding spaces", () => {
    expect(messageSchema.parse("  Olá! Podemos conversar sobre a vaga?  ")).toBe("Olá! Podemos conversar sobre a vaga?");
  });
  it("does not allow an empty message", () => {
    expect(messageSchema.safeParse("").success).toBe(false);
    expect(messageSchema.safeParse("   \n ").success).toBe(false);
  });
  it("limits each message to 2000 characters", () => {
    expect(messageSchema.safeParse("a".repeat(2000)).success).toBe(true);
    expect(messageSchema.safeParse("a".repeat(2001)).success).toBe(false);
  });
});
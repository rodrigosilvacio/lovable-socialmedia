import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProfileForm } from "@/components/ProfileForm";

vi.mock("@/components/ProfileAvatar", () => ({ ProfileAvatar: () => null }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.stubGlobal("ResizeObserver", class {
  observe() {}
  unobserve() {}
  disconnect() {}
});
afterEach(cleanup);

describe("Profile form keyboard recovery", () => {
  it("focuses the first invalid field without submitting", () => {
    const onSubmit = vi.fn();
    render(<ProfileForm requireRules submitLabel="Concluir cadastro" onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Concluir cadastro" }));
    expect(screen.getByLabelText("Nome")).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it("focuses the rules acceptance when profile fields are valid", () => {
    const onSubmit = vi.fn();
    render(<ProfileForm initial={{ fullName: "Pessoa Teste", jobTitle: "Analista", city: "Recife" }} requireRules submitLabel="Concluir cadastro" onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Concluir cadastro" }));
    expect(screen.getByRole("checkbox")).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

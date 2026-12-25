import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MatchButton } from "@/components/MatchButton";

const setMatch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/jobs", () => ({ setMatch }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Match presentation handoff", () => {
  function setup(matched: boolean) {
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const onMatchChange = vi.fn();
    render(<QueryClientProvider client={client}><MatchButton jobId="job" userId="candidate" matched={matched} closed={false} onMatchChange={onMatchChange} /></QueryClientProvider>);
    return { onMatchChange, invalidate };
  }

  it("opens the presentation only after Match succeeds and refreshes its materials", async () => {
    setMatch.mockResolvedValue(undefined);
    const { onMatchChange, invalidate } = setup(false);
    fireEvent.click(screen.getByRole("button", { name: "Dar Match" }));
    await waitFor(() => expect(onMatchChange).toHaveBeenCalledWith(true));
    expect(setMatch).toHaveBeenCalledWith("job", "candidate", true);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["materials", "job", "candidate"] });
  });

  it("clears the presentation handoff when Match is undone", async () => {
    setMatch.mockResolvedValue(undefined);
    const { onMatchChange } = setup(true);
    fireEvent.click(screen.getByRole("button", { name: "Match enviado" }));
    await waitFor(() => expect(onMatchChange).toHaveBeenCalledWith(false));
    expect(setMatch).toHaveBeenCalledWith("job", "candidate", false);
  });

  it("does not offer presentation after a failed Match", async () => {
    setMatch.mockRejectedValue(new Error("denied"));
    const { onMatchChange } = setup(false);
    fireEvent.click(screen.getByRole("button", { name: "Dar Match" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Dar Match" })).toBeEnabled());
    expect(onMatchChange).not.toHaveBeenCalled();
  });
});
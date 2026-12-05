import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useGovernance } from "./useGovernance";

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock("@/lib/api", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

describe("useGovernance", () => {
  it("sends kill-switch changes to the API and shows the server state", async () => {
    mockGet.mockImplementation(async (path: string) =>
      path === "/governance/kill-switch" ? { level: "active" } : []
    );
    mockPost.mockResolvedValueOnce({
      level: "hard_stop",
      reason: "incident",
      activatedBy: "admin@audit.local",
    });

    const { result } = renderHook(() => useGovernance());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.setKillSwitchLevel("hard_stop", "incident"));

    expect(mockPost).toHaveBeenCalledWith("/governance/kill-switch", {
      level: "hard_stop",
      reason: "incident",
    });
    expect(result.current.killSwitch.activatedBy).toBe("admin@audit.local");
  });

  it("keeps the previous level and reports an error when the change fails", async () => {
    mockGet.mockImplementation(async (path: string) =>
      path === "/governance/kill-switch" ? { level: "active" } : []
    );
    mockPost.mockRejectedValueOnce(new Error("The assistant is temporarily disabled."));

    const { result } = renderHook(() => useGovernance());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.setKillSwitchLevel("soft_stop", "x"));

    expect(result.current.killSwitch.level).toBe("active");
    expect(result.current.error).toMatch(/temporarily disabled/);
  });
});

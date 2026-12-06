import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import RepositoryPage from "./page";

const mockUseEngagements = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/contexts/ModeContext", () => ({
  useModeContext: () => ({
    mode: "legal",
    config: { terminology: { documentPlural: "Matters" } },
  }),
}));

vi.mock("@/hooks/useEngagements", () => ({
  useEngagements: (...args: unknown[]) => mockUseEngagements(...args),
}));

vi.mock("@/lib/api", () => ({ apiClient: { upload: vi.fn() } }));

const engagement = (id: string, name: string, stats?: object) => ({
  id,
  name,
  mode: "legal",
  status: "active",
  stats,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-05T00:00:00Z",
});

describe("RepositoryPage", () => {
  it("lists the current mode's engagements with their document stats", () => {
    mockUseEngagements.mockReturnValue({
      loading: false,
      engagements: [
        engagement("__global__", "Global Knowledge Base"),
        engagement("eng_456", "Acme Corp MSA Review", { documentCount: 6, totalSizeBytes: 3 * 1024 * 1024 }),
      ],
    });
    render(createElement(RepositoryPage));

    expect(mockUseEngagements).toHaveBeenCalledWith("legal");
    expect(screen.queryByText("Global Knowledge Base")).toBeNull();
    expect(screen.getByText("6 docs")).toBeTruthy();
    expect(screen.getByText("3.0 MB")).toBeTruthy();
    const card = screen.getByRole("link", { name: /Acme Corp MSA Review/ });
    expect(card.getAttribute("href")).toBe("/engagements/eng_456/documents");
    expect(screen.getByText("Ask Counsel").closest("a")?.getAttribute("href")).toBe("/chat?engagement=eng_456");
    expect((screen.getByLabelText("Engagement to upload to") as HTMLSelectElement).value).toBe("eng_456");
  });

  it("says when the mode has no engagements instead of showing an empty grid", () => {
    mockUseEngagements.mockReturnValue({ loading: false, engagements: [] });
    render(createElement(RepositoryPage));
    expect(screen.getByText(/No legal engagements yet/)).toBeTruthy();
    expect((screen.getByRole("button", { name: /upload/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});

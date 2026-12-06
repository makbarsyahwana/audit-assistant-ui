import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { UploadsPanel } from "./uploads-panel";

const mockUseUploads = vi.fn();
vi.mock("@/contexts/UploadsContext", () => ({
  useUploads: () => mockUseUploads(),
}));

describe("UploadsPanel", () => {
  it("is hidden when nothing is uploading", () => {
    mockUseUploads.mockReturnValue({ uploads: [], dismiss: vi.fn(), clearFinished: vi.fn() });
    const { container } = render(createElement(UploadsPanel));
    expect(container.innerHTML).toBe("");
  });

  it("lists uploads with their state and links ready ones to Counsel", () => {
    mockUseUploads.mockReturnValue({
      dismiss: vi.fn(),
      clearFinished: vi.fn(),
      uploads: [
        { key: "a", name: "Putusan 9.pdf", status: "indexing", engagementId: "e1", engagementName: "Acme" },
        { key: "b", name: "policy.txt", status: "ready", engagementId: "e2", engagementName: "ITGC" },
      ],
    });
    render(createElement(UploadsPanel));
    expect(screen.getByText("Indexing 1 file")).toBeTruthy();
    expect(screen.getByText("Putusan 9.pdf")).toBeTruthy();
    expect(screen.getByText("Ask Counsel about it").closest("a")?.getAttribute("href")).toBe("/chat?engagement=e2");
  });
});

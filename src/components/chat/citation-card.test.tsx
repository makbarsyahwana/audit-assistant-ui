import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { CitationCard, isSafeSourceUrl } from "./citation-card";
import type { Citation } from "@/types/chat";

function citation(overrides: Partial<Citation> = {}): Citation {
  return {
    id: "cite_1",
    documentId: "doc-1",
    engagementId: "__global__",
    documentTitle: "UU No. 27 Tahun 2022",
    chunkId: "c1",
    snippet: "Pelindungan Data Pribadi ...",
    score: 0.82,
    retrievalType: "hybrid",
    ...overrides,
  };
}

describe("CitationCard source link", () => {
  it("links to the official source when one is known", () => {
    render(
      createElement(CitationCard, {
        citation: citation({ sourceUrl: "https://peraturan.go.id/id/uu-no-27-tahun-2022" }),
        index: 0,
      }),
    );
    const link = screen.getByRole("link", { name: /view source/i });
    expect(link).toHaveAttribute("href", "https://peraturan.go.id/id/uu-no-27-tahun-2022");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("shows no link for uploaded documents", () => {
    render(createElement(CitationCard, { citation: citation(), index: 0 }));
    expect(screen.queryByRole("link", { name: /view source/i })).not.toBeInTheDocument();
  });

  it("refuses non-http URLs", () => {
    expect(isSafeSourceUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeSourceUrl("not a url")).toBe(false);
    expect(isSafeSourceUrl("https://jdih.kemenkeu.go.id/dok/1")).toBe(true);
  });
});

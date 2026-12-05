import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { ChatMessage, linkCitations } from "./chat-message";
import type { ChatMessage as ChatMessageType } from "@/types/chat";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null }),
}));

function assistant(overrides: Partial<ChatMessageType> = {}): ChatMessageType {
  return {
    id: "msg_1",
    role: "assistant",
    content: "I don't have sufficient evidence in the provided documents to answer this question.",
    confidence: 0,
    confidenceLevel: "low",
    timestamp: "2026-11-29T00:00:00Z",
    ...overrides,
  };
}

describe("ChatMessage abstain notice", () => {
  it("explains a corpus gap and links to the engagement's documents", () => {
    render(
      createElement(ChatMessage, {
        message: assistant({ abstained: true, abstainReason: "no_chunks", engagementId: "eng_123" }),
      }),
    );

    expect(screen.getByText("Not found in your documents")).toBeInTheDocument();
    expect(
      screen.getByText("Nothing in this engagement's documents matched the question."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /upload the document/i })).toHaveAttribute(
      "href",
      "/engagements/eng_123/documents",
    );
  });

  it("suggests the shared library only when it was turned off", () => {
    const { rerender } = render(
      createElement(ChatMessage, {
        message: assistant({ abstained: true, abstainReason: "llm_refused", includeGlobal: false }),
      }),
    );
    expect(screen.getByText(/shared library was off/i)).toBeInTheDocument();

    rerender(
      createElement(ChatMessage, {
        message: assistant({ abstained: true, abstainReason: "llm_refused", includeGlobal: true }),
      }),
    );
    expect(screen.queryByText(/shared library was off/i)).not.toBeInTheDocument();
  });

  it("does not offer uploads when the answer was blocked or the service is down", () => {
    render(
      createElement(ChatMessage, {
        message: assistant({ abstained: true, abstainReason: "circuit_open", engagementId: "eng_123" }),
      }),
    );
    expect(screen.getByText("Service unavailable")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /upload/i })).not.toBeInTheDocument();
  });

  it("shows no notice for a normal answer", () => {
    render(
      createElement(ChatMessage, {
        message: assistant({ content: "Changes need CAB approval.", confidence: 0.9, abstained: false }),
      }),
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});

describe("linkCitations", () => {
  it("turns engine citation markers into numbered links to the source cards", () => {
    const text = linkCitations(
      "Cap is USD 2m [CITE:aaa-1][CITE:bbb-2]. Unknown [CITE:zzz-9].",
      [{ chunkId: "aaa-1" }, { chunkId: "bbb-2" }],
      "m1"
    );
    expect(text).toBe("Cap is USD 2m [1](#cite-m1-1)[2](#cite-m1-2). Unknown .");
  });
});

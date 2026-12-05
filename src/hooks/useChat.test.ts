import { describe, expect, it } from "vitest";
import { fromHistory } from "./useChat";

describe("fromHistory", () => {
  it("rebuilds a stored conversation with citations and refusal state", () => {
    const messages = fromHistory(
      [
        { role: "user", content: "What does CHG-01 require?", createdAt: "2026-12-05T10:00:00Z" },
        {
          role: "assistant",
          content: "CAB approval [CITE:c1]",
          createdAt: "2026-12-05T10:00:00Z",
          runId: "r1",
          citations: [{ chunkId: "c1", documentName: "A-DOC-06", excerpt: "All production changes…" }],
          confidence: 0.9,
        },
        {
          role: "assistant",
          content: "I could not find sufficient evidence…",
          createdAt: "2026-12-05T10:01:00Z",
          runId: "r2",
          abstained: true,
          abstainReason: "no_chunks",
        },
      ],
      "eng-1"
    );
    expect(messages[0]).toMatchObject({ role: "user", content: "What does CHG-01 require?" });
    expect(messages[1]).toMatchObject({ id: "msg_r1", confidenceLevel: "high", engagementId: "eng-1" });
    expect(messages[1].citations?.[0]).toMatchObject({ chunkId: "c1", documentTitle: "A-DOC-06" });
    expect(messages[2]).toMatchObject({ abstained: true, abstainReason: "no_chunks" });
  });
});

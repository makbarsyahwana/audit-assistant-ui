import { describe, expect, it } from "vitest";
import { applyAgentEvent } from "./useResearchAgent";
import { parseSseEvents } from "@/lib/sse";
import { linkSourceRefs } from "@/components/agent/agent-turn";
import type { AgentTurn } from "@/types/agent";

const base: AgentTurn = {
  id: "t1",
  question: "What is the cap?",
  draft: "",
  steps: [],
  citations: [],
  status: "running",
};

describe("applyAgentEvent", () => {
  it("builds a turn from the agent's event stream", () => {
    const events = [
      { type: "text", delta: "Let me search." },
      { type: "tool_call", id: "a", tool: "search_documents", input: { query: "cap" } },
      { type: "tool_result", id: "a", summary: 'Found 2 passages for "cap"', isError: false },
      { type: "text", delta: "The cap is USD 2,000,000 [S1]." },
      {
        type: "done",
        answer: "The cap is USD 2,000,000 [S1].",
        citations: [{ ref: "S1", documentTitle: "MSA", snippet: "…", score: 0.8 }],
        sessionId: "s1",
        turns: 3,
        durationMs: 4200,
        costUsd: 0.05,
      },
    ];
    const turn = events.reduce(applyAgentEvent, base);
    expect(turn.status).toBe("done");
    expect(turn.draft).toBe("Let me search.\n\nThe cap is USD 2,000,000 [S1].");
    expect(turn.steps).toEqual([
      {
        id: "a",
        tool: "search_documents",
        input: { query: "cap" },
        summary: 'Found 2 passages for "cap"',
        isError: false,
      },
    ]);
    expect(turn.answer).toBe("The cap is USD 2,000,000 [S1].");
    expect(turn.citations[0].ref).toBe("S1");
  });

  it("records an error message", () => {
    const turn = applyAgentEvent(base, { type: "error", message: "Not signed in" });
    expect(turn).toMatchObject({ status: "error", error: "Not signed in" });
  });
});

describe("parseSseEvents", () => {
  it("keeps an incomplete event for the next chunk", () => {
    const first = parseSseEvents('data: {"type":"text","delta":"a"}\n\ndata: {"type":"te');
    expect(first.events).toEqual([{ type: "text", delta: "a" }]);
    const second = parseSseEvents(first.rest + 'xt","delta":"b"}\n\n');
    expect(second.events).toEqual([{ type: "text", delta: "b" }]);
  });
});

describe("linkSourceRefs", () => {
  it("links each [S#] to its source card in the same turn", () => {
    expect(linkSourceRefs("Cap [S2][S10].", "t1")).toBe(
      "Cap [S2](#src-t1-S2)[S10](#src-t1-S10)."
    );
  });
});

import { describe, expect, it } from "vitest";
import { eventTypeFromAction, normalizeAuditEvent, normalizeQueryLog } from "./normalize-audit";

describe("normalizeQueryLog", () => {
  it("maps the API row onto the page's QueryLogEntry", () => {
    const entry = normalizeQueryLog({
      id: "q1",
      userId: "u1",
      engagementId: "eng-1",
      queryText: "What is the severance formula?",
      retrievalMode: "hybrid",
      latencyMs: 1200,
      runId: "run-1",
      confidence: 0,
      abstained: true,
      abstainReason: "no_chunks",
      createdAt: "2026-11-29T01:00:00Z",
      user: { id: "u1", name: "Auditor User" },
      engagement: { id: "eng-1", name: "ITGC Audit FY2025" },
      agentSteps: [
        {
          node: "generate",
          startedAt: "2026-11-29T01:00:00.000Z",
          completedAt: "2026-11-29T01:00:00.250Z",
          metadata: { abstained: true, reason: "no_chunks", citationCount: 0 },
        },
        {
          node: "synthesize",
          startedAt: "2026-11-29T01:00:00.250Z",
          completedAt: "2026-11-29T01:00:00.260Z",
          metadata: { skipped: true, reason: "not_complex" },
        },
      ],
    });

    expect(entry).toMatchObject({
      userName: "Auditor User",
      engagementName: "ITGC Audit FY2025",
      query: "What is the severance formula?",
      abstained: true,
      abstainReason: "no_chunks",
      citationCount: 0,
      timestamp: "2026-11-29T01:00:00Z",
    });
    expect(entry.agentSteps[0]).toEqual({
      node: "generate",
      status: "success",
      durationMs: 250,
      detail: "no_chunks",
    });
    expect(entry.agentSteps[1].status).toBe("skipped");
  });

  it("tolerates missing optional fields", () => {
    const entry = normalizeQueryLog({
      id: "q2",
      userId: "u2",
      engagementId: "eng-2",
      queryText: "q",
      createdAt: "2026-11-29T02:00:00Z",
    });
    expect(entry.userName).toBe("Unknown user");
    expect(entry.engagementName).toBe("eng-2");
    expect(entry.abstained).toBe(false);
    expect(entry.agentSteps).toEqual([]);
  });
});

describe("normalizeAuditEvent", () => {
  it("describes engagement transitions", () => {
    const entry = normalizeAuditEvent({
      id: "e1",
      userId: "u1",
      engagementId: "eng-1",
      action: "engagement.transition",
      resourceType: "Engagement",
      details: { from: "PLANNING", to: "ACTIVE" },
      createdAt: "2026-11-29T03:00:00Z",
      user: { id: "u1", name: "Manager" },
      engagement: { id: "eng-1", name: "ITGC Audit FY2025" },
    });
    expect(entry.eventType).toBe("engagement_update");
    expect(entry.description).toBe("engagement.transition PLANNING → ACTIVE");
    expect(entry.userName).toBe("Manager");
  });

  it("falls back to other for unknown actions", () => {
    expect(eventTypeFromAction("secrets.rotate")).toBe("other");
    expect(eventTypeFromAction("user.login")).toBe("user_login");
  });
});

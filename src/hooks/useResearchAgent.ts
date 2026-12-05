"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiClient } from "@/lib/api";
import type { SseEvent } from "@/lib/sse";
import type { AgentSource, AgentStatus, AgentStep, AgentTurn } from "@/types/agent";

/** Fold one agent event into the turn it belongs to. */
export function applyAgentEvent(turn: AgentTurn, event: SseEvent): AgentTurn {
  switch (event.type) {
    case "text":
      return { ...turn, draft: turn.draft + String(event.delta ?? "") };
    case "tool_call": {
      const step: AgentStep = {
        id: String(event.id),
        tool: String(event.tool),
        input: (event.input as Record<string, unknown>) ?? {},
      };
      // Separate the notes before and after each search in the live text.
      const draft = turn.draft && !turn.draft.endsWith("\n\n") ? `${turn.draft}\n\n` : turn.draft;
      return { ...turn, draft, steps: [...turn.steps, step] };
    }
    case "tool_result":
      return {
        ...turn,
        steps: turn.steps.map((s) =>
          s.id === event.id
            ? { ...s, summary: String(event.summary ?? ""), isError: Boolean(event.isError) }
            : s
        ),
      };
    case "done":
      return {
        ...turn,
        status: "done",
        answer: String(event.answer ?? ""),
        citations: (event.citations as AgentSource[]) ?? [],
        costUsd: event.costUsd as number | null,
        turns: event.turns as number,
        durationMs: event.durationMs as number,
      };
    case "error":
      return { ...turn, status: "error", error: String(event.message ?? "The agent stopped.") };
    default:
      return turn;
  }
}

export function useResearchAgent(engagementId?: string) {
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [running, setRunning] = useState(false);
  const sessionRef = useRef<string | undefined>(undefined);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    apiClient
      .get<AgentStatus>("/agent/status")
      .then(setStatus)
      .catch((err) =>
        setStatus({ enabled: false, reason: err instanceof Error ? err.message : String(err) })
      );
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    sessionRef.current = undefined;
    setTurns([]);
    setRunning(false);
  }, []);

  // A conversation belongs to one engagement.
  useEffect(() => {
    reset();
  }, [engagementId, reset]);

  const update = (id: string, fn: (turn: AgentTurn) => AgentTurn) =>
    setTurns((prev) => prev.map((t) => (t.id === id ? fn(t) : t)));

  const ask = useCallback(
    async (question: string, options: { includeGlobal: boolean }) => {
      if (!engagementId || !question.trim()) return;
      const id = `turn-${Date.now()}`;
      setTurns((prev) => [
        ...prev,
        { id, question, draft: "", steps: [], citations: [], status: "running" },
      ]);
      setRunning(true);
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await apiClient.stream(
          "/agent/query",
          {
            question,
            engagementId,
            includeGlobal: options.includeGlobal,
            sessionId: sessionRef.current,
          },
          (event) => {
            if (event.type === "done" && event.sessionId) {
              sessionRef.current = String(event.sessionId);
            }
            update(id, (turn) => applyAgentEvent(turn, event));
          },
          controller.signal
        );
        // A stream that ends without done/error was cut off.
        update(id, (turn) =>
          turn.status === "running"
            ? { ...turn, status: "error", error: "The connection closed before the answer." }
            : turn
        );
      } catch (err) {
        update(id, (turn) =>
          controller.signal.aborted
            ? { ...turn, status: "stopped" }
            : {
                ...turn,
                status: "error",
                error: err instanceof Error ? err.message : String(err),
              }
        );
      } finally {
        setRunning(false);
        abortRef.current = null;
      }
    },
    [engagementId]
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { status, turns, running, ask, stop, reset };
}

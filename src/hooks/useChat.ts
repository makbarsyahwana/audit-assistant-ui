"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import type { AbstainReason, ChatMessage, Citation, QueryComplexity } from "@/types/chat";
import { apiClient } from "@/lib/api";

/** Citation as the API returns it (chat answer or stored conversation). */
interface ApiCitation {
  chunkId: string;
  documentId?: string;
  engagementId?: string;
  documentName?: string;
  sourceUrl?: string | null;
  pageNumber?: number;
  excerpt?: string;
  score?: number;
}

/** A stored conversation message from GET /chat/threads/:id. */
export interface HistoryMessage {
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  runId?: string;
  citations?: ApiCitation[];
  confidence?: number;
  explanation?: string;
  abstained?: boolean;
  abstainReason?: AbstainReason;
}

export function toCitations(runId: string, citations: ApiCitation[] = []): Citation[] {
  return citations.map((c, idx) => ({
    id: `cite_${runId}_${idx}`,
    documentId: c.documentId || c.chunkId,
    engagementId: c.engagementId,
    documentTitle: c.documentName || "Untitled document",
    sourceUrl: c.sourceUrl || undefined,
    chunkId: c.chunkId,
    pageNumber: c.pageNumber,
    snippet: c.excerpt ?? "",
    score: c.score ?? 0,
    retrievalType: "hybrid" as const,
  }));
}

const confidenceLevelOf = (confidence: number): ChatMessage["confidenceLevel"] =>
  confidence >= 0.8 ? "high" : confidence >= 0.5 ? "medium" : "low";

/** Rebuild chat messages from a stored conversation. */
export function fromHistory(history: HistoryMessage[], engagementId?: string): ChatMessage[] {
  return history.map((m, i) => {
    const id = m.runId ? `msg_${m.runId}` : `hist_${i}_${m.createdAt}`;
    if (m.role === "user") {
      return { id, role: "user", content: m.content, timestamp: m.createdAt };
    }
    const confidence = m.confidence ?? 0;
    return {
      id,
      role: "assistant",
      content: m.content,
      citations: toCitations(m.runId ?? `h${i}`, m.citations),
      confidence,
      confidenceLevel: confidenceLevelOf(confidence),
      explanation: m.explanation,
      abstained: Boolean(m.abstained),
      abstainReason: m.abstainReason,
      engagementId,
      timestamp: m.createdAt,
    };
  });
}

export function useChat(engagementId?: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const threadIdRef = useRef<string | null>(null);

  // A conversation belongs to one engagement: switching starts afresh.
  useEffect(() => {
    setMessages([]);
    setError(null);
    threadIdRef.current = null;
    setThreadId(null);
  }, [engagementId]);

  /** Reopen a stored conversation; later questions continue it. */
  const loadThread = useCallback(
    async (id: string) => {
      if (!engagementId) return;
      setLoading(true);
      setError(null);
      try {
        const history = await apiClient.get<HistoryMessage[]>(
          `/chat/threads/${encodeURIComponent(id)}?engagementId=${encodeURIComponent(engagementId)}`
        );
        setMessages(fromHistory(history, engagementId));
        threadIdRef.current = id;
        setThreadId(id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not open the conversation");
      } finally {
        setLoading(false);
      }
    },
    [engagementId]
  );

  const sendMessage = useCallback(
    async (
      query: string,
      options?: {
        mode?: "audit" | "legal" | "compliance";
        forceDeepAnalysis?: boolean;
        knowledgeSourceIds?: string[];
        jurisdictions?: string[];
        includeGlobal?: boolean;
      },
    ) => {
      if (!query.trim()) return;

      const userMessage: ChatMessage = {
        id: `msg_${Date.now()}`,
        role: "user",
        content: query,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setLoading(true);
      setError(null);

      try {
        // Real API call to audit-assistant-api
        const response = await apiClient.post<{
          answer: string;
          citations: ApiCitation[];
          confidence: number;
          explanation: string;
          abstained?: boolean;
          abstainReason?: AbstainReason;
          runId: string;
          threadId: string;
          complexity?: "simple" | "complex";
          agenticTrace?: {
            agenticIterations: number;
            planningSteps: Array<{ action: string; reasoning: string; query: string; estimatedCompleteness: number; timestamp: string }>;
            criticEvaluations: Array<{ sufficient: boolean; groundednessScore: number; completenessScore: number; reason: string; nextAction: string }>;
            rlmIterations: number;
            rlmSubCalls: number;
            rlmTrace: Array<{ iteration: number; code: string; stdoutMeta: string }>;
          };
        }>("/chat/query", {
          query,
          engagementId,
          threadId: threadIdRef.current,
          mode: options?.mode,
          forceDeepAnalysis: options?.forceDeepAnalysis,
          knowledgeSourceIds: options?.knowledgeSourceIds,
          jurisdictions: options?.jurisdictions,
          includeGlobal: options?.includeGlobal,
        });

        threadIdRef.current = response.threadId;
        setThreadId(response.threadId);

        const confidenceLevel = confidenceLevelOf(response.confidence);

        const resolvedComplexity: QueryComplexity =
          response.complexity === "simple" || response.complexity === "complex"
            ? response.complexity
            : response.agenticTrace
              ? "complex"
              : "simple";

        const assistantMessage: ChatMessage = {
          id: `msg_${response.runId}`,
          role: "assistant",
          content: response.answer,
          citations: toCitations(response.runId, response.citations),
          confidence: response.confidence,
          confidenceLevel,
          explanation: response.explanation,
          abstained: Boolean(response.abstained),
          abstainReason: response.abstainReason,
          engagementId,
          includeGlobal: options?.includeGlobal ?? true,
          timestamp: new Date().toISOString(),
          complexity: resolvedComplexity,
          agenticTrace: response.agenticTrace
            ? { ...response.agenticTrace, complexity: resolvedComplexity }
            : undefined,
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to send message");
      } finally {
        setLoading(false);
      }
    },
    [engagementId]
  );

  /** Start a new conversation (the old one stays in the history list). */
  const clearMessages = useCallback(() => {
    setMessages([]);
    setError(null);
    threadIdRef.current = null;
    setThreadId(null);
  }, []);

  return {
    messages,
    loading,
    error,
    threadId,
    sendMessage,
    clearMessages,
    loadThread,
  };
}

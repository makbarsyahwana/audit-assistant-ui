export interface AgentStatus {
  enabled: boolean;
  reason?: string;
  authMode?: "subscription" | "api_key";
  model?: string;
}

/** A passage the agent found, referenced in its answer as [S#]. */
export interface AgentSource {
  ref: string;
  chunkId: string;
  documentId: string;
  engagementId?: string;
  documentTitle: string;
  sourceUrl?: string | null;
  pageNumber?: number | null;
  sectionPath?: string | null;
  snippet: string;
  score: number;
  retrievalType: string;
}

export interface AgentStep {
  id: string;
  tool: string;
  input: Record<string, unknown>;
  summary?: string;
  isError?: boolean;
}

export interface AgentSearch {
  query: string;
  mode: string;
  results: number;
}

export interface AgentTurn {
  id: string;
  question: string;
  /** Text streamed while the agent works (notes between searches, then the answer). */
  draft: string;
  answer?: string;
  steps: AgentStep[];
  citations: AgentSource[];
  status: "running" | "done" | "error" | "stopped";
  error?: string;
  costUsd?: number | null;
  turns?: number;
  durationMs?: number;
}

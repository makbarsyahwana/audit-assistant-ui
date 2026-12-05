export type RetrievalMode =
  | "vector"
  | "fulltext"
  | "graph"
  | "graph_vector"
  | "hybrid";

export type ConfidenceLevel = "high" | "medium" | "low";

export interface Citation {
  id: string;
  documentId: string;
  /** Engagement that owns this citation; matches GLOBAL_ENGAGEMENT_ID for shared-corpus hits. */
  engagementId?: string;
  documentTitle: string;
  /** Link to the official source (sourced legal documents only). */
  sourceUrl?: string;
  chunkId: string;
  pageNumber?: number;
  sectionPath?: string;
  snippet: string;
  score: number;
  retrievalType: RetrievalMode;
}

export type MessageRole = "user" | "assistant" | "system";

// Agentic loop types
export type QueryComplexity = "simple" | "complex";

export interface PlanningStep {
  action: string;
  reasoning: string;
  query: string;
  estimatedCompleteness: number;
  timestamp: string;
}

export interface CriticEvaluation {
  sufficient: boolean;
  groundednessScore: number;
  completenessScore: number;
  reason: string;
  nextAction: string;
}

export interface RlmIteration {
  iteration: number;
  code: string;
  stdoutMeta: string;
}

export interface AgenticTrace {
  complexity: QueryComplexity;
  agenticIterations: number;
  planningSteps: PlanningStep[];
  criticEvaluations: CriticEvaluation[];
  rlmIterations: number;
  rlmSubCalls: number;
  rlmTrace: RlmIteration[];
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  citations?: Citation[];
  confidence?: number;
  confidenceLevel?: ConfidenceLevel;
  explanation?: string;
  retrievalMode?: RetrievalMode;
  latencyMs?: number;
  timestamp: string;
  // Agentic RAG fields
  complexity?: QueryComplexity;
  agenticTrace?: AgenticTrace;
  /** True when the system withheld an answer because the documents don't support one. */
  abstained?: boolean;
  abstainReason?: AbstainReason;
  /** Scope the question was asked in, so the notice can suggest the right next step. */
  engagementId?: string;
  includeGlobal?: boolean;
}

/** Why an answer was withheld (mirrors the API's abstainReason). */
export type AbstainReason =
  | "no_chunks"
  | "llm_refused"
  | "no_citations_low_confidence"
  | "guardrail_blocked"
  | "circuit_open"
  | "low_confidence"
  // Recorded in the audit trail for failed requests (the chat shows the error)
  | "query_rejected"
  | "service_unavailable";

export interface ChatSession {
  id: string;
  engagementId: string;
  title?: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export type ChatAppMode = "audit" | "legal" | "compliance";

export interface QueryRequest {
  query: string;
  engagementId: string;
  mode?: ChatAppMode;
  sessionId?: string;
  entityId?: string;
  periodStart?: string;
  periodEnd?: string;
  docType?: string;
  retrievalMode?: RetrievalMode;
  forceDeepAnalysis?: boolean; // Force complex path even for simple queries
  /** When false, retrieval is scoped to this engagement only (no shared global corpus). Default true. */
  includeGlobal?: boolean;
}

export interface QueryResponse {
  messageId: string;
  content: string;
  citations: Citation[];
  confidence: number;
  confidenceLevel: ConfidenceLevel;
  explanation: string;
  retrievalMode: RetrievalMode;
  latencyMs: number;
  runId: string;
}

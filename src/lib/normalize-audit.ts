import type { AgentStep, AuditEventType, AuditTrailEntry, QueryLogEntry } from "@/types/admin";

/** Raw QueryLog row from GET /audit-trail/queries. */
export interface ApiQueryLog {
  id: string;
  userId: string;
  engagementId: string;
  queryText: string;
  retrievalMode?: string | null;
  responseText?: string | null;
  latencyMs?: number | null;
  runId?: string | null;
  agentSteps?: Array<{
    node: string;
    startedAt?: string;
    completedAt?: string;
    metadata?: Record<string, unknown>;
  }> | null;
  confidence?: number | null;
  abstained?: boolean;
  abstainReason?: string | null;
  createdAt: string;
  user?: { id: string; name?: string | null; email?: string | null } | null;
  engagement?: { id: string; name?: string | null } | null;
}

/** Raw AuditEvent row from GET /audit-trail/events. */
export interface ApiAuditEvent {
  id: string;
  userId?: string | null;
  engagementId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
  user?: { id: string; name?: string | null; email?: string | null } | null;
  engagement?: { id: string; name?: string | null } | null;
}

export interface Paginated<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

function stepFromApi(step: NonNullable<ApiQueryLog["agentSteps"]>[number]): AgentStep {
  const meta = step.metadata ?? {};
  const started = step.startedAt ? Date.parse(step.startedAt) : NaN;
  const completed = step.completedAt ? Date.parse(step.completedAt) : NaN;
  const status: AgentStep["status"] = meta.error ? "error" : meta.skipped ? "skipped" : "success";
  const detail =
    typeof meta.reason === "string"
      ? meta.reason
      : typeof meta.error === "string"
        ? meta.error
        : undefined;
  return {
    node: step.node,
    status,
    durationMs: Number.isFinite(started) && Number.isFinite(completed) ? completed - started : 0,
    detail,
  };
}

export function normalizeQueryLog(row: ApiQueryLog): QueryLogEntry {
  const steps = Array.isArray(row.agentSteps) ? row.agentSteps : [];
  const generateStep = steps.find((s) => s.node === "generate");
  const citationCount = Number(generateStep?.metadata?.citationCount ?? 0) || 0;
  return {
    id: row.id,
    userId: row.userId,
    userName: row.user?.name || row.user?.email || "Unknown user",
    engagementId: row.engagementId,
    engagementName: row.engagement?.name || row.engagementId,
    query: row.queryText,
    runId: row.runId || "",
    retrievalMode: row.retrievalMode || "auto",
    confidence: row.confidence ?? 0,
    latencyMs: row.latencyMs ?? 0,
    citationCount,
    agentSteps: steps.map(stepFromApi),
    timestamp: row.createdAt,
    abstained: Boolean(row.abstained),
    abstainReason: row.abstainReason || undefined,
    responseText: row.responseText || undefined,
  };
}

const KNOWN_EVENT_TYPES = new Set<AuditEventType>([
  "query",
  "retrieval",
  "document_upload",
  "document_delete",
  "engagement_create",
  "engagement_update",
  "finding_create",
  "workpaper_update",
  "evidence_pack_export",
  "user_login",
  "user_logout",
  "permission_change",
]);

/** Map API action names (e.g. "engagement.transition") onto the UI's event types. */
export function eventTypeFromAction(action: string): AuditEventType {
  const snake = action.replace(/\./g, "_") as AuditEventType;
  if (KNOWN_EVENT_TYPES.has(snake)) return snake;
  if (action.startsWith("engagement.")) return "engagement_update";
  if (action.startsWith("document.")) return "document_upload";
  return "other";
}

export function normalizeAuditEvent(row: ApiAuditEvent): AuditTrailEntry {
  const details = row.details ?? {};
  const transition =
    typeof details.from === "string" && typeof details.to === "string"
      ? ` ${details.from} → ${details.to}`
      : "";
  return {
    id: row.id,
    eventType: eventTypeFromAction(row.action),
    userId: row.userId || "",
    userName: row.user?.name || row.user?.email || "System",
    engagementId: row.engagementId || undefined,
    engagementName: row.engagement?.name || undefined,
    description: `${row.action}${transition}`,
    metadata: details,
    ipAddress: row.ipAddress || undefined,
    userAgent: row.userAgent || undefined,
    timestamp: row.createdAt,
  };
}

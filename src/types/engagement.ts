export type EngagementStatus =
  | "planning"
  | "active"
  | "closed"
  | "archived";

export interface EngagementMemberUser {
  id: string;
  name: string;
  email: string;
  role?: string;
}

export interface EngagementMember {
  id: string;
  userId: string;
  engagementId: string;
  role: string;
  joinedAt: string;
  /** May be absent on partial API payloads; always guard before access. */
  user?: EngagementMemberUser;
}

export interface EngagementStats {
  documentCount: number;
  /** Sum of the engagement's uploaded file sizes */
  totalSizeBytes?: number;
  queryCount?: number;
  findingCount?: number;
  /** Not computed by the API yet */
  coveragePercent?: number;
}

export interface Engagement {
  id: string;
  name: string;
  description?: string;
  mode?: "audit" | "legal" | "compliance";
  status: EngagementStatus;
  entityName?: string;
  entityId?: string;
  periodStart?: string;
  periodEnd?: string;
  framework?: string;
  jurisdiction?: string;
  members?: EngagementMember[];
  stats?: EngagementStats;
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
  archivedAt?: string;
  lastActivityAt?: string;
}

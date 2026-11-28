import type { ManagedUser, UserRole, UserStatus } from "@/types/admin";

const ROLES: UserRole[] = ["admin", "audit_manager", "auditor", "viewer"];
const STATUSES: UserStatus[] = ["active", "inactive", "locked"];

/** Map API / Prisma role strings to UI `UserRole` (lowercase snake). */
export function normalizeUserRole(role: string | undefined): UserRole {
  const key = (role ?? "auditor").toLowerCase().replace(/-/g, "_");
  return ROLES.includes(key as UserRole) ? (key as UserRole) : "auditor";
}

export function normalizeUserStatus(status: string | undefined): UserStatus {
  const key = (status ?? "active").toLowerCase();
  return STATUSES.includes(key as UserStatus) ? (key as UserStatus) : "active";
}

type ApiUserRow = {
  id: string;
  name: string;
  email: string;
  role?: string;
  status?: string;
  department?: string;
  ssoProvider?: string;
  lastLoginAt?: string | null;
  engagementCount?: number;
  createdAt: string;
  updatedAt: string;
};

export function normalizeManagedUser(raw: ApiUserRow): ManagedUser {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    role: normalizeUserRole(raw.role),
    status: normalizeUserStatus(raw.status),
    department: raw.department,
    ssoProvider: raw.ssoProvider,
    lastLoginAt: raw.lastLoginAt ?? undefined,
    engagementCount: raw.engagementCount ?? 0,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

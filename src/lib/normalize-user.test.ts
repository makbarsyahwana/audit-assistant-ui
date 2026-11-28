import { describe, expect, it } from "vitest";
import { normalizeManagedUser, normalizeUserRole, normalizeUserStatus } from "./normalize-user";

describe("normalize-user", () => {
  it("defaults missing status to active", () => {
    expect(normalizeUserStatus(undefined)).toBe("active");
  });

  it("maps API roles to lowercase keys", () => {
    expect(normalizeUserRole("ADMIN")).toBe("admin");
    expect(normalizeUserRole("AUDIT_MANAGER")).toBe("audit_manager");
  });

  it("fills defaults on partial API rows", () => {
    const user = normalizeManagedUser({
      id: "1",
      name: "Admin",
      email: "a@b.c",
      role: "admin",
      createdAt: "2026-01-01",
      updatedAt: "2026-01-01",
    });
    expect(user.status).toBe("active");
    expect(user.engagementCount).toBe(0);
  });
});

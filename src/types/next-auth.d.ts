import type { DefaultSession } from "next-auth";
import type { JWT as DefaultJWT } from "next-auth/jwt";

/**
 * UI-facing role union. Lowercase matches the wire format emitted by the API's
 * EnumLowercaseInterceptor (`src/common/interceptors/enum-lowercase.interceptor.ts`).
 * Backend-internal checks still use Prisma's uppercase `Role` enum.
 */
export type UserRole = "admin" | "audit_manager" | "auditor" | "viewer";

declare module "next-auth" {
  interface Session {
    accessToken?: string;
    user: {
      id: string;
      role: UserRole;
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    role: UserRole;
    accessToken: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id?: string;
    role?: UserRole;
    accessToken?: string;
  }
}

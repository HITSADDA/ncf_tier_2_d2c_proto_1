import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { LoginSchema } from "@ncf/shared-types";
import { z } from "zod";
import { getApiBase } from "@/lib/env";
import type { Role } from "@/lib/types";

/** What the API returns from POST /api/auth/verify-credentials. */
const verifyCredentialsResponseSchema = z.object({
  user: z.object({
    id: z.string(),
    email: z.string().email(),
    name: z.string().nullable(),
    mobile: z.string().nullable().optional(),
    role: z.enum(["SUPER_ADMIN", "STAFF", "CUSTOMER"]),
  }),
  apiAccessToken: z.string().min(1),
});

/**
 * The API sometimes wraps its payload (`{ data: {...} }`) or names the token
 * `token`/`accessToken`. Normalise those shapes before validating.
 */
function normaliseVerifyResponse(payload: unknown): unknown {
  if (payload === null || typeof payload !== "object") return payload;
  const record = payload as Record<string, unknown>;
  const inner =
    record.data !== null && typeof record.data === "object"
      ? (record.data as Record<string, unknown>)
      : record;
  const token =
    inner.apiAccessToken ?? inner.accessToken ?? inner.token ?? record.apiAccessToken;
  return { user: inner.user, apiAccessToken: token };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      name: "Admin credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = LoginSchema.safeParse({
          ...credentials,
          requireAdminPanelAccess: true,
        });
        if (!parsed.success) return null;

        const response = await fetch(`${getApiBase()}/api/auth/verify-credentials`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: parsed.data.email,
            password: parsed.data.password,
            requireAdminPanelAccess: true,
          }),
        });
        if (!response.ok) return null;

        const verified = verifyCredentialsResponseSchema.safeParse(
          normaliseVerifyResponse(await response.json()),
        );
        if (!verified.success) return null;

        const { user, apiAccessToken } = verified.data;
        // Only staff roles may use the admin panel, even if the API verified
        // the password. CUSTOMER accounts are rejected here, not by the UI.
        if (user.role !== "SUPER_ADMIN" && user.role !== "STAFF") return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name ?? user.email,
          role: user.role as Role,
          apiAccessToken,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.apiAccessToken = user.apiAccessToken;
      }
      return token;
    },
    async session({ session, token }) {
      if (token.id) session.user.id = token.id;
      if (token.role) session.user.role = token.role;
      if (token.apiAccessToken) session.apiAccessToken = token.apiAccessToken;
      return session;
    },
  },
});

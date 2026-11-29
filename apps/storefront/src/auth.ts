import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import type { Role } from "@ncf/shared-types";
import { API_BASE } from "./lib/api";

declare module "next-auth" {
  interface Session {
    apiAccessToken?: string;
    user: { id?: string; role?: Role } & DefaultSession["user"];
  }
  interface User {
    apiAccessToken?: string;
    role?: Role;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    apiAccessToken?: string;
    role?: Role;
    id?: string;
  }
}

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  name: z.string().optional(),
  mode: z.enum(["login", "register"]).optional().default("login"),
});

interface AuthApiUser {
  id: string;
  name?: string;
  email: string;
  role?: Role;
  accessToken?: string;
  token?: string;
}

function normalizeAuthUser(json: unknown): AuthApiUser | null {
  if (!json || typeof json !== "object") return null;
  const record = json as Record<string, unknown>;
  const nested =
    record.user && typeof record.user === "object"
      ? (record.user as Record<string, unknown>)
      : record;
  const id = nested.id ?? nested.userId;
  const email = nested.email;
  if (typeof id !== "string" || typeof email !== "string") return null;
  const accessToken =
    (typeof record.accessToken === "string" ? record.accessToken : undefined) ??
    (typeof record.token === "string" ? record.token : undefined) ??
    (typeof nested.accessToken === "string" ? nested.accessToken : undefined) ??
    (typeof nested.token === "string" ? nested.token : undefined);
  return {
    id,
    name: typeof nested.name === "string" ? nested.name : undefined,
    email,
    role: typeof nested.role === "string" ? (nested.role as Role) : undefined,
    accessToken,
  };
}

async function callAuthEndpoint(
  path: "/api/auth/verify-credentials" | "/api/auth/register",
  body: Record<string, string>,
): Promise<AuthApiUser | null> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) return null;
  return normalizeAuthUser(await res.json());
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        name: { label: "Name", type: "text" },
        mode: { label: "Mode", type: "text" },
      },
      authorize: async (credentials) => {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const { email, password, name, mode } = parsed.data;
        const user =
          mode === "register"
            ? await callAuthEndpoint("/api/auth/register", {
                name: name ?? "",
                email,
                password,
              })
            : await callAuthEndpoint("/api/auth/verify-credentials", {
                email,
                password,
              });
        if (!user) return null;
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          apiAccessToken: user.accessToken,
        };
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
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

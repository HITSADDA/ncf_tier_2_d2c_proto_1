import type { DefaultSession } from "next-auth";
import "next-auth/jwt";
import type { Role } from "@/lib/types";

declare module "next-auth" {
  interface User {
    role: Role;
    apiAccessToken: string;
  }

  interface Session {
    /** JWT access token for the API, issued at sign-in. Server use only. */
    apiAccessToken?: string;
    user: {
      id: string;
      role: Role;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: Role;
    apiAccessToken?: string;
  }
}

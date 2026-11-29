/**
 * API base URL. Kept in its own module with no imports so both `auth.ts`
 * (Auth.js credentials verification) and `lib/api.ts` (authenticated
 * server-side fetch) can use it without a circular import.
 */
export function getApiBase(): string {
  return (
    process.env.INTERNAL_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:4000"
  );
}

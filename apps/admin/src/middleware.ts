import { auth } from "@/auth";

/**
 * Protects every admin route. Only the sign-in page and the Auth.js API
 * routes are public; everything else redirects unauthenticated visitors to
 * /login, and signed-in users visiting /login are sent to the dashboard.
 */
export default auth((req) => {
  const isLoggedIn = Boolean(req.auth);
  const { pathname } = req.nextUrl;

  if (pathname === "/login") {
    if (isLoggedIn) return Response.redirect(new URL("/", req.url));
    return;
  }

  if (!isLoggedIn) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return Response.redirect(loginUrl);
  }
});

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};

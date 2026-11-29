import { auth } from "@/auth";

export default auth((req) => {
  const isAuthenticated = Boolean(req.auth?.user);
  const protectedPaths = ["/checkout", "/orders"];
  const isProtected = protectedPaths.some(
    (path) =>
      req.nextUrl.pathname === path ||
      req.nextUrl.pathname.startsWith(`${path}/`),
  );
  if (isProtected && !isAuthenticated) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return Response.redirect(loginUrl);
  }
  return undefined;
});

export const config = {
  matcher: ["/checkout/:path*", "/orders/:path*"],
};

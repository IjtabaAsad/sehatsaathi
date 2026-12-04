import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_EXACT_OR_PREFIX = ["/dashboard", "/onboarding"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const caregiverId = request.cookies.get("sehat_caregiver_id")?.value?.trim();

  if (pathname === "/auth" && caregiverId) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const isProtected =
    PROTECTED_EXACT_OR_PREFIX.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    ) || pathname === "/brief";

  if (isProtected && !caregiverId) {
    const authUrl = new URL("/auth", request.url);
    authUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(authUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/auth", "/dashboard/:path*", "/onboarding/:path*", "/brief"],
};

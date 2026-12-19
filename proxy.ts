import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * proxy.ts (Pengganti middleware.ts di Next.js 16)
 * Hanya memeriksa keberadaan cookie secara optimistik (BUKAN keabsahan sesi).
 * Pengamanan sebenarnya ditegakkan di DAL, Server Action, dan Route Handler.
 */
export async function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/masuk", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dasbor/:path*", "/admin/:path*"],
};

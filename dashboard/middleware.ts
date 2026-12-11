import { NextRequest, NextResponse } from "next/server"

// Opt-in auth gate for the dashboard's API routes, which expose local agent
// memory/session data. If DASHBOARD_TOKEN is set, every /api/* request must
// present it (Bearer header or `dash_token` cookie). Unset => localhost-only dev
// behaviour is preserved. Set it whenever the dashboard is reachable off-host.
const TOKEN = process.env.DASHBOARD_TOKEN || ""

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// Blocks DNS rebinding: a hostile site resolving its own name to 127.0.0.1 still sends its own Host.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i

export function middleware(req: NextRequest) {
  if (!LOCAL_HOST.test(req.headers.get("host") || "")) {
    return NextResponse.json({ error: "Forbidden host" }, { status: 403 })
  }
  // Pages read memory files server-side too, so the Host check covers them; the token gate stays on /api only.
  if (!TOKEN || !req.nextUrl.pathname.startsWith("/api/")) return NextResponse.next()

  const auth = req.headers.get("authorization") || ""
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7) : ""
  const cookie = req.cookies.get("dash_token")?.value || ""
  const presented = bearer || cookie

  if (!presented || !timingSafeEqual(presented, TOKEN)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}

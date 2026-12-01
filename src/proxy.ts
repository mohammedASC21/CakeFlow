import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getStaffAccess } from "@/lib/auth/authorization";
import type { Database } from "@/lib/supabase/database.types";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    if (request.nextUrl.pathname === "/login") return response;
    return new NextResponse("Authentication is not configured.", { status: 503 });
  }
  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const access = await getStaffAccess(supabase);
  if (request.nextUrl.pathname === "/login" || access.status === "authorized") return response;

  const isApi = request.nextUrl.pathname === "/api" || request.nextUrl.pathname.startsWith("/api/");
  let result: NextResponse;
  if (access.status === "unavailable") {
    result = new NextResponse("Unable to verify access. Please try again later.", { status: 503 });
  } else if (isApi) {
    result = NextResponse.json({ error: access.status === "forbidden" ? "Staff access required" : "Authentication required" }, { status: access.status === "forbidden" ? 403 : 401 });
  } else {
    const login = new URL("/login", request.url);
    if (access.status === "forbidden") login.searchParams.set("reason", "staff");
    result = NextResponse.redirect(login);
  }
  // Preserve refreshed or cleared cookies even when returning a redirect or error.
  response.cookies.getAll().forEach(cookie => result.cookies.set(cookie));
  return result;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

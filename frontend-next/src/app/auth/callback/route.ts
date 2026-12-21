import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  if (!code) {
    return NextResponse.json(
      { error: "The authentication callback did not include a code." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.json(
      { error: "The authentication callback could not be completed." },
      { status: 400 },
    );
  }

  const requestedPath = request.nextUrl.searchParams.get("next") ?? "/";
  if (!requestedPath.startsWith("/") || requestedPath.startsWith("//")) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const redirectUrl = new URL(requestedPath, request.url);

  if (redirectUrl.origin !== request.nextUrl.origin) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.redirect(redirectUrl);
}

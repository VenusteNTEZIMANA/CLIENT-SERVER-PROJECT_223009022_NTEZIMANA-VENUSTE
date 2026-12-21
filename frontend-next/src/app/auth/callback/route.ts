import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { verifyDjangoAccessToken } from "@/lib/auth/django";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const EMAIL_OTP_TYPES: readonly EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

function getSafeNextPath(request: NextRequest): string {
  const requestedPath = request.nextUrl.searchParams.get("next");
  if (
    !requestedPath ||
    !requestedPath.startsWith("/") ||
    requestedPath.startsWith("//")
  ) {
    return "/";
  }

  const target = new URL(requestedPath, request.nextUrl.origin);
  if (target.origin !== request.nextUrl.origin) return "/";

  return `${target.pathname}${target.search}${target.hash}`;
}

function getFailurePath(nextPath: string): string {
  const target = new URL(nextPath, "http://localhost");
  if (target.pathname === "/auth/reset-password") {
    target.searchParams.set("recovery_error", "invalid_link");
    return `${target.pathname}${target.search}${target.hash}`;
  }

  return "/?auth=login&callback_error=confirmation";
}

function getSuccessPath(nextPath: string): string {
  const target = new URL(nextPath, "http://localhost");
  if (target.pathname === "/auth/reset-password") {
    target.searchParams.delete("recovery_error");
    target.searchParams.set("recovery", "1");
    return `${target.pathname}${target.search}${target.hash}`;
  }

  return nextPath;
}

export async function GET(request: NextRequest) {
  const nextPath = getSafeNextPath(request);
  const searchParams = request.nextUrl.searchParams;
  const providerError =
    searchParams.has("error") || searchParams.has("error_code");
  if (providerError) {
    redirect(getFailurePath(nextPath));
  }

  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const requestedType = searchParams.get("type");
  const otpType =
    requestedType &&
    EMAIL_OTP_TYPES.includes(requestedType as EmailOtpType)
      ? (requestedType as EmailOtpType)
      : null;
  if (!code && !(tokenHash && otpType)) {
    redirect(getFailurePath(nextPath));
  }

  const isResetCallback =
    new URL(nextPath, request.nextUrl.origin).pathname ===
    "/auth/reset-password";
  if (isResetCallback && otpType && otpType !== "recovery") {
    redirect(getFailurePath(nextPath));
  }

  let sessionEstablished = false;
  let accessToken: string | null = null;

  try {
    const supabase = await createSupabaseServerClient();

    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      sessionEstablished = !error && Boolean(data.session);
      accessToken = data.session?.access_token ?? null;
    }

    if (!sessionEstablished && tokenHash && otpType) {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: otpType,
      });
      sessionEstablished = !error && Boolean(data.session);
      accessToken = data.session?.access_token ?? null;
    }

    if (sessionEstablished && nextPath === "/dashboard") {
      if (!accessToken) {
        sessionEstablished = false;
      } else {
        try {
          await verifyDjangoAccessToken(accessToken);
        } catch {
          await supabase.auth.signOut();
          sessionEstablished = false;
        }
      }
    }
  } catch {
    console.error("Authentication callback processing failed.");
    sessionEstablished = false;
  }

  if (!sessionEstablished) {
    redirect(getFailurePath(nextPath));
  }

  redirect(getSuccessPath(nextPath));
}

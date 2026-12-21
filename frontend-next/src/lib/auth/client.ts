"use client";

import type { User } from "@supabase/supabase-js";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { verifyDjangoAccessToken } from "@/lib/auth/django";

export interface EmailPasswordCredentials {
  email: string;
  password: string;
}

async function verifyAndClearOnFailure(
  supabase: ReturnType<typeof createSupabaseBrowserClient>,
  accessToken: string,
): Promise<void> {
  try {
    await verifyDjangoAccessToken(accessToken);
  } catch (error) {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      const message =
        error instanceof Error ? error.message : "Backend authentication failed.";
      throw new Error(`${message} The unverified session could not be cleared.`);
    }
    throw error;
  }
}

export async function signUpWithEmail({
  email,
  password,
}: EmailPasswordCredentials) {
  const supabase = createSupabaseBrowserClient();
  const emailRedirectTo = new URL(
    "/auth/callback",
    window.location.origin,
  );
  emailRedirectTo.searchParams.set("next", "/dashboard");
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: emailRedirectTo.toString() },
  });

  if (error) throw error;
  if (data.session) {
    await verifyAndClearOnFailure(supabase, data.session.access_token);
  }
  return data;
}

export async function signInWithEmail({
  email,
  password,
}: EmailPasswordCredentials) {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) throw error;
  if (!data.session) {
    throw new Error("Login session was not created.");
  }
  await verifyAndClearOnFailure(supabase, data.session.access_token);
  return data;
}

export async function signOut(): Promise<void> {
  const { error } = await createSupabaseBrowserClient().auth.signOut();
  if (error) throw error;
}

export async function getCurrentUser(): Promise<User | null> {
  const auth = createSupabaseBrowserClient().auth;
  const {
    data: { session },
    error: sessionError,
  } = await auth.getSession();

  if (sessionError) throw sessionError;
  if (!session) return null;

  const { data, error } = await auth.getUser();
  if (error) throw error;
  return data.user;
}

export async function getAccessToken(): Promise<string | null> {
  const { data, error } =
    await createSupabaseBrowserClient().auth.getSession();

  if (error) throw error;
  return data.session?.access_token ?? null;
}

export async function requestPasswordReset(email: string): Promise<void> {
  const redirectTo = new URL("/auth/callback", window.location.origin);
  redirectTo.searchParams.set("next", "/auth/reset-password");

  try {
    const { error } =
      await createSupabaseBrowserClient().auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: redirectTo.toString() },
      );

    if (error) throw error;
  } catch {
    throw new Error(
      "We couldn’t send a password reset email. Please try again.",
    );
  }
}

export async function updatePassword(password: string): Promise<User> {
  try {
    const { data, error } =
      await createSupabaseBrowserClient().auth.updateUser({ password });

    if (error) throw error;
    return data.user;
  } catch {
    throw new Error(
      "We couldn’t update your password. Your recovery link may have expired; request a new one and try again.",
    );
  }
}

"use client";

import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseEnvironment } from "./env";

export function createSupabaseBrowserClient() {
  const { url, anonKey } = getSupabaseEnvironment();
  return createBrowserClient(url, anonKey);
}

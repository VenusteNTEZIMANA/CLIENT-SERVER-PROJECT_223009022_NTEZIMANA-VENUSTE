import "server-only";

import type { User } from "@supabase/supabase-js";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getCurrentUser(): Promise<User | null> {
  const { data, error } = await (
    await createSupabaseServerClient()
  ).auth.getUser();

  if (error) throw error;
  return data.user;
}

import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { getCurrentUser } from "@/lib/auth/server";

import styles from "@/components/dashboard/dashboard.module.css";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  let user: User | null;
  try {
    user = await getCurrentUser();
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith("Supabase is not configured.")
    ) {
      return (
        <main className={styles.setupPage} role="alert">
          <section className={styles.setupCard}>
            <span className={styles.errorIcon}>!</span>
            <h1>Dashboard setup required</h1>
            <p>
              Configure NEXT_PUBLIC_SUPABASE_URL and
              NEXT_PUBLIC_SUPABASE_ANON_KEY in your local environment before
              signing in.
            </p>
            <Link href="/?auth=login">Go to sign in</Link>
          </section>
        </main>
      );
    }
    throw error;
  }

  if (!user) {
    redirect("/?auth=login&next=%2Fdashboard");
  }

  const fullName = user.user_metadata.full_name;
  const userName =
    typeof fullName === "string" && fullName.trim()
      ? fullName
      : (user.email?.split("@")[0] ?? "there");

  return (
    <DashboardShell
      userEmail={user.email ?? ""}
      userName={userName}
    />
  );
}

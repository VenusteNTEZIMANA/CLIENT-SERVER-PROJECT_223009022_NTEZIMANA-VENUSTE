import type { Metadata } from "next";

import AuthPage from "@/components/auth/auth-page";

export const metadata: Metadata = {
  title: "Sign in | HabitFlow",
  description: "Sign in to your HabitFlow account.",
};

export default function LoginPage() {
  return <AuthPage mode="login" />;
}

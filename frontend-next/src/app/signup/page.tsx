import type { Metadata } from "next";

import AuthPage from "@/components/auth/auth-page";

export const metadata: Metadata = {
  title: "Create account | HabitFlow",
  description: "Create your HabitFlow account and start building better habits.",
};

export default function SignupPage() {
  return <AuthPage mode="signup" />;
}

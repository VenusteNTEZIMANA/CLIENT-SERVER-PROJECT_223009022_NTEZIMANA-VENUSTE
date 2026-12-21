import type { Metadata } from "next";

import AuthPage from "@/components/auth/auth-page";

export const metadata: Metadata = {
  title: "Reset password | HabitFlow",
  description: "Request a secure password reset link for HabitFlow.",
};

export default function ForgotPasswordPage() {
  return <AuthPage mode="forgot-password" />;
}

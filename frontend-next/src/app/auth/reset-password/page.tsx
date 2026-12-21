import type { Metadata } from "next";

import AuthPage from "@/components/auth/auth-page";

export const metadata: Metadata = {
  title: "Choose a new password | HabitFlow",
  description: "Set a new password for your HabitFlow account.",
};

export default function ResetPasswordPage() {
  return <AuthPage mode="reset-password" />;
}

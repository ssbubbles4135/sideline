import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth/forms";
import { AuthShell } from "@/components/auth/shell";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return <AuthShell title="Reset your password"><ForgotForm /></AuthShell>;
}

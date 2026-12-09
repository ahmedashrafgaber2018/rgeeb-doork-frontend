"use client";

import { AuthLayout, ForgotPasswordForm } from "@ahmedashrafgaber2018/ui";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";

export default function ForgotPasswordPage() {
  const { forgotPassword } = useAuth();

  return (
    <AuthLayout product="doork">
      <ForgotPasswordForm LinkComponent={Link} backHref="/login" onSubmit={forgotPassword} />
    </AuthLayout>
  );
}

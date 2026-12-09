"use client";

import { AuthLayout, ForgotPasswordForm } from "@ahmedashrafgaber2018/ui";
import Link from "next/link";
import { env } from "@/lib/env";

export default function ForgotPasswordPage() {
  return (
    <AuthLayout product="doork">
      <ForgotPasswordForm
        LinkComponent={Link}
        backHref="/login"
        onSubmit={async () => ({
          status: "error",
          message: `Connect password reset via ${env.authApiUrl || "NEXT_PUBLIC_AUTH_API_URL"} in Phase D1.`,
        })}
      />
    </AuthLayout>
  );
}

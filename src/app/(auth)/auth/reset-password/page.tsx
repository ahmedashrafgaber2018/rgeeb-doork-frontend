"use client";

import { AuthLayout, ResetPasswordForm } from "@ahmedashrafgaber2018/ui";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { env } from "@/lib/env";

function ResetPasswordInner() {
  const params = useSearchParams();
  return (
    <ResetPasswordForm
      LinkComponent={Link}
      token={params.get("token") ?? ""}
      email={params.get("email") ?? ""}
      signInHref="/login"
      onSubmit={async () => ({
        status: "error",
        message: `Connect reset password via ${env.authApiUrl || "NEXT_PUBLIC_AUTH_API_URL"} in Phase D1.`,
      })}
    />
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout product="doork">
      <React.Suspense>
        <ResetPasswordInner />
      </React.Suspense>
    </AuthLayout>
  );
}

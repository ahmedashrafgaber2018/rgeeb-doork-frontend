"use client";

import { AuthLayout, ResetPasswordForm } from "@ahmedashrafgaber2018/ui";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { useAuth } from "@/contexts/AuthContext";

function ResetPasswordInner() {
  const params = useSearchParams();
  const { resetPassword } = useAuth();
  return (
    <ResetPasswordForm
      LinkComponent={Link}
      token={params.get("token") ?? ""}
      email={params.get("email") ?? ""}
      signInHref="/login"
      onSubmit={resetPassword}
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

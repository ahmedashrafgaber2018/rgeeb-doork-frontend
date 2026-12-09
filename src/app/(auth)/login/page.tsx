"use client";

import { AuthLayout, LoginForm } from "@ahmedashrafgaber2018/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { env } from "@/lib/env";

export default function LoginPage() {
  const router = useRouter();

  return (
    <AuthLayout product="doork">
      <LoginForm
        LinkComponent={Link}
        onSubmit={async () => ({
          status: "error",
          message: `Connect login via main auth backend (${env.authApiUrl || "NEXT_PUBLIC_AUTH_API_URL"}) in Phase D1.`,
        })}
        onSuccess={() => router.push("/dashboard")}
        forgotPasswordHref="/forgot-password"
        hubContactUrl={`${env.hubUrl}/contact`}
      />
    </AuthLayout>
  );
}

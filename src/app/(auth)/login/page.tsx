"use client";

import { AuthLayout, LoginForm } from "@ahmedashrafgaber2018/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { env } from "@/lib/env";

export default function LoginPage() {
  const router = useRouter();
  const { login, verify2fa } = useAuth();

  return (
    <AuthLayout product="doork">
      <LoginForm
        LinkComponent={Link}
        onSubmit={login}
        onVerify2fa={verify2fa}
        onSuccess={() => router.push("/dashboard")}
        forgotPasswordHref="/forgot-password"
        hubContactUrl={`${env.hubUrl}/contact`}
      />
    </AuthLayout>
  );
}

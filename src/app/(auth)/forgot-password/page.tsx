"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Mail } from "lucide-react";
import { requestPasswordResetAction } from "@/app/(auth)/password-actions";
import { AuthCard } from "@/components/auth/AuthCard";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(requestPasswordResetAction, undefined);

  return (
    <AuthCard title="Reset your password" subtitle="We'll email you a secure reset link">
      <form action={action} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
            <input id="email" name="email" type="email" required className="input pl-9" placeholder="you@example.com" />
          </div>
        </div>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        {state?.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
        <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Sending..." : "Send reset link"}</button>
      </form>
      <p className="mt-5 text-center text-sm text-cocoa-500">
        <Link href="/login" className="font-semibold text-cocoa-700 hover:underline">Back to login</Link>
      </p>
    </AuthCard>
  );
}

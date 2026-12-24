"use client";

import Link from "next/link";
import { useActionState } from "react";
import { updatePasswordAction } from "@/app/(auth)/password-actions";
import { AuthCard } from "@/components/auth/AuthCard";

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState(updatePasswordAction, undefined);
  return (
    <AuthCard title="Set a new password" subtitle="Choose a strong password for your account">
      <form action={action} className="space-y-4">
        <div>
          <label className="label" htmlFor="password">New password</label>
          <input id="password" name="password" type="password" required minLength={6} autoComplete="new-password" className="input" placeholder="At least 6 characters" />
        </div>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        {state?.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
        <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Updating..." : "Update password"}</button>
      </form>
      <p className="mt-5 text-center text-sm text-cocoa-500">
        <Link href="/login" className="font-semibold text-cocoa-700 hover:underline">Back to login</Link>
      </p>
    </AuthCard>
  );
}

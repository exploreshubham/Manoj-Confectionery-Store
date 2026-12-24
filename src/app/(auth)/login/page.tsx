"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Lock, Mail } from "lucide-react";
import { loginAction } from "@/app/(auth)/actions";
import { AuthCard } from "@/components/auth/AuthCard";

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, undefined);

  return (
    <AuthCard title="Welcome back" subtitle="Log in to your Manoj Confectionery account">
      <form action={action} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
            <input id="email" name="email" type="email" required autoComplete="email" className="input pl-9" placeholder="you@example.com" />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">Password</label>
            <Link href="/forgot-password" className="text-xs font-medium text-cocoa-600 hover:text-cocoa-800">Forgot password?</Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
            <input id="password" name="password" type="password" required autoComplete="current-password" className="input pl-9" placeholder="••••••••" />
          </div>
        </div>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        {state?.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
        <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Logging in..." : "Log in"}</button>
      </form>
      <p className="mt-5 text-center text-sm text-cocoa-500">
        New here? <Link href="/register" className="font-semibold text-cocoa-700 hover:underline">Create an account</Link>
      </p>
    </AuthCard>
  );
}

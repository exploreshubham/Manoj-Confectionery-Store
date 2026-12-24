"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Lock, Mail, Phone, User } from "lucide-react";
import { registerAction } from "@/app/(auth)/actions";
import { AuthCard } from "@/components/auth/AuthCard";

export default function RegisterPage() {
  const [state, action, pending] = useActionState(registerAction, undefined);

  return (
    <AuthCard title="Create your account" subtitle="Order online and pick up from the store">
      <form action={action} className="space-y-4">
        <div>
          <label className="label" htmlFor="full_name">Full name</label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
            <input id="full_name" name="full_name" required autoComplete="name" className="input pl-9" placeholder="Your name" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="mobile">Mobile number</label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
            <input id="mobile" name="mobile" required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} autoComplete="tel" className="input pl-9" placeholder="10-digit mobile number" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
            <input id="email" name="email" type="email" required autoComplete="email" className="input pl-9" placeholder="you@example.com" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
            <input id="password" name="password" type="password" required minLength={6} autoComplete="new-password" className="input pl-9" placeholder="At least 6 characters" />
          </div>
        </div>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        {state?.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
        <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Creating account..." : "Create account"}</button>
      </form>
      <p className="mt-5 text-center text-sm text-cocoa-500">
        Already have an account? <Link href="/login" className="font-semibold text-cocoa-700 hover:underline">Log in</Link>
      </p>
    </AuthCard>
  );
}

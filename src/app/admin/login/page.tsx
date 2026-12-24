"use client";

import { useActionState } from "react";
import { Lock, Mail } from "lucide-react";
import { adminLoginAction } from "./actions";

export default function AdminLoginPage() {
  const [state, action, pending] = useActionState(adminLoginAction, undefined);

  return (
    <main className="flex min-h-screen items-center justify-center bg-cocoa-900 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        <div className="text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-cocoa-800 font-display text-xl font-bold text-gold-400">M</span>
          <h1 className="mt-4 font-display text-2xl font-bold text-cocoa-900">Vendor Dashboard</h1>
          <p className="mt-1 text-sm text-cocoa-500">Manoj Confectionery Store — admin access only</p>
        </div>
        <form action={action} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="email">Admin email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
              <input id="email" name="email" type="email" required className="input pl-9" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-400" />
              <input id="password" name="password" type="password" required className="input pl-9" />
            </div>
          </div>
          {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
          <button disabled={pending} className="btn-primary w-full">{pending ? "Signing in..." : "Sign in"}</button>
        </form>
        <p className="mt-5 text-center text-xs text-cocoa-400">Create admin users from Supabase SQL — see README.</p>
      </div>
    </main>
  );
}

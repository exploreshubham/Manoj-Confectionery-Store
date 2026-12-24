"use client";

import { useActionState } from "react";
import { saveProfileAction } from "@/app/account/actions";

interface ProfileProps {
  profile: { full_name: string; mobile: string | null; address: string | null; city: string | null; pincode: string | null };
  email: string | null;
}

export function ProfileForm({ profile, email }: ProfileProps) {
  const [state, action, pending] = useActionState(saveProfileAction, undefined);
  return (
    <form action={action} className="card space-y-4 p-6">
      <h2 className="font-semibold text-cocoa-900">Personal details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="full_name">Full name</label>
          <input id="full_name" name="full_name" required defaultValue={profile.full_name} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="mobile">Mobile number</label>
          <input id="mobile" name="mobile" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} defaultValue={profile.mobile ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" value={email ?? ""} disabled className="input" />
        </div>
        <div>
          <label className="label" htmlFor="pincode">PIN code</label>
          <input id="pincode" name="pincode" inputMode="numeric" pattern="\d{6}" maxLength={6} defaultValue={profile.pincode ?? ""} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="address">Address</label>
          <textarea id="address" name="address" rows={2} defaultValue={profile.address ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="city">City</label>
          <input id="city" name="city" defaultValue={profile.city ?? ""} className="input" />
        </div>
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
      <button disabled={pending} className="btn-primary">{pending ? "Saving..." : "Save changes"}</button>
    </form>
  );
}

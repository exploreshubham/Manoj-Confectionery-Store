"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type PasswordState = { error?: string; success?: string } | undefined;

export async function requestPasswordResetAction(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const email = z.string().trim().email().safeParse(formData.get("email"));
  if (!email.success) return { error: "Enter a valid email" };

  const supabase = await createSupabaseServerClient();
  // Always return the same message so attackers cannot probe which emails exist.
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback?next=/reset-password`,
  });
  return { success: "If that email is registered, a reset link is on its way." };
}

export async function updatePasswordAction(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const password = z.string().min(6, "Password must be at least 6 characters").safeParse(formData.get("password"));
  if (!password.success) return { error: password.error.issues[0].message };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return { error: "Reset link expired or invalid. Please request a new one." };
  return { success: "Password updated. You can now log in." };
}

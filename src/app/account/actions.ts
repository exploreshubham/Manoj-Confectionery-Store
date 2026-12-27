// "use server";

// import { revalidatePath } from "next/cache";
// import { z } from "zod";
// import { createSupabaseServerClient } from "@/lib/supabase/server";

// const schema = z.object({
//   full_name: z.string().trim().min(2, "Enter your full name").max(100),
//   mobile: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number").or(z.literal("")),
//   address: z.string().trim().max(300).optional().nullable(),
//   city: z.string().trim().max(60).optional().nullable(),
//   pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code").or(z.literal("")),
// });

// export type ProfileState = { error?: string; success?: string } | undefined;

// export async function saveProfileAction(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
//   const parsed = schema.safeParse({
//     full_name: formData.get("full_name"),
//     mobile: formData.get("mobile") ?? "",
//     address: (formData.get("address") as string) || null,
//     city: (formData.get("city") as string) || null,
//     pincode: formData.get("pincode") ?? "",
//   });
//   if (!parsed.success) return { error: parsed.error.issues[0].message };

//   const supabase = await createSupabaseServerClient();
//   const { data: { user } } = await supabase.auth.getUser();
//   if (!user) return { error: "Please log in again" };

//   const { error } = await supabase
//     .from("customers")
//     .update({
//       full_name: parsed.data.full_name,
//       mobile: parsed.data.mobile || null,
//       address: parsed.data.address,
//       city: parsed.data.city,
//       pincode: parsed.data.pincode || null,
//     })
//     .eq("id", user.id);
//   if (error) return { error: "Could not save your profile" };
//   revalidatePath("/account");
//   return { success: "Profile saved" };
// }


"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(100),

  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number")
    .or(z.literal("")),

  address: z.string().trim().max(300).optional().nullable(),

  city: z.string().trim().max(60).optional().nullable(),

  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter a valid 6-digit PIN code")
    .or(z.literal("")),
});

export type ProfileState = {
  error?: string;
  success?: string;
} | undefined;

export async function saveProfileAction(
  _prev: ProfileState,
  formData: FormData
): Promise<ProfileState> {

  // Step 1: Validate form data
  const parsed = schema.safeParse({
    full_name: formData.get("full_name"),
    mobile: formData.get("mobile") ?? "",
    address: (formData.get("address") as string) || null,
    city: (formData.get("city") as string) || null,
    pincode: formData.get("pincode") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0].message,
    };
  }

  // Step 2: Connect Supabase
  const supabase = await createSupabaseServerClient();

  // Step 3: Verify logged-in user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    console.error("PROFILE AUTH ERROR:", authError);

    return {
      error: "Please log in again",
    };
  }

  // Step 4: Update customer profile
  const { data, error } = await supabase
    .from("customers")
    .update({
      full_name: parsed.data.full_name,
      mobile: parsed.data.mobile || null,
      address: parsed.data.address,
      city: parsed.data.city,
      pincode: parsed.data.pincode || null,
    })
    .eq("id", user.id)
    .select("id");

  // Step 5: Show actual database error
  if (error) {
    console.error("PROFILE DATABASE ERROR:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    return {
      error: "Could not save your profile",
    };
  }

  // Step 6: Check whether a customer record was updated
  if (!data || data.length === 0) {
    console.error(
      "PROFILE ERROR: No customer record found for user ID:",
      user.id
    );

    return {
      error: "Customer profile not found. Please contact support.",
    };
  }

  // Step 7: Refresh account page
  revalidatePath("/account");

  return {
    success: "Profile saved successfully!",
  };
}
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getStaffAccess } from "@/lib/auth/authorization";

const credentials = z.object({ email: z.string().trim().email(), password: z.string().min(1) });
export type LoginState = { error?: string; fieldErrors?: { email?: string; password?: string } };

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = credentials.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) {
    const errors = z.flattenError(parsed.error).fieldErrors;
    return { fieldErrors: { email: errors.email ? "Enter a valid email address." : undefined, password: errors.password ? "Enter your password." : undefined } };
  }
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) {
      if (error.status === 400 || error.status === 401 || error.status === 422) return { error: "Unable to sign in. Check your email and password and try again." };
      return { error: "Sign-in is temporarily unavailable. Please try again." };
    }
    const access = await getStaffAccess(supabase);
    if (access.status !== "authorized") {
      if (access.status === "forbidden") {
        await supabase.auth.signOut({ scope: "local" });
        return { error: "This account does not have staff access. Contact your bakery administrator." };
      }
      return { error: "Unable to verify staff access. Please try again." };
    }
  } catch {
    return { error: "Sign-in is temporarily unavailable. Please try again." };
  }
  redirect("/");
}

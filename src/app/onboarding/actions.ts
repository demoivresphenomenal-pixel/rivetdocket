"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const schema = z.object({ name: z.string().trim().min(2).max(160), registrationNumber: z.string().trim().max(80).optional() });

export async function createOrganisation(formData: FormData) {
  const parsed = schema.safeParse({ name: formData.get("name"), registrationNumber: formData.get("registration_number") || undefined });
  if (!parsed.success) redirect("/onboarding?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("create_organization", { org_name: parsed.data.name });
  if (error || !data) redirect("/onboarding?error=failed");
  if (parsed.data.registrationNumber) {
    await supabase.from("organizations").update({ registration_number: parsed.data.registrationNumber }).eq("id", data);
  }
  redirect("/dashboard");
}

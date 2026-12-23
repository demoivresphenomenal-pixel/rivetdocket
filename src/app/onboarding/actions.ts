"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { withAuthenticatedUser } from "@/lib/db/authenticated";
import { ensureProfile } from "@/lib/db/profile";

const schema = z.object({
  name: z.string().trim().min(2).max(160),
  registrationNumber: z.string().trim().max(80).optional(),
});

export async function createOrganisation(formData: FormData) {
  const parsed = schema.safeParse({
    name: formData.get("name"),
    registrationNumber: formData.get("registration_number") || undefined,
  });
  if (!parsed.success) redirect("/onboarding?error=invalid");

  try {
    await withAuthenticatedUser(async (client, user) => {
      await ensureProfile(client, user);
      const existing = await client.query(
        "SELECT 1 FROM public.organization_members WHERE user_id = $1 LIMIT 1",
        [user.id],
      );
      if (existing.rowCount) throw new Error("An organisation membership already exists.");
      await client.query(
        "SELECT public.create_organization($1, $2)",
        [parsed.data.name, parsed.data.registrationNumber ?? null],
      );
    });
  } catch {
    redirect("/onboarding?error=failed");
  }

  redirect("/dashboard");
}

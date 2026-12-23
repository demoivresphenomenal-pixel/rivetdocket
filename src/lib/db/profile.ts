import "server-only";
import type { DbClient } from "@/lib/db/pool";

export async function ensureProfile(
  client: DbClient,
  user: { id: string; email: string; name: string },
) {
  if (!user.email) throw new Error("The authenticated account has no email address.");
  await client.query(
    `INSERT INTO public.profiles (user_id, email, full_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO UPDATE
       SET email = EXCLUDED.email,
           full_name = CASE WHEN EXCLUDED.full_name <> '' THEN EXCLUDED.full_name ELSE profiles.full_name END`,
    [user.id, user.email, user.name],
  );
}

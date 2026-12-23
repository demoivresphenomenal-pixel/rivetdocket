import "server-only";

import { auth } from "@/lib/auth/server";
import { withUserTransaction, type DbClient } from "@/lib/db/pool";

export async function requireUser() {
  const { data: session, error } = await auth.getSession();
  if (error || !session?.user?.id) return null;
  return {
    id: session.user.id,
    email: session.user.email ?? "",
    name: session.user.name ?? "",
  };
}

export async function withAuthenticatedUser<T>(
  callback: (client: DbClient, user: NonNullable<Awaited<ReturnType<typeof requireUser>>>) => Promise<T>,
): Promise<T> {
  const user = await requireUser();
  if (!user) throw new Error("Authentication required.");
  return withUserTransaction(user.id, (client) => callback(client, user));
}

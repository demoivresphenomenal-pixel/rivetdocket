import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser, withAuthenticatedUser } from "@/lib/db/authenticated";
import { ensureProfile } from "@/lib/db/profile";
import { createOrganisation } from "./actions";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  if (!user) redirect("/login");

  const membershipCount = await withAuthenticatedUser(async (client, currentUser) => {
    await ensureProfile(client, currentUser);
    const result = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM public.organization_members WHERE user_id = $1",
      [currentUser.id],
    );
    return Number(result.rows[0]?.count ?? 0);
  });

  if (membershipCount > 0) redirect("/dashboard");

  return <main className="auth-shell"><section className="auth-card">
    <Link className="brand auth-brand" href="/"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></Link>
    <div className="eyebrow">WORKSPACE SETUP</div><h1>Set up your organisation</h1>
    <p className="auth-copy">Create the private workspace where your compliance records and tender documents will live. You&apos;ll be its owner.</p>
    {params.error && <p className="form-error" role="alert">We couldn&apos;t create the workspace. Check the details and try again.</p>}
    <form action={createOrganisation} className="auth-form">
      <label>Organisation legal name<input name="name" minLength={2} maxLength={160} required /></label>
      <label>Company registration number <small>Optional</small><input name="registration_number" maxLength={80} /></label>
      <button className="primary-button auth-submit">Create workspace</button>
    </form>
    <p className="auth-legal">Your workspace is isolated from other organisations. You can add team access later.</p>
  </section></main>;
}

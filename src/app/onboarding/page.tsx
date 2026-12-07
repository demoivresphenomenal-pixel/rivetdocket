import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createOrganisation } from "./actions";

export default async function OnboardingPage({searchParams}:{searchParams:Promise<{error?:string}>}) {
  const params=await searchParams;
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/login");
  const {data:membership}=await supabase.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
  if(membership) redirect("/dashboard");
  return <main className="auth-shell"><section className="auth-card"><Link className="brand auth-brand" href="/"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></Link><div className="eyebrow">WORKSPACE SETUP</div><h1>Set up your organisation</h1><p className="auth-copy">Create the private workspace where your compliance records and tender documents will live. You&apos;ll be its owner.</p>{params.error&&<p className="form-error">We couldn&apos;t create the workspace. Check the details and try again.</p>}<form action={createOrganisation} className="auth-form"><label>Organisation legal name<input name="name" minLength={2} maxLength={160} required /></label><label>Company registration number <small>Optional</small><input name="registration_number" maxLength={80} /></label><button className="primary-button auth-submit">Create workspace</button></form><p className="auth-legal">Your workspace is isolated from other organisations. You can add team access later.</p></section></main>;
}

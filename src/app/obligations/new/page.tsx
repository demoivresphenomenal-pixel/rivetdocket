import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ObligationForm } from "../obligation-form";

export default async function NewObligationPage({searchParams}:{searchParams:Promise<{error?:string}>}) {
  const params=await searchParams;const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
  const {data:member}=await supabase.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();if(!member)redirect("/onboarding");if(!["owner","admin","compliance_manager"].includes(member.role))redirect("/obligations");
  return <main className="app-shell"><header className="app-header"><Link className="brand" href="/dashboard"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></Link><Link href="/obligations" className="text-link">← Register</Link></header><section className="app-content narrow-content"><div className="eyebrow">COMPLIANCE REGISTER</div><h1>Add obligation</h1><p className="subheading">Record a verifiable requirement, its source and its renewal dates.</p>{params.error&&<p className="form-error">Check required fields and date formats.</p>}<div className="panel form-panel"><ObligationForm/></div></section></main>;
}

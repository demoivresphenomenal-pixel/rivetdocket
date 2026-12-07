import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ObligationForm } from "../../obligation-form";

export default async function EditObligationPage({params}:{params:Promise<{id:string}>}) {
 const {id}=await params;const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const {data:member}=await supabase.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();if(!member)redirect("/onboarding");if(!["owner","admin","compliance_manager"].includes(member.role))redirect("/obligations");
 const {data:record}=await supabase.from("obligations").select("*").eq("id",id).eq("organization_id",member.organization_id).maybeSingle();if(!record)notFound();
 return <main className="app-shell"><header className="app-header"><Link className="brand" href="/dashboard"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></Link><Link href="/obligations" className="text-link">← Register</Link></header><section className="app-content narrow-content"><div className="eyebrow">COMPLIANCE REGISTER</div><h1>Edit obligation</h1><div className="panel form-panel"><ObligationForm record={record}/></div></section></main>;
}

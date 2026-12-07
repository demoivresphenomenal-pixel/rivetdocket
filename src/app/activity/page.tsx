import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";

export default async function ActivityPage() {
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const {data:member}=await supabase.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();if(!member)redirect("/onboarding");
 const {data:events}=await supabase.from("audit_events").select("id,action,entity_type,entity_id,metadata,created_at").eq("organization_id",member.organization_id).order("created_at",{ascending:false}).limit(100);
 return <main className="app-shell"><header className="app-header"><Link className="brand" href="/dashboard"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></Link><Link href="/dashboard" className="text-link">← Dashboard</Link></header><section className="app-content"><div className="eyebrow">TRACEABILITY</div><h1>Activity log</h1><p className="subheading">A record of key changes made within this organisation.</p><div className="panel form-panel">{events?.length?events.map(e=><div className="activity-row" key={e.id}><span className="activity-dot"/><div><b>{e.action.replaceAll("."," ").replaceAll("_"," ")}</b><p>{e.entity_type}{e.entity_id?" · "+e.entity_id:""}{e.metadata?.name?" · "+e.metadata.name:""}</p><small>{new Date(e.created_at).toLocaleString("en-KE",{timeZone:"Africa/Nairobi"})}</small></div></div>):<p>No audit events recorded yet.</p>}</div></section></main>;
}

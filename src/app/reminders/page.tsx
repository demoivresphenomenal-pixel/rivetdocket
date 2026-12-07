import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";

export default async function RemindersPage() {
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const {data:member}=await supabase.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();if(!member)redirect("/onboarding");
 const {data:rows}=await supabase.from("reminder_deliveries").select("id,obligation_id,reminder_type,scheduled_for,recipient_email,status,provider_message_id,error_message,created_at,obligations(name)").eq("organization_id",member.organization_id).order("created_at",{ascending:false}).limit(100);
 return <main className="app-shell"><header className="app-header"><Link className="brand" href="/dashboard"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></Link><Link href="/dashboard" className="text-link">← Dashboard</Link></header><section className="app-content"><div className="eyebrow">AUTOMATION</div><h1>Reminder delivery history</h1><p className="subheading">Track expiry and statutory-deadline notification attempts.</p><div className="panel"><div className="table-wrap"><table><thead><tr><th>OBLIGATION</th><th>REMINDER</th><th>RECIPIENT</th><th>DATE</th><th>STATUS</th></tr></thead><tbody>{rows?.length?rows.map((r:any)=><tr key={r.id}><td><b>{r.obligations?.name??"Obligation"}</b></td><td>{r.reminder_type.replaceAll("_"," ")}</td><td>{r.recipient_email}</td><td>{r.scheduled_for}</td><td><span className={"status "+(r.status==="sent"?"green":r.status==="failed"?"red":"amber")}>{r.status}</span>{r.error_message&&<small className="error-detail">{r.error_message}</small>}</td></tr>):<tr><td colSpan={5}>No reminder attempts recorded yet. The daily scheduled job will populate this log after service configuration.</td></tr>}</tbody></table></div></div></section></main>;
}

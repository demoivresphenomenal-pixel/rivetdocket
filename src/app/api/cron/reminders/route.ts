import {NextRequest,NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";

export const dynamic="force-dynamic";
export async function GET(request:NextRequest) {
 const secret=process.env.CRON_SECRET;
 if(!secret||request.headers.get("authorization")!==`Bearer ${secret}`)return NextResponse.json({error:"Unauthorized"},{status:401});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;const resendKey=process.env.RESEND_API_KEY;const from=process.env.REMINDER_FROM_EMAIL;
 if(!url||!serviceKey||!resendKey||!from)return NextResponse.json({error:"Reminder service is not configured"},{status:503});
 const supabase=createSupabaseClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const today=new Date();const date=(d:Date)=>d.toISOString().slice(0,10);
 const dueDates=[{days:30,type:"expiry_30_day",field:"expiry_date"},{days:7,type:"expiry_7_day",field:"expiry_date"},{days:1,type:"expiry_1_day",field:"expiry_date"},{days:7,type:"deadline_7_day",field:"due_date"},{days:1,type:"deadline_1_day",field:"due_date"}];
 const {data:rows,error}=await supabase.from("obligations").select("id,organization_id,name,expiry_date,due_date,organizations(name,organization_members(user_id,profiles(email)))").in("status",["active","pending"]);
 if(error)return NextResponse.json({error:"Could not query obligations"},{status:500});
 let sent=0,failed=0,skipped=0;
 for(const row of rows??[]){
  const target=row.expiry_date;const diff=Math.round((new Date(target+"T00:00:00Z").getTime()-new Date(date(today)+"T00:00:00Z").getTime())/86400000);
  const match=dueDates.find(x=>x.days===diff);if(!match)continue;
  const org:any=row.organizations;const members=org?.organization_members??[];
  for(const member of members){
   const {data:{user},error:userErr}=await supabase.auth.admin.getUserById(member.user_id);
   const email=user?.email;if(userErr||!email){skipped++;continue;}
   const {data:existing}=await supabase.from("reminder_deliveries").select("id").eq("obligation_id",row.id).eq("reminder_type",match.type).eq("scheduled_for",date(today)).eq("recipient_email",email).maybeSingle();
   if(existing){skipped++;continue;}
   const payload={from,to:[email],subject:`RivetDocket reminder: ${row.name} is due in ${diff} day(s)`,html:`<p>This is an automated reminder from RivetDocket.</p><p><strong>${row.name}</strong> for ${org?.name??"your organisation"} has a compliance date of <strong>${target}</strong>.</p><p>Review the record and arrange renewal if required.</p><p>RivetDocket compliance operations</p>`};
   const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":`Bearer ${resendKey}`,"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const body=await response.json().catch(()=>({}));
   const status=response.ok?"sent":"failed";if(response.ok)sent++;else failed++;
   await supabase.from("reminder_deliveries").insert({organization_id:row.organization_id,obligation_id:row.id,reminder_type:item.type,scheduled_for:date(today),recipient_email:email,status,provider_message_id:body.id??null,error_message:response.ok?null:String(body.message??"Provider error").slice(0,500)});
  }
 }
 return NextResponse.json({checked:rows?.length??0,sent,failed,skipped,date:date(today)});
}

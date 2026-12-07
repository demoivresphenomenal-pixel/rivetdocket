"use server";

import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
import {z} from "zod";

const schema=z.object({title:z.string().trim().min(2).max(180),employer:z.string().trim().max(180).optional(),reference:z.string().trim().max(100).optional(),deadline:z.string().optional()});
export async function createTenderPack(formData:FormData) {
 const parsed=schema.safeParse({title:formData.get("title"),employer:formData.get("employer")||undefined,reference:formData.get("reference")||undefined,deadline:formData.get("deadline")||undefined});
 if(!parsed.success)redirect("/tenders?error=invalid");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const {data:member}=await supabase.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member||!["owner","admin","compliance_manager"].includes(member.role))redirect("/tenders?error=permission");
 const {data,error}=await supabase.from("tender_packs").insert({organization_id:member.organization_id,title:parsed.data.title,employer:parsed.data.employer??null,tender_reference:parsed.data.reference??null,submission_deadline:parsed.data.deadline?new Date(parsed.data.deadline).toISOString():null,created_by:user.id}).select("id").single();
 if(error||!data)redirect("/tenders?error=create");
 await supabase.from("audit_events").insert({organization_id:member.organization_id,actor_id:user.id,action:"tender_pack.created",entity_type:"tender_pack",entity_id:data.id});
 revalidatePath("/tenders");redirect("/tenders/"+data.id);
}
export async function updateTenderItems(formData:FormData) {
 const id=String(formData.get("tender_pack_id")??"");const selected=formData.getAll("obligation_ids").map(String);
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const {data:member}=await supabase.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member||!["owner","admin","compliance_manager"].includes(member.role))redirect("/tenders?error=permission");
 const {data:pack}=await supabase.from("tender_packs").select("id").eq("id",id).eq("organization_id",member.organization_id).maybeSingle();if(!pack)redirect("/tenders");
 if(selected.length){const {data:valid}=await supabase.from("obligations").select("id").eq("organization_id",member.organization_id).in("id",selected);if((valid?.length??0)!==selected.length)redirect("/tenders/"+id+"?error=selection");}
 const {error:delError}=await supabase.from("tender_pack_items").delete().eq("tender_pack_id",id);if(delError)redirect("/tenders/"+id+"?error=save");
 if(selected.length){const {error}=await supabase.from("tender_pack_items").insert(selected.map((obligation_id,position)=>({tender_pack_id:id,obligation_id,position,required:true})));if(error)redirect("/tenders/"+id+"?error=save");}
 await supabase.from("audit_events").insert({organization_id:member.organization_id,actor_id:user.id,action:"tender_pack.requirements_updated",entity_type:"tender_pack",entity_id:id,metadata:{count:selected.length}});
 revalidatePath("/tenders/"+id);redirect("/tenders/"+id+"?message=saved");
}

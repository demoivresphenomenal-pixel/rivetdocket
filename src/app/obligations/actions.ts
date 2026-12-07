"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { obligationInputSchema } from "@/lib/validation/obligation";

async function getOrg(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("organization_members").select("organization_id,role").eq("user_id",userId).limit(1).maybeSingle();
  if (!data || !["owner","admin","compliance_manager"].includes(data.role)) return null;
  return data.organization_id;
}

export async function saveObligation(formData: FormData) {
  const raw = {
    name: formData.get("name"), kind: formData.get("kind"), category: formData.get("category"),
    issuingAuthority: formData.get("issuing_authority") || undefined, referenceNumber: formData.get("reference_number") || undefined,
    dueDate: formData.get("due_date") || undefined, expiryDate: formData.get("expiry_date") || undefined,
    renewalWindowDays: Number(formData.get("renewal_window_days") || 30),
    sourceUrl: formData.get("source_url") || undefined, sourceVerifiedAt: formData.get("source_verified_at") || undefined,
    notes: formData.get("notes") || undefined,
  };
  const parsed = obligationInputSchema.safeParse(raw);
  if (!parsed.success) redirect("/obligations/new?error=invalid");
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/login");
  const orgId=await getOrg(supabase,user.id);
  if(!orgId) redirect("/dashboard?error=permission");
  const row = {
    organization_id:orgId,name:parsed.data.name,kind:parsed.data.kind,category:parsed.data.category,
    issuing_authority:parsed.data.issuingAuthority??null,reference_number:parsed.data.referenceNumber??null,
    due_date:parsed.data.dueDate??null,expiry_date:parsed.data.expiryDate??null,
    renewal_window_days:parsed.data.renewalWindowDays,source_url:parsed.data.sourceUrl??null,
    source_verified_at:parsed.data.sourceVerifiedAt??null,notes:parsed.data.notes??null,created_by:user.id
  };
  const id=String(formData.get("id")??"");
  const result=id
    ? await supabase.from("obligations").update(row).eq("id",id).eq("organization_id",orgId).select("id").maybeSingle()
    : await supabase.from("obligations").insert(row).select("id").single();
  if(result.error || !result.data) redirect(id?"/obligations/"+id+"/edit?error=save":"/obligations/new?error=save");
  await supabase.from("audit_events").insert({organization_id:orgId,actor_id:user.id,action:id?"obligation.updated":"obligation.created",entity_type:"obligation",entity_id:result.data.id,metadata:{name:parsed.data.name}});
  revalidatePath("/dashboard");revalidatePath("/obligations");
  redirect("/obligations?message=saved");
}

export async function deleteObligation(formData:FormData) {
  const id=String(formData.get("id")??"");
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/login");
  const orgId=await getOrg(supabase,user.id);
  if(!orgId) redirect("/obligations?error=permission");
  const {data:old}=await supabase.from("obligations").select("name").eq("id",id).eq("organization_id",orgId).maybeSingle();
  const {error}=await supabase.from("obligations").delete().eq("id",id).eq("organization_id",orgId);
  if(error) redirect("/obligations?error=delete");
  await supabase.from("audit_events").insert({organization_id:orgId,actor_id:user.id,action:"obligation.deleted",entity_type:"obligation",entity_id:id,metadata:{name:old?.name??"Unknown"}});
  revalidatePath("/dashboard");revalidatePath("/obligations");redirect("/obligations?message=deleted");
}

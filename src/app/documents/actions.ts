"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES=4*1024*1024;
const ALLOWED=new Set(["application/pdf","image/jpeg","image/png","image/webp"]);

export async function uploadDocument(formData:FormData) {
 const file=formData.get("file");const obligationId=String(formData.get("obligation_id")??"");
 if(!(file instanceof File)||file.size===0||file.size>MAX_BYTES||!ALLOWED.has(file.type))redirect("/documents?error=file");\n const head=new Uint8Array(await file.slice(0,12).arrayBuffer());\n const isPdf=file.type==="application/pdf"&&head[0]===0x25&&head[1]===0x50&&head[2]===0x44&&head[3]===0x46;\n const isJpeg=file.type==="image/jpeg"&&head[0]===0xff&&head[1]===0xd8&&head[2]===0xff;\n const isPng=file.type==="image/png"&&head[0]===0x89&&head[1]===0x50&&head[2]===0x4e&&head[3]===0x47;\n const isWebp=file.type==="image/webp"&&String.fromCharCode(...head.slice(0,4))==="RIFF"&&String.fromCharCode(...head.slice(8,12))==="WEBP";\n if(!isPdf&&!isJpeg&&!isPng&&!isWebp)redirect("/documents?error=file");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const {data:member}=await supabase.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member||!["owner","admin","compliance_manager"].includes(member.role))redirect("/documents?error=permission");
 if(obligationId){const {data:ob}=await supabase.from("obligations").select("id").eq("id",obligationId).eq("organization_id",member.organization_id).maybeSingle();if(!ob)redirect("/documents?error=obligation");}
 const clean=file.name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g,"_").slice(-120);
 const path=`${member.organization_id}/${crypto.randomUUID()}-${clean}`;
 const {error:storageError}=await supabase.storage.from("rivetdocket-private").upload(path,file,{contentType:file.type,upsert:false});
 if(storageError)redirect("/documents?error=upload");
 const {error:rowError}=await supabase.from("documents").insert({organization_id:member.organization_id,obligation_id:obligationId||null,storage_path:path,original_filename:file.name,mime_type:file.type,byte_size:file.size,uploaded_by:user.id});
 if(rowError){await supabase.storage.from("rivetdocket-private").remove([path]);redirect("/documents?error=save");}
 await supabase.from("audit_events").insert({organization_id:member.organization_id,actor_id:user.id,action:"document.uploaded",entity_type:"document",metadata:{filename:file.name,bytes:file.size}});
 revalidatePath("/documents");redirect("/documents?message=uploaded");
}
export async function getDocumentUrl(formData:FormData) {
 const id=String(formData.get("id")??"");const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const {data:member}=await supabase.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();if(!member)redirect("/onboarding");
 const {data:doc}=await supabase.from("documents").select("storage_path").eq("id",id).eq("organization_id",member.organization_id).maybeSingle();if(!doc)redirect("/documents?error=not_found");
 const {data,error}=await supabase.storage.from("rivetdocket-private").createSignedUrl(doc.storage_path,60);if(error||!data)redirect("/documents?error=link");
 redirect(data.signedUrl);
}

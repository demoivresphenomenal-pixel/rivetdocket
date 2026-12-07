import {PDFDocument,StandardFonts,rgb} from "pdf-lib";
import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";

export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}) {
 const {id}=await params;const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:"Authentication required"},{status:401});
 const {data:member}=await supabase.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member)return NextResponse.json({error:"Workspace membership required"},{status:403});
 const {data:pack}=await supabase.from("tender_packs").select("*").eq("id",id).eq("organization_id",member.organization_id).maybeSingle();
 if(!pack)return NextResponse.json({error:"Tender pack not found"},{status:404});
 const {data:items,error}=await supabase.from("tender_pack_items").select("obligation_id,position,obligations(id,name,category,issuing_authority,reference_number,due_date,expiry_date,status,source_url,source_verified_at)").eq("tender_pack_id",id).order("position");
 if(error)return NextResponse.json({error:"Could not load tender requirements"},{status:500});
 const obligationIds=(items??[]).map(x=>x.obligation_id);
 const {data:docs}=obligationIds.length?await supabase.from("documents").select("obligation_id,original_filename,mime_type,byte_size").eq("organization_id",member.organization_id).in("obligation_id",obligationIds):{data:[] as {obligation_id:string;original_filename:string;mime_type:string;byte_size:number}[]};
 const pdf=await PDFDocument.create();const font=await pdf.embedFont(StandardFonts.Helvetica);const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 let page=pdf.addPage([595.28,841.89]);let y=page.getHeight()-54;
 const newPage=()=>{page=pdf.addPage([595.28,841.89]);y=page.getHeight()-54;};
 const line=(text:string,size=10,isBold=false,color=rgb(.15,.22,.27))=>{
  const maxChars=Math.max(35,Math.floor(98*10/size));const words=text.split(/\s+/);let current="";
  for(const word of words){const candidate=current?current+" "+word:word;if(candidate.length>maxChars&&current){if(y<58)newPage();page.drawText(current,{x:48,y,size,font:isBold?bold:font,color});y-=size+7;current=word;}else current=candidate;}
  if(current){if(y<58)newPage();page.drawText(current,{x:48,y,size,font:isBold?bold:font,color});y-=size+7;}
 };
 line("RIVETDOCKET",9,true,rgb(.03,.52,.47));y-=8;line("TENDER COMPLIANCE PACK — RECORD INDEX",15,true);y-=4;
 line("Tender: "+pack.title,11,true);line("Procuring entity: "+(pack.employer??"Not specified"));line("Tender reference: "+(pack.tender_reference??"Not specified"));line("Submission deadline: "+(pack.submission_deadline?new Date(pack.submission_deadline).toLocaleString("en-KE",{timeZone:"Africa/Nairobi"}):"Not specified"));line("Generated: "+new Date().toLocaleString("en-KE",{timeZone:"Africa/Nairobi"}));y-=12;
 line("SELECTED COMPLIANCE REQUIREMENTS",12,true,rgb(.03,.52,.47));y-=4;
 for(const [i,item] of (items??[]).entries()){
  const o=item.obligations as {id:string;name:string;category:string;issuing_authority:string|null;reference_number:string|null;due_date:string|null;expiry_date:string|null;status:string;source_url:string|null;source_verified_at:string|null}|null;if(!o)continue;
  if(y<145)newPage();
  line((i+1)+". "+o.name,10,true);line("Category: "+o.category+" | Status: "+o.status,9);line("Authority: "+(o.issuing_authority??"Not recorded"),9);line("Reference: "+(o.reference_number??"Not recorded"),9);line("Due / expiry: "+(o.expiry_date??o.due_date??"Not recorded"),9);line("Source verified: "+(o.source_verified_at??"Not recorded"),9);
  if(o.source_url)line("Source URL: "+o.source_url,8);
  const evidence=(docs??[]).filter(d=>d.obligation_id===o.id);
  line("Evidence files recorded: "+(evidence.length?evidence.map(d=>d.original_filename).join("; "):"None linked"),8);y-=10;
 }
 if(y<80)newPage();
 y-=6;line("IMPORTANT LIMITATION",9,true,rgb(.55,.27,.17));line("This document is an index of selected compliance records and linked evidence filenames. It does not embed original evidence files, certify legal compliance, or replace the procuring entity's tender instructions. Verify all original documents before submission.",8);
 const bytes=await pdf.save();const safeRef=String(pack.tender_reference??"Tender-Pack").replace(/[^a-zA-Z0-9_-]/g,"_").slice(0,50);
 return new NextResponse(Buffer.from(bytes),{headers:{"Content-Type":"application/pdf","Content-Disposition":`attachment; filename="RivetDocket-${safeRef}.pdf"`,"Cache-Control":"private, no-store"}});
}

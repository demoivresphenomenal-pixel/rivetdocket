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
 const {data:items,error}=await supabase.from("tender_pack_items").select("obligations(id,name,category,issuing_authority,reference_number,due_date,expiry_date,status,source_url,source_verified_at)").eq("tender_pack_id",id).order("position");
 if(error)return NextResponse.json({error:"Could not load tender requirements"},{status:500});
 const pdf=await PDFDocument.create();const page=pdf.addPage([595.28,841.89]);const font=await pdf.embedFont(StandardFonts.Helvetica);const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const {width,height}=page.getSize();let y=height-54;
 const draw=(text:string,size=10,isBold=false,color=rgb(.15,.22,.27))=>{page.drawText(text.slice(0,105),{x:48,y,size,font:isBold?bold:font,color});y-=size+9;};
 draw("RIVETDOCKET",9,true,rgb(.03,.52,.47));y-=10;draw("TENDER COMPLIANCE PACK — RECORD INDEX",16,true);y-=4;
 draw("Tender: "+pack.title,11,true);draw("Procuring entity: "+(pack.employer??"Not specified"));draw("Tender reference: "+(pack.tender_reference??"Not specified"));draw("Submission deadline: "+(pack.submission_deadline?new Date(pack.submission_deadline).toLocaleString("en-KE",{timeZone:"Africa/Nairobi"}):"Not specified"));draw("Generated: "+new Date().toLocaleString("en-KE",{timeZone:"Africa/Nairobi"}));y-=12;
 draw("SELECTED COMPLIANCE REQUIREMENTS",12,true,rgb(.03,.52,.47));y-=4;
 for(const [i,row] of (items??[]).entries()){
   const o=(row as any).obligations;if(!o)continue;
   if(y<125){const next=pdf.addPage([595.28,841.89]);y=next.getSize().height-54;}
   draw((i+1)+". "+o.name,10,true);draw("Category: "+o.category+" | Status: "+o.status,9);draw("Authority: "+(o.issuing_authority??"Not recorded"),9);draw("Reference: "+(o.reference_number??"Not recorded"),9);draw("Due / expiry: "+(o.expiry_date??o.due_date??"Not recorded"),9);draw("Source verification: "+(o.source_verified_at??"Not recorded"),9);if(o.source_url)draw("Source: "+o.source_url,8);y-=8;
 }
 y=Math.max(y,55);page.drawText("This PDF is a record index, not a certification of legal compliance. Verify original documents and current tender instructions.",{x:48,y,size:8,font,color:rgb(.45,.48,.5),maxWidth:495});
 const bytes=await pdf.save();return new NextResponse(Buffer.from(bytes),{headers:{"Content-Type":"application/pdf","Content-Disposition":`attachment; filename="RivetDocket-${pack.tender_reference??"Tender-Pack"}.pdf"`,"Cache-Control":"private, no-store"}});
}

import {NextResponse} from "next/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {parseTempMailRecipient,timingSafeSecret} from "@/lib/tools/temp-mail";
import {normalizeInboundMessage} from "@/lib/tools/temp-mail-message.server";
import {normalizeTempMailAttachments} from "@/lib/tools/temp-mail-attachments";

export const runtime="nodejs";

export async function POST(req:Request){
 const secret=req.headers.get("x-temp-mail-ingest-secret")||"";
 if(!timingSafeSecret(secret))return NextResponse.json({error:"UNAUTHORIZED"},{status:401});
 if(Number(req.headers.get("content-length"))>3_000_000)return NextResponse.json({error:"MESSAGE_TOO_LARGE"},{status:413});
 const body=await req.json().catch(()=>null);
 if(!body)return NextResponse.json({error:"INVALID_BODY"},{status:400});
 const recipient=parseTempMailRecipient(body.to);
 if(!recipient)return NextResponse.json({error:"INVALID_RECIPIENT"},{status:400});
 const normalized=normalizeInboundMessage(String(body.subject||""),String(body.text||body.raw||""));
 const textBody=normalized.text;
 const sizeBytes=Number(body.sizeBytes||Buffer.byteLength(textBody,"utf8"));
 if(!Number.isFinite(sizeBytes)||sizeBytes>2_000_000)return NextResponse.json({error:"MESSAGE_TOO_LARGE"},{status:413});
 let attachments:ReturnType<typeof normalizeTempMailAttachments>;
 try{attachments=normalizeTempMailAttachments(body.attachments)}
 catch{return NextResponse.json({error:"ATTACHMENTS_INVALID"},{status:400})}
 const admin=createAdminClient();
 const {data:box,error:lookupError}=await admin.from("temp_mailboxes")
  .select("id,expires_at,destroyed_at").eq("local_part",recipient.localPart).maybeSingle();
 if(lookupError)return NextResponse.json({error:"MAILBOX_LOOKUP_FAILED"},{status:503});
 if(!box||box.destroyed_at||Date.parse(box.expires_at)<=Date.now())return NextResponse.json({accepted:false});
 const {error}=await admin.from("temp_mail_messages").insert({
  mailbox_id:box.id,sender:String(body.from||"").slice(0,500),subject:normalized.subject.slice(0,500),
  text_body:textBody,size_bytes:Math.max(0,Math.floor(sizeBytes)),
  ...(attachments.list.length?{attachment_list:attachments.list,attachment_data:attachments.data}:{}),
 });
 if(error)return NextResponse.json({error:"MESSAGE_STORE_FAILED"},{status:500});
 return NextResponse.json({accepted:true});
}

import {NextRequest,NextResponse} from "next/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {authorizeTempMailbox} from "@/lib/tools/temp-mail-auth";

export const runtime="nodejs";

export async function GET(req:NextRequest){
 const {searchParams}=req.nextUrl;
 const id=searchParams.get("id")||"",messageId=searchParams.get("message")||"",index=searchParams.get("index")||"";
 if(!id||!messageId||!/^([0-9]|1[0-9])$/.test(index))return new NextResponse(null,{status:404});
 const mailbox=await authorizeTempMailbox(req,id);
 if(!mailbox||Date.parse(mailbox.expires_at)<=Date.now())return new NextResponse(null,{status:404});
 const {data,error}=await createAdminClient().from("temp_mail_messages")
  .select("attachment_list,attachment_data").eq("mailbox_id",id).eq("id",messageId).maybeSingle();
 if(error)return new NextResponse(null,{status:503});
 const metadata=data?.attachment_list?.[Number(index)];
 const content=data?.attachment_data?.[Number(index)];
 if(!metadata||typeof content!=="string"||Date.parse(mailbox.expires_at)<=Date.now())return new NextResponse(null,{status:404});
 const filename=encodeURIComponent(metadata.name).replace(/['()*]/g,char=>"%"+char.charCodeAt(0).toString(16).toUpperCase());
 return new NextResponse(new Uint8Array(Buffer.from(content,"base64")),{
  headers:{
   "Content-Type":"application/octet-stream",
   "Content-Disposition":"attachment; filename*=UTF-8''"+filename,
   "Cache-Control":"private, no-store",
   "X-Content-Type-Options":"nosniff",
  },
 });
}

import { NextRequest,NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentTempMailUserId } from "@/lib/tools/temp-mail-auth";
import { mailboxTokenHash,parseMailboxAccessCookie,tempMailAddress,TEMP_MAIL_ACCESS_COOKIE } from "@/lib/tools/temp-mail";

export const runtime="nodejs";
export const dynamic = "force-dynamic";

const WIDE="id,local_part,address_local,address_domain,expires_at,destroyed_at,token_hash";
const LEGACY="id,local_part,expires_at,destroyed_at,token_hash";
function present(box:any){return{id:box.id,address:tempMailAddress(box.local_part,box.address_local,box.address_domain),expiresAt:box.expires_at}}

export async function GET(req:NextRequest){
 const admin=createAdminClient();
 const access=parseMailboxAccessCookie(req.cookies.get(TEMP_MAIL_ACCESS_COOKIE)?.value);
 if(access){
   let {data:box,error}=await admin.from("temp_mailboxes").select(WIDE).eq("id",access.id).maybeSingle();
   if(error&&(error.code==="PGRST204"||error.code==="42703"))
     ({data:box}=await admin.from("temp_mailboxes").select(LEGACY).eq("id",access.id).maybeSingle());
   if(box&&!box.destroyed_at&&new Date(box.expires_at).getTime()>Date.now()&&box.token_hash===mailboxTokenHash(access.token)){
     return NextResponse.json({box:present(box)});
   }
 }
 const userId=await currentTempMailUserId();
 if(userId){
   let {data:box,error}=await admin.from("temp_mailboxes").select(WIDE)
     .eq("owner_user_id",userId).is("destroyed_at",null)
     .gt("expires_at",new Date().toISOString())
     .order("created_at",{ascending:false}).limit(1).maybeSingle();
   if(error&&(error.code==="PGRST204"||error.code==="42703"))
     ({data:box}=await admin.from("temp_mailboxes").select(LEGACY)
       .eq("owner_user_id",userId).is("destroyed_at",null)
       .gt("expires_at",new Date().toISOString())
       .order("created_at",{ascending:false}).limit(1).maybeSingle());
   if(box)return NextResponse.json({box:present(box)});
 }
 const response=NextResponse.json({box:null});
 response.cookies.set({name:TEMP_MAIL_ACCESS_COOKIE,value:"",httpOnly:true,path:"/api/tools/temp-mail",maxAge:0});
 return response;
}

import "server-only";
import {quotaToolSlug} from "../core-workspaces";
import {createAdminClient} from "@/lib/supabase/admin";

/**
 * Per-use tool billing was retired by product decision on 2026-12-24:
 * every tool is daily-free (1 use per account/device, admins 10) or
 * covered by the all-tools pass. No new single-tool quote, top-up or
 * payment may be created; already-paid legacy quotes stay redeemable.
 * This is unconditional in code so a missing env flag can never
 * silently reopen per-use charging.
 */
export function toolPassCutoverRequested():boolean {
 return true;
}
/** Server accounting still requires the DB migration + hash secret. */
export function toolPassBackendReady():boolean {
 return process.env.TOOL_PASS_BACKEND_READY==="true" &&
        Boolean(process.env.LINGXIFIELD_PRIVACY_HASH_SECRET?.length && process.env.LINGXIFIELD_PRIVACY_HASH_SECRET.length>=32);
}
/** Reject new paid tool-pass orders before merchant, webhook, and entitlement approval. */
export function toolPassCommerceReady():boolean {
 return process.env.TOOL_PASS_BACKEND_READY==="true" &&
        process.env.TOOL_PASS_COMMERCE_READY==="true";
}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type ToolReceiptResult={ok:true;alreadyRedeemed:boolean}|{ok:false;error:string};
/** A receipt authorizes just one operation ID and the same authenticated owner/tool. */
export async function redeemToolStart(input:{
 userId:string;toolSlug:string;accessRequestId:unknown;operationId:string
}):Promise<ToolReceiptResult>{
 if(!toolPassBackendReady())return {ok:false,error:"TOOL_PASS_BACKEND_NOT_READY"};
 const requestId=String(input.accessRequestId||"");
 if(!UUID.test(requestId)||!UUID.test(input.operationId))
  return {ok:false,error:"TOOL_USE_RECEIPT_REQUIRED"};
 const {data,error}=await createAdminClient().rpc("lingxi_redeem_tool_use",{
  p_request_id:requestId,p_user_id:input.userId,p_tool_slug:quotaToolSlug(input.toolSlug),p_operation_id:input.operationId
 });
 if(error)return {ok:false,error:"TOOL_USE_RECEIPT_UNAVAILABLE"};
 if(!data?.ok)return {ok:false,error:String(data?.error||"TOOL_USE_RECEIPT_INVALID")};
 return {ok:true,alreadyRedeemed:Boolean(data.alreadyRedeemed)};
}

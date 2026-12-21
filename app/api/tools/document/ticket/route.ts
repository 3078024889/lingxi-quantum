import {authorizeToolPassStage} from "@/lib/tools/commerce/tool-stage-gate";
import {toolPassCutoverRequested} from "@/lib/tools/commerce/tool-server-receipt";
import { documentGatewayConfig, issueDocumentGatewayTicket } from "@/lib/tools/document/gateway-ticket";
import{NextRequest,NextResponse}from"next/server";
import {isSameOriginWithInternationalBackup} from "@/lib/sasi/request-security";
export const runtime="nodejs";

const MAX_DIRECT_BYTES=50*1024*1024;
const SAFE_VERCEL_BYTES=3_500_000;
const OFFICE_EXTENSIONS=new Set([
 "doc","docx","docm","dot","dotm","dotx","odt","fodt","ott","rtf","txt",
 "xls","xlsx","xlsm","xlt","xltx","ods","csv","tsv",
 "ppt","pptx","pptm","pot","potx","odp"
]);

function extOf(name:string){return(name.split(".").pop()||"").toLowerCase()}

export async function POST(req:NextRequest){
 if(!isSameOriginWithInternationalBackup(req))return NextResponse.json({error:"INVALID_REQUEST_ORIGIN"},{status:403});
 const body=await req.json().catch(()=>null) as null|{
   name?:string;size?:number;type?:string;toolSlug?:string;accessRequestId?:string;operationId?:string
 };
 const name=String(body?.name||"").slice(0,240);
 const size=Number(body?.size||0);
 const type=String(body?.type||"application/octet-stream").slice(0,160);
 const ext=extOf(name);
 if(!name||!OFFICE_EXTENSIONS.has(ext))return NextResponse.json({error:"DOCUMENT_TYPE_UNSUPPORTED"},{status:415});
 if(!Number.isSafeInteger(size)||size<1||size>MAX_DIRECT_BYTES)return NextResponse.json({error:"DOCUMENT_SIZE_UNSUPPORTED"},{status:413});

 const toolSlug=String(body?.toolSlug||"pdf-editor");
 const callers=["pdf-editor","e-sign-pdf","document-translate","document-copy-layout","pptx-to-txt"];
 if(!callers.includes(toolSlug))return NextResponse.json({error:"INVALID_TOOL"},{status:400});
 const stage=await authorizeToolPassStage({toolSlug,stage:"document-ticket",
   accessRequestId:body?.accessRequestId,operationId:body?.operationId});
 if(!stage.ok)return NextResponse.json({error:stage.error},{status:stage.status});
 const gateway=documentGatewayConfig();
 // The direct gateway's nonce replay cache is process-local, not durable.
 // A restart or second gateway replica could replay a 5-minute signed ticket.
 // Unified paid mode uses the same-origin one-time conversion stage until
 // shared durable gateway redemption is implemented and verified.
 if(!toolPassCutoverRequested()&&gateway){
  const ticket=issueDocumentGatewayTicket(gateway,{name,size,type});
  return NextResponse.json({mode:"direct",...ticket,maxBytes:MAX_DIRECT_BYTES},{headers:{"cache-control":"no-store, max-age=0"}});
 }

 const maxBytes=process.env.VERCEL?SAFE_VERCEL_BYTES:MAX_DIRECT_BYTES;
 return NextResponse.json({mode:"same-origin",maxBytes},{headers:{"cache-control":"no-store, max-age=0"}});
}

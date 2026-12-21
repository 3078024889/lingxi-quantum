import{NextResponse}from"next/server";
import{DOCUMENT_INPUT_FORMATS,documentConverterReadiness}from"@/lib/tools/document/converter";
import { documentGatewayConfig } from "@/lib/tools/document/gateway-ticket";
export const runtime="nodejs";

async function gatewayReady(){
 const gateway=documentGatewayConfig();
 if(!gateway)return false;
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),1500);
  try{
   const r=await fetch(gateway.base+"/health",{cache:"no-store",redirect:"error",signal:controller.signal});
   return r.ok;
  }finally{clearTimeout(timer)}
 }catch{return false}
}

export async function GET(){
 const [readiness,gateway]=await Promise.all([documentConverterReadiness(),gatewayReady()]);
 return NextResponse.json({
  formats:DOCUMENT_INPUT_FORMATS,
  officeSupported:true,
  officeReady:gateway||readiness.ready,
  families:readiness.families,
  localPdf:true
 },{headers:{"cache-control":"no-store, max-age=0"}});
}

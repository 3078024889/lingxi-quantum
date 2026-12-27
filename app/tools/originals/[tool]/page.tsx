import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OriginalsWorkbench from "@/components/tools/OriginalsWorkbench";
import { ORIGINALS_TOOLS, type OriginalsTool } from "@/lib/tools/originals/catalog";

export const metadata:Metadata={robots:{index:false,follow:false}};
export default async function OriginalsPage({params}:{params:Promise<{tool:string}>}){
  const {tool}=await params;
  if(process.env.NODE_ENV==="production"||!Object.hasOwn(ORIGINALS_TOOLS,tool))notFound();
  return <OriginalsWorkbench tool={tool as OriginalsTool}/>;
}

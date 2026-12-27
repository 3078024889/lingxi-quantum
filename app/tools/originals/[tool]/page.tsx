import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OriginalsWorkbench from "@/components/tools/OriginalsWorkbench";
import { ORIGINALS_TOOLS, type OriginalsTool } from "@/lib/tools/originals/catalog";

export const metadata:Metadata={robots:{index:false,follow:false}};
export default async function OriginalsPage({params,searchParams}:{params:Promise<{tool:string}>;searchParams:Promise<{maxMiB?:string|string[]}>}){
  const {tool}=await params;
  if(process.env.NODE_ENV==="production"||!Object.hasOwn(ORIGINALS_TOOLS,tool))notFound();
  const {maxMiB}=await searchParams;
  const parsed=typeof maxMiB==="string"?Number(maxMiB):NaN;
  const limitMiB=Number.isFinite(parsed)&&parsed>=.001&&parsed<=128?parsed:10;
  return <OriginalsWorkbench tool={tool as OriginalsTool} initialLimitMiB={limitMiB}/>;
}

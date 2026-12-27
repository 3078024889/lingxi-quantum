import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OriginalsWorkbench from "@/components/tools/OriginalsWorkbench";
import { isOriginalsTool, ORIGINALS_TOOLS, ORIGINALS_VISIBLE, ORIGINALS_PUBLISHED } from "@/lib/tools/originals/catalog";

export async function generateMetadata({params}:{params:Promise<{tool:string}>}):Promise<Metadata>{
  const {tool}=await params;
  if(!ORIGINALS_PUBLISHED||!isOriginalsTool(tool))return {robots:{index:false,follow:false}};
  const entry=ORIGINALS_TOOLS[tool];
  return {title:entry.zh,description:entry.lead,alternates:{canonical:`/tools/originals/${tool}`}};
}
export default async function OriginalsPage({params,searchParams}:{params:Promise<{tool:string}>;searchParams:Promise<{maxMiB?:string|string[]}>}){
  const {tool}=await params;
  if(!ORIGINALS_VISIBLE||!isOriginalsTool(tool))notFound();
  const {maxMiB}=await searchParams;
  const parsed=typeof maxMiB==="string"?Number(maxMiB):NaN;
  const limitMiB=Number.isFinite(parsed)&&parsed>=.001&&parsed<=128?parsed:10;
  return <OriginalsWorkbench tool={tool} initialLimitMiB={limitMiB}/>;
}

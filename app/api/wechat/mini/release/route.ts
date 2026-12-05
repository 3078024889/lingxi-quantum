import {NextResponse} from "next/server";
import {LINGXIFIELD_RELEASE,MINI_PROGRAM_RELEASE} from "@/lib/release/version";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 return NextResponse.json({
  version:MINI_PROGRAM_RELEASE.version,
  release:LINGXIFIELD_RELEASE.release,
  title:MINI_PROGRAM_RELEASE.titleZh,
  slogan:LINGXIFIELD_RELEASE.slogan,
  highlights:MINI_PROGRAM_RELEASE.highlightsZh,
  publishedAt:MINI_PROGRAM_RELEASE.publishedAt
 },{headers:{"Cache-Control":"public, max-age=300, stale-while-revalidate=3600"}});
}

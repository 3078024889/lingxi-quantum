import {AccessDirectory,accessMetadata,type AccessParams} from "@/components/siai/AccessDirectory";
type Props={searchParams:Promise<AccessParams>};
export async function generateMetadata({searchParams}:Props){return accessMetadata("zh",await searchParams);}
export default async function Page({searchParams}:Props){return <AccessDirectory locale="zh" params={await searchParams}/>;}

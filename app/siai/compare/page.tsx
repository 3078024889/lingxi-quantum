import {CompareDirectory,compareMetadata,type CompareParams} from "@/components/siai/CompareDirectory";
type Props={searchParams:Promise<CompareParams>};
export const metadata=compareMetadata("zh");
export default async function Page({searchParams}:Props){return <CompareDirectory locale="zh" params={await searchParams}/>;}

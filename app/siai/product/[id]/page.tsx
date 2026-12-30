import {ProductProfile,profileMetadata} from "@/components/siai/ProductProfile";

type Props={params:Promise<{id:string}>;searchParams:Promise<{fromRank?:string|string[]}>};
export async function generateMetadata({params}:Props){return profileMetadata((await params).id,"zh");}
export default async function Page({params,searchParams}:Props){return <ProductProfile id={(await params).id} locale="zh" fromRank={(await searchParams).fromRank}/>;}

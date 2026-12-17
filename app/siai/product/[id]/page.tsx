import {ProductProfile,profileMetadata} from "@/components/siai/ProductProfile";

type Props={params:Promise<{id:string}>};
export async function generateMetadata({params}:Props){return profileMetadata((await params).id,"zh");}
export default async function Page({params}:Props){return <ProductProfile id={(await params).id} locale="zh"/>;}

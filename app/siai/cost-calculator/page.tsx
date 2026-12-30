import {CostCalculatorPage,costCalculatorMetadata} from "@/components/siai/CostCalculatorPage";

export const metadata=costCalculatorMetadata("zh");

export default async function Page({searchParams}:{searchParams:Promise<{mode?:string;lang?:string}>}){
 const query=await searchParams;
 return <CostCalculatorPage locale={query.lang==="en"?"en":"zh"} initialMode={query.mode==="api"?"tokens":query.mode==="images"?"images":"video"}/>;
}

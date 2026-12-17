import type {Metadata} from "next";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import {getVerifiedSiaiOptions} from "@/lib/siai/verified-spend-options";
import CostCalculator from "@/components/siai/CostCalculator";


export const metadata:Metadata={
 title:"AI 生成成本计算器｜视频、图片与 API Token",
 description:"按实际单价、生成数量或 Token 用量估算成本，显示计算公式与币种。",
 alternates:{canonical:"/siai/cost-calculator"}
};

export default function Page(){
 return <><Nav/><main className="mx-auto max-w-[1280px] px-4 py-8"><CostCalculator references={getVerifiedSiaiOptions()}/></main><Footer compact/></>;
}

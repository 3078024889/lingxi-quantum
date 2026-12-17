import {SolutionsCenter,solutionsMetadata,type SolutionParams} from "@/components/siai/SolutionsCenter";

type Props={searchParams:Promise<SolutionParams>};
export async function generateMetadata({searchParams}:Props){return solutionsMetadata("zh",await searchParams);}
export default async function Page({searchParams}:Props){return <SolutionsCenter locale="zh" params={await searchParams}/>;}

import {notFound} from "next/navigation";
import {SolutionsCenter,solutionsMetadata,type SolutionParams} from "@/components/siai/SolutionsCenter";
import {isSeoLocale,LOCALIZED_LOCALES} from "@/lib/seo/global-seo";

type Props={params:Promise<{locale:string}>;searchParams:Promise<SolutionParams>};
export function generateStaticParams(){return LOCALIZED_LOCALES.map(locale=>({locale}));}
export async function generateMetadata({params,searchParams}:Props){
 const {locale}=await params;
 if(!isSeoLocale(locale)||locale==="zh")notFound();
 return solutionsMetadata(locale,await searchParams);
}
export default async function Page({params,searchParams}:Props){
 const {locale}=await params;
 if(!isSeoLocale(locale)||locale==="zh")notFound();
 return <SolutionsCenter locale={locale} params={await searchParams}/>;
}

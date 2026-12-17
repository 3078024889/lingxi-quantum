import {notFound} from "next/navigation";
import {CostCalculatorPage,costCalculatorMetadata} from "@/components/siai/CostCalculatorPage";
import {isSeoLocale,LOCALIZED_LOCALES} from "@/lib/seo/global-seo";

type Props={params:Promise<{locale:string}>};
export function generateStaticParams(){return LOCALIZED_LOCALES.map(locale=>({locale}));}
export async function generateMetadata({params}:Props){
 const {locale}=await params;
 if(!isSeoLocale(locale)||locale==="zh")notFound();
 return costCalculatorMetadata(locale);
}
export default async function Page({params}:Props){
 const {locale}=await params;
 if(!isSeoLocale(locale)||locale==="zh")notFound();
 return <CostCalculatorPage locale={locale}/>;
}

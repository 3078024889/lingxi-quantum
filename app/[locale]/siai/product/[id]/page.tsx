import {notFound} from "next/navigation";
import {ProductProfile,profileMetadata} from "@/components/siai/ProductProfile";
import {isSeoLocale} from "@/lib/seo/global-seo";

type Props={params:Promise<{locale:string;id:string}>;searchParams:Promise<{fromRank?:string|string[]}>};
export async function generateMetadata({params}:Props){
 const {locale,id}=await params;
 if(!isSeoLocale(locale)||locale==="zh")notFound();
 return profileMetadata(id,locale);
}
export default async function Page({params,searchParams}:Props){
 const {locale,id}=await params;
 if(!isSeoLocale(locale)||locale==="zh")notFound();
 return <ProductProfile id={id} locale={locale} fromRank={(await searchParams).fromRank}/>;
}

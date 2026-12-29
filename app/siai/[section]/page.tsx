import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import {RankingSection, type Section, type SectionParams} from '@/components/siai/RankingSections';
import {directorySectionNames} from '@/lib/siai/directory-v3';
import {siaiLandingShouldIndex} from '@/lib/siai-seo-policy';
import {interestSite} from '@/lib/siai/interest';

type Props = {params:Promise<{section:string}>;searchParams:Promise<SectionParams>};

export async function generateMetadata({params,searchParams}:Props):Promise<Metadata> {
 const [{section},query,site] = await Promise.all([params,searchParams,interestSite()]);
 if (!Object.hasOwn(directorySectionNames,section)) return {robots:{index:false,follow:false}};
 const title=directorySectionNames[section as Section][query.lang==='en'?1:0];
 const canonical='https://'+site+'/siai/'+section;
 const index=siaiLandingShouldIndex()&&['tasks','value','methodology'].includes(section)&&Object.keys(query).length===0;
 return {title:title+'｜灵犀场',description:title+' · LINGXIFIELD SIAI',alternates:{canonical},robots:{index,follow:true},openGraph:{title,url:canonical}};
}
export default async function Page({params,searchParams}:Props) {
 const [{section},query]=await Promise.all([params,searchParams]);
 if (!Object.hasOwn(directorySectionNames,section)) notFound();
 return <RankingSection section={section as Section} params={query}/>;
}

import {getSiaiDirectoryRows} from "@/app/siai/catalog-data";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import {getVerifiedSiaiOptions} from "@/lib/siai/verified-spend-options";
import CostCalculator from "@/components/siai/CostCalculator";
import {costCalculatorCopy} from "@/lib/siai/cost-calculator-copy";
import {absolutePrimary,PRIMARY_SITE} from "@/lib/seo/site-domains";
import {SEO_LOCALES,languageAlternates,localePath,type SeoLocale} from "@/lib/seo/global-seo";

export function costCalculatorMetadata(locale:SeoLocale){
 const {title,description}=costCalculatorCopy(locale);
 const path="/siai/cost-calculator";
 const languages=Object.fromEntries(Object.entries(languageAlternates(path)).map(([language,url])=>[language,PRIMARY_SITE+url]));
 return {title:title+"｜LINGXIFIELD",description,alternates:{canonical:absolutePrimary(localePath(locale,path)),languages}};
}


export function CostCalculatorPage({locale,initialMode}:{locale:SeoLocale;initialMode?:"tokens"|"video"|"images"}){
 const {dir,hreflang}=SEO_LOCALES[locale];
 return <><Nav/><main dir={dir} lang={hreflang} className="lx-page-inset siai-cost-shell"><CostCalculator references={getVerifiedSiaiOptions()} directory={getSiaiDirectoryRows().rows} locale={locale} initialMode={initialMode}/></main><Footer/></>;
}

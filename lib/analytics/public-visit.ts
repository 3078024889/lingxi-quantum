/** Only fixed public routes and public tool slugs; never store IDs, searches or prompts. */
export function publicVisitPath(path:unknown):string|null {
 if(typeof path!=="string"||path.length>200||path.includes("?")||path.includes("#"))return null;
 const clean=path.replace(/\/$/,"")||"/";
 if(/^\/(?:en|ja|ko|fr|de|es|pt|ar|zh)$/.test(clean))return clean;
 if(["/","/sasi","/siai","/siai/claim","/partners","/tools","/explore","/learn","/privacy","/terms","/products","/discoveries","/solutions","/siai/access","/siai/compare","/siai/product"].includes(clean))return clean;
 // Only the catalog routes have localized equivalents. Do not generalize this
 // to account, creation, payment or private project routes.
 const catalogPath=clean.replace(/^\/(?:en|ja|ko|fr|de|es|pt|ar|zh)(?=\/(?:siai|tools|products|discoveries|solutions)(?:\/|$))/,"");
 if(["/siai","/tools","/products","/discoveries","/solutions","/siai/access","/siai/compare","/siai/cost-calculator"].includes(catalogPath))return clean;
 if(/^\/siai\/product\/[a-z][a-z0-9-]{1,80}$/.test(catalogPath))return "/siai/product";
 if(/^\/tools\/[a-z][a-z0-9-]{1,80}$/.test(catalogPath)&&!/^\/tools\/(?:admin|analytics|pay|checkout|result|results|history)$/.test(catalogPath))return clean;
 return null;
}

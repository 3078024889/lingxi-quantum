export const regionCodes=["CN","HK","TW","US","CA","GB","DE","FR","JP","KR","SG","AU","IN","BR","RU","BY","CU","IR","KP","SY"] as const;
type RegionCode=(typeof regionCodes)[number];
export const regionChannels=["web","ios","android","api","enterprise"] as const;
type RegionChannel=(typeof regionChannels)[number];
type Status="available"|"unavailable"|"undocumented";
type RegionEvidence={channels:readonly RegionChannel[];supported?:readonly RegionCode[];restricted?:readonly RegionCode[];source:string};
const openAiRegions=["TW","US","CA","GB","DE","FR","JP","KR","SG","AU","IN","BR"] as const;
const openAiSource="https://help.openai.com/en/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories";
const regionEvidence:Readonly<Record<string,readonly RegionEvidence[]>>={
 chatgpt:[{channels:["web","api"],supported:openAiRegions,restricted:["CN","RU","BY","CU","IR","KP","SY"],source:openAiSource}],
 gemini:[{channels:["api"],supported:["TW","US","CA","GB","DE","FR","JP","KR","SG","AU","IN","BR"],source:"https://ai.google.dev/gemini-api/docs/available-regions"}],
 "adobe-firefly":[{channels:["web"],restricted:["CN","RU","BY","CU","IR","KP","SY"],source:"https://helpx.adobe.com/firefly/web/get-started/learn-the-basics/adobe-firefly-faq.html"}],
};

export function resolveRegion(id:string,region:RegionCode|undefined,channel:RegionChannel|undefined):{status:Status;source?:string} {
 const records=regionEvidence[id]?.filter(record=>!channel||record.channels.includes(channel));
 const evidence=records?.find(record=>region&&(record.supported?.includes(region)||record.restricted?.includes(region)));
 if(!region||!evidence)return {status:"undocumented",source:records?.[0]?.source};
 return {status:evidence.supported?.includes(region)?"available":"unavailable",source:evidence.source};
}

export function regionFromQuery(value:string):RegionCode|undefined {
 const key=value.trim().toUpperCase();
 if(key==="中国大陆"||key==="中国"||key==="MAINLAND CHINA"||key==="CHINA")return "CN";
 if(key==="美国"||key==="UNITED STATES"||key==="USA")return "US";
 return regionCodes.find(code=>code===key);
}

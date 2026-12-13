export type SiaiCapitalFact = {
 metric:"marketCap"|"registeredCapital";
 entity:string;
 amount:number;
 currency:"USD"|"HKD"|"CNY"|"EUR"|"GBP";
 date:string;
 source:string;
 ticker?:string;
 scope?:"company"|"parent";
 relationshipSource?:string;
};

export const SIAI_RANK_EXCHANGE_SOURCE =
 "https://www.ecb.europa.eu/stats/exchange/eurofxref/shared/pdf/2026/12/20261211.pdf";

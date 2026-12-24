/** Tolerant JSON parsing: repairs the mistakes people actually paste in.
 * Fixes: single-quoted strings, unquoted keys, trailing commas, // and
 * block comments, Python True/False/None, unquoted string values,
 * missing commas between members, BOM and surrounding code fences.
 * Every repair is reported so the user sees what changed. */
export type JsonFix={kind:string;count:number};
export type JsonParseResult=
 |{ok:true;value:unknown;fixes:JsonFix[]}
 |{ok:false;line:number;column:number;context:string;message:string};

export function parseJsonTolerant(source:string):JsonParseResult{
 let text=source.replace(/^\uFEFF/,"").trim();
 const fence=text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
 const fixes=new Map<string,number>();
 const bump=(kind:string)=>fixes.set(kind,(fixes.get(kind)||0)+1);
 if(fence){text=fence[1];bump("codeFence")}
 try{
  const value=JSON.parse(text);
  return{ok:true,value,fixes:[...fixes].map(([kind,count])=>({kind,count}))};
 }catch{/* fall through to tolerant parser */}
 let i=0;const n=text.length;
 const fail=(message:string):JsonParseResult=>{
  const before=text.slice(0,i),line=before.split("\n").length;
  const column=i-before.lastIndexOf("\n");
  const context=text.split("\n")[line-1]?.trim().slice(0,120)||"";
  return{ok:false,line,column,context,message};
 };
 function skipSpaceAndComments(){
  for(;;){
   while(i<n&&/\s/.test(text[i]))i++;
   if(text.startsWith("//",i)){bump("comment");while(i<n&&text[i]!=="\n")i++;continue}
   if(text.startsWith("/*",i)){bump("comment");const end=text.indexOf("*/",i+2);i=end<0?n:end+2;continue}
   return;
  }
 }
 function parseString():string{
  const quote=text[i];i++;let out="";
  while(i<n){
   const c=text[i++];
   if(c===quote)return out;
   if(c==="\\"){
    const e=text[i++];
    if(e==="u"){out+=String.fromCharCode(parseInt(text.slice(i,i+4),16)||0);i+=4}
    else out+={n:"\n",t:"\t",r:"\r",b:"\b",f:"\f"}[e as "n"]??e;
   }else if(c==="\n"&&quote==='"'){out+="\n";bump("rawNewline")}
   else out+=c;
  }
  throw new Error("UNTERMINATED_STRING");
 }
 function parseBare():unknown{
  const start=i;
  while(i<n&&!/[\s,}\]]/.test(text[i]))i++;
  const word=text.slice(start,i);
  if(word==="true")return true;
  if(word==="false")return false;
  if(word==="null"||word==="None"||word==="undefined"){if(word!=="null")bump("pythonLiteral");return null}
  if(word==="True"){bump("pythonLiteral");return true}
  if(word==="False"){bump("pythonLiteral");return false}
  if(/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(word))return Number(word);
  if(word===""){throw new Error("EXPECTED_VALUE")}
  bump("unquotedValue");return word;
 }
 function parseValue():unknown{
  skipSpaceAndComments();
  if(i>=n)throw new Error("EXPECTED_VALUE");
  const c=text[i];
  if(c==="{")return parseObject();
  if(c==="[")return parseArray();
  if(c==='"')return parseString();
  if(c==="'"){bump("singleQuote");return parseString()}
  return parseBare();
 }
 function parseKey():string{
  skipSpaceAndComments();
  const c=text[i];
  if(c==='"')return parseString();
  if(c==="'"){bump("singleQuote");return parseString()}
  const start=i;
  while(i<n&&!/[\s:]/.test(text[i]))i++;
  if(start===i)throw new Error("EXPECTED_KEY");
  bump("unquotedKey");return text.slice(start,i);
 }
 function parseObject():Record<string,unknown>{
  i++;const obj:Record<string,unknown>={};
  skipSpaceAndComments();
  if(text[i]==="}"){i++;return obj}
  for(;;){
   const key=parseKey();
   skipSpaceAndComments();
   if(text[i]!==":")throw new Error("EXPECTED_COLON");
   i++;obj[key]=parseValue();
   skipSpaceAndComments();
   if(text[i]===","){
    i++;skipSpaceAndComments();
    if(text[i]==="}"){bump("trailingComma");i++;return obj}
    continue;
   }
   if(text[i]==="}"){i++;return obj}
   if(i>=n)throw new Error("UNCLOSED_OBJECT");
   bump("missingComma"); // next member starts without a comma
  }
 }
 function parseArray():unknown[]{
  i++;const arr:unknown[]=[];
  skipSpaceAndComments();
  if(text[i]==="]"){i++;return arr}
  for(;;){
   arr.push(parseValue());
   skipSpaceAndComments();
   if(text[i]===","){
    i++;skipSpaceAndComments();
    if(text[i]==="]"){bump("trailingComma");i++;return arr}
    continue;
   }
   if(text[i]==="]"){i++;return arr}
   if(i>=n)throw new Error("UNCLOSED_ARRAY");
   bump("missingComma");
  }
 }
 try{
  const value=parseValue();
  skipSpaceAndComments();
  if(i<n)return fail("TRAILING_CONTENT");
  return{ok:true,value,fixes:[...fixes].map(([kind,count])=>({kind,count}))};
 }catch(error){
  return fail(error instanceof Error?error.message:"PARSE_ERROR");
 }
}

export function sortJsonKeys(value:unknown):unknown{
 if(Array.isArray(value))return value.map(sortJsonKeys);
 if(value&&typeof value==="object"){
  return Object.fromEntries(Object.entries(value as Record<string,unknown>).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,sortJsonKeys(v)]));
 }
 return value;
}

/** Array of objects (or single object) -> CSV with BOM-friendly plain text. */
export function jsonToCsv(value:unknown):string|null{
 const rows=Array.isArray(value)?value:[value];
 if(!rows.length||rows.some(r=>!r||typeof r!=="object"||Array.isArray(r)))return null;
 const keys:string[]=[];
 for(const row of rows)for(const k of Object.keys(row as object))if(!keys.includes(k))keys.push(k);
 const cell=(v:unknown)=>{const s=v==null?"":typeof v==="object"?JSON.stringify(v):String(v);return /[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s};
 return[keys.map(cell).join(","),...rows.map(r=>keys.map(k=>cell((r as Record<string,unknown>)[k])).join(","))].join("\n");
}
export function jsonStats(value:unknown):{keys:number;depth:number;items:number}{
 let keys=0,items=0;
 const walk=(v:unknown,d:number):number=>{
  if(Array.isArray(v)){items+=v.length;return v.reduce((m,x)=>Math.max(m,walk(x,d+1)),d)}
  if(v&&typeof v==="object"){const e=Object.entries(v);keys+=e.length;return e.reduce((m,[,x])=>Math.max(m,walk(x,d+1)),d)}
  return d;
 };
 return{keys,items,depth:walk(value,0)};
}

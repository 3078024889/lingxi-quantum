export function convertIntegerBase(input:string,from:number,to:number):string{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<2||from>36||to<2||to>36)throw Error('BASE_INVALID');
 let text=input.trim();if(!text||text.length>10000)throw Error('INTEGER_INVALID');
 const negative=text[0]==='-';if(negative||text[0]==='+')text=text.slice(1);
 if(!text||!/^[0-9a-z]+$/i.test(text))throw Error('INTEGER_INVALID');
 let value=BigInt(0);for(const character of text.toLowerCase()){const digit='0123456789abcdefghijklmnopqrstuvwxyz'.indexOf(character);if(digit>=from)throw Error('INTEGER_INVALID');value=value*BigInt(from)+BigInt(digit)}
 return (negative?-value:value).toString(to).toUpperCase();
}

export function parseUrlParts(input:string){
 const url=new URL(input.trim());
 const search=Object.fromEntries([...new Set(url.searchParams.keys())].map(key=>{
  const values=url.searchParams.getAll(key);
  return [key,values.length===1?values[0]:values];
 }));
 return {protocol:url.protocol,host:url.host,hostname:url.hostname,port:url.port,pathname:url.pathname,search,hash:url.hash,origin:url.origin};
}

export type CsvJsonOptions={delimiter?:string;header?:boolean;inferTypes?:boolean};
export function csvToJson(input:string,opts:CsvJsonOptions={}):Record<string,unknown>[] {
 if(input.length>500000)throw Error('CSV_TOO_LARGE');
 const rows:string[][]=[];let row:string[]=[],cell='',quoted=false,closed=false;
 for(let i=0;i<=input.length;i++){
  const character=i===input.length?'\n':input[i];
  if(quoted){if(i===input.length)throw Error('CSV_UNCLOSED_QUOTE');if(character==='"'){if(input[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else cell+=character;continue}
  if(character==='"'){if(cell||closed)throw Error('CSV_QUOTE_INVALID');quoted=true;continue}
  const delimiter=opts.delimiter||sniffCsvDelimiter(input);
  if(character===delimiter||character==='\n'||character==='\r'){
   row.push(cell);cell='';closed=false;
   if(character!==delimiter){if(row.some(value=>value.length))rows.push(row);row=[];if(character==='\r'&&input[i+1]==='\n')i++}
  }else{if(closed)throw Error('CSV_QUOTE_INVALID');cell+=character}
 }
 if(!rows.length)return[];
 const width=Math.max(...rows.map(r=>r.length));
 const convert=(v:string):unknown=>{if(!opts.inferTypes)return v;if(/^(true|false)$/i.test(v))return v.toLowerCase()==='true';if(v!==''&&!/^0\d/.test(v)&&Number.isFinite(Number(v)))return Number(v);return v};
 if(opts.header===false){const headers=Array.from({length:width},(_,i)=>`col${i+1}`);return rows.map(values=>Object.fromEntries(headers.map((h,i)=>[h,convert(values[i]??'')])))}
 const headers=rows[0].map((h,i)=>h.replace(/^\uFEFF/,'').trim()||`col${i+1}`);
 const seen=new Map<string,number>();const unique=headers.map(h=>{const n=(seen.get(h)??0)+1;seen.set(h,n);return n>1?`${h}_${n}`:h});
 return rows.slice(1).map(values=>Object.fromEntries(unique.map((header,index)=>[header,convert(values[index]??'')])));
}

export function sniffCsvDelimiter(input:string):string{
 const lines=input.replace(/^\uFEFF/,'').split(/\r\n|\r|\n/).filter(l=>l.length).slice(0,20);
 let best=',',bestScore=-1;
 for(const d of [',',';','\t','|']){
  const counts=lines.map(l=>{let n=0,q=false;for(let i=0;i<l.length;i++){if(l[i]==='"'){if(q&&l[i+1]==='"')i++;else q=!q}else if(!q&&l[i]===d)n++}return n});
  const mode=Math.max(0,...counts);if(!mode)continue;
  const score=counts.filter(c=>c===mode).length*100+mode;
  if(score>bestScore){bestScore=score;best=d}
 }
 return best;
}
